'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { CheckCircle2, Download, Pencil, PlusCircle, ShoppingCart, Trash2, X } from 'lucide-react';
import { vectorizeImage } from '@/app/customize/actions';
import { designToPng } from '@/lib/customize/png-export';
import {
  SAVED_DESIGNS_EVENT,
  SAVED_DESIGNS_STORAGE_KEY,
  addSavedDesign,
  loadSavedDesigns,
  removeSavedDesign,
  savedDesignFileName,
  savedDesignLabel,
  updateSavedDesign,
  type SavedDesign,
} from '@/lib/customize/saved-designs';
import { designSlots, variantCustomizedQty, variantTotalQty } from '@/lib/cartCustomization';
import { selectCartItems, setCustomizedQty } from '@/redux/cartSlice';
import type { AppDispatch } from '@/redux/store';
import DesignThumb from '@/components/engraving/DesignThumb';
import { returnToCheckoutDesigns } from '@/lib/checkoutFlow';
import PngSaveModal from '@/components/engraving/PngSaveModal';
import {
  ATTACHED_SVG_NAME_KEY,
  ATTACHED_SVG_STORAGE_KEY,
  AUTOSAVE_DEBOUNCE_MS,
  CRIOLLO_STORAGE_KEY,
  DEFAULT_FONT_FAMILY,
  DEFAULT_LINE_STROKE_WIDTH,
  DESIGN_STORAGE_KEY,
  LEATHER_STORAGE_KEY,
  TEXT_RADIUS,
} from './constants';
import type { CustomizeDesign, CustomizeSurface, DesignElement, ShapeKind } from './types';
import VirolaCanvas, { type ElementPatch } from './VirolaCanvas';
import LeatherCanvas from './LeatherCanvas';
import CriolloCanvas from './CriolloCanvas';
import CustomizeToolbar, { type SelectedElementPatch } from './CustomizeToolbar';

let idCounter = 0;
function nextId() {
  idCounter += 1;
  return `${Date.now().toString(36)}-${idCounter}`;
}

function loadSavedDesign(key: string): DesignElement[] {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const design = JSON.parse(raw) as CustomizeDesign;
      if (design.version === 1 && Array.isArray(design.elements)) {
        return design.elements;
      }
    }
  } catch {
    // JSON corrupto o storage no disponible
  }
  return [];
}

/** Vuelve al carrito con el formulario de compra abierto, en los diseños. */
const CART_CHECKOUT_URL = '/carrito';

function storageKeyFor(surface: CustomizeSurface): string {
  return surface === 'virola'
    ? DESIGN_STORAGE_KEY
    : surface === 'leather'
      ? LEATHER_STORAGE_KEY
      : CRIOLLO_STORAGE_KEY;
}

/**
 * Parámetros con los que el carrito abre el personalizador:
 * - `mate`: clave del mate al que va el diseño (y `nombre`, para mostrarlo).
 * - `editar`: id de un diseño ya agregado, para cambiarlo.
 * Se leen de window (este componente nunca corre en el servidor).
 */
function readParams(): { forSlot?: string; slotName?: string; editId?: string } {
  const params = new URLSearchParams(window.location.search);
  return {
    forSlot: params.get('mate') ?? undefined,
    slotName: params.get('nombre') ?? undefined,
    editId: params.get('editar') ?? undefined,
  };
}

/** Qué diseño se está guardando como PNG (el del lienzo o uno de la lista). */
interface PngRequest {
  title: string;
  fileName: string;
  design: CustomizeDesign;
}

export default function CustomizerShell() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const cartItems = useSelector(selectCartItems);

  const [params] = useState(readParams);
  const [savedDesigns, setSavedDesigns] = useState<SavedDesign[]>(loadSavedDesigns);
  // Diseño que se abrió para editar (si existe en la lista).
  const [editing, setEditing] = useState<SavedDesign | null>(() =>
    params.editId ? (loadSavedDesigns().find((d) => d.id === params.editId) ?? null) : null
  );
  const initialFor = (target: CustomizeSurface): DesignElement[] =>
    editing?.surface === target ? editing.elements : loadSavedDesign(storageKeyFor(target));

  const [surface, setSurface] = useState<CustomizeSurface>(editing?.surface ?? 'virola');
  const [virolaElements, setVirolaElements] = useState<DesignElement[]>(() => initialFor('virola'));
  const [leatherElements, setLeatherElements] = useState<DesignElement[]>(() =>
    initialFor('leather')
  );
  const [criolloElements, setCriolloElements] = useState<DesignElement[]>(() =>
    initialFor('criollo')
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [justAdded, setJustAdded] = useState<SavedDesign | null>(null);
  const [pngRequest, setPngRequest] = useState<PngRequest | null>(null);
  // Acción que espera un segundo toque para confirmarse ("remove:<id>" o "edit:<id>").
  const [pendingConfirm, setPendingConfirm] = useState<string | null>(null);

  // Mantiene la lista al día si cambia en otra pestaña o desde el carrito.
  useEffect(() => {
    const refresh = () => setSavedDesigns(loadSavedDesigns());
    const onStorage = (e: StorageEvent) => {
      if (e.key === SAVED_DESIGNS_STORAGE_KEY) refresh();
    };
    window.addEventListener(SAVED_DESIGNS_EVENT, refresh);
    window.addEventListener('storage', onStorage);
    // Restos del sistema viejo (un solo diseño adjunto que se pisaba).
    try {
      localStorage.removeItem(ATTACHED_SVG_STORAGE_KEY);
      localStorage.removeItem(ATTACHED_SVG_NAME_KEY);
    } catch {
      // storage no disponible
    }
    return () => {
      window.removeEventListener(SAVED_DESIGNS_EVENT, refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const elements =
    surface === 'virola'
      ? virolaElements
      : surface === 'leather'
        ? leatherElements
        : criolloElements;
  const setElements =
    surface === 'virola'
      ? setVirolaElements
      : surface === 'leather'
        ? setLeatherElements
        : setCriolloElements;

  // Autoguardado con debounce independiente para cada superficie
  useEffect(() => {
    const timer = setTimeout(() => {
      const key = storageKeyFor(surface);
      const design: CustomizeDesign = { version: 1, surface, elements };
      try {
        localStorage.setItem(key, JSON.stringify(design));
      } catch {
        // storage lleno o no disponible
      }
    }, AUTOSAVE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [elements, surface]);

  const selectedElement = elements.find((el) => el.id === selectedId) ?? null;

  const patchElement = (id: string, patch: Partial<DesignElement>) => {
    setElements((prev) =>
      prev.map((el) => (el.id === id ? ({ ...el, ...patch } as DesignElement) : el))
    );
  };

  const handleAddText = (text: string, flipped = false) => {
    const isFlipped = surface === 'virola' && flipped;
    const el: DesignElement = {
      id: nextId(),
      type: 'text',
      text,
      fontFamily: DEFAULT_FONT_FAMILY,
      fontSize: surface === 'virola' ? 22 : 24,
      // El texto invertido se lee derecho abajo: arranca a las 6 hs (180°)
      angle: isFlipped ? 180 : 0,
      ...(isFlipped ? { flipped: true } : {}),
      rotation: 0,
      x: surface === 'criollo' ? 0 : surface === 'leather' ? -120 : 0,
      y: surface === 'criollo' ? -20 : surface === 'leather' ? 0 : TEXT_RADIUS,
    };
    setElements((prev) => [...prev, el]);
    setSelectedId(el.id);
  };

  const handleAddShape = (shape: ShapeKind) => {
    const isLine = shape === 'line';
    let x = 0;
    let y = TEXT_RADIUS;
    let rotation = 0;

    if (surface === 'criollo') {
      x = 0;
      y = -20;
    } else if (surface === 'leather') {
      x = 120;
      y = 0;
    } else if (isLine) {
      // Si ya hay una línea en el lateral izquierdo, colocar la siguiente en el lateral derecho
      const hasLeftLine = elements.some(
        (e) => e.type === 'shape' && e.shape === 'line' && e.x < -40
      );
      if (hasLeftLine) {
        x = TEXT_RADIUS;
        y = 0;
        rotation = 270;
      } else {
        x = -TEXT_RADIUS;
        y = 0;
        rotation = 90;
      }
    }

    const el: DesignElement = {
      id: nextId(),
      type: 'shape',
      shape,
      x,
      y,
      rotation,
      scale: 1,
      strokeWidth: isLine ? DEFAULT_LINE_STROKE_WIDTH : undefined,
    };
    setElements((prev) => [...prev, el]);
    setSelectedId(el.id);
  };

  const handleUploadImage = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const result = await vectorizeImage(formData);

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      const fit = Math.min(
        (surface === 'virola' ? 45 : surface === 'criollo' ? 85 : 70) /
          Math.min(result.width, result.height),
        (surface === 'virola' ? 120 : surface === 'criollo' ? 130 : 140) /
          Math.max(result.width, result.height),
        1.5
      );

      const el: DesignElement = {
        id: nextId(),
        type: 'path',
        d: result.d,
        sourceWidth: result.width,
        sourceHeight: result.height,
        x: surface === 'criollo' ? 0 : surface === 'leather' ? -120 : 0,
        y: surface === 'criollo' ? -20 : surface === 'leather' ? 0 : TEXT_RADIUS,
        rotation: 0,
        scale: fit,
      };
      setElements((prev) => [...prev, el]);
      setSelectedId(el.id);
      toast.success('Imagen vectorizada y agregada');
    } catch {
      toast.error('Error de conexión al procesar la imagen.');
    } finally {
      setUploading(false);
    }
  };

  const handleUpdateSelected = (patch: SelectedElementPatch) => {
    if (!selectedId) return;
    patchElement(selectedId, patch);
  };

  const handleCanvasUpdate = (id: string, patch: ElementPatch) => {
    patchElement(id, patch);
  };

  const handleDeleteSelected = () => {
    if (!selectedId) return;
    setElements((prev) => prev.filter((el) => el.id !== selectedId));
    setSelectedId(null);
  };

  const setElementsOf = (target: CustomizeSurface, next: DesignElement[]) => {
    if (target === 'virola') setVirolaElements(next);
    else if (target === 'leather') setLeatherElements(next);
    else setCriolloElements(next);
  };

  const handleDownloadPng = () => {
    if (elements.length === 0) {
      toast.error('Agregá al menos un elemento al diseño.');
      return;
    }
    const slug =
      surface === 'virola' ? 'virola' : surface === 'leather' ? 'base-cuero' : 'calabaza-criollo';
    setSelectedId(null);
    setPngRequest({
      title: 'Tu diseño en imagen',
      fileName: `grabado-${slug}.png`,
      design: { version: 1, surface, elements },
    });
  };

  // Si hay más diseños que mates con grabado, prende el grabado en un mate
  // más del carrito (el cliente tocó "Agregar al pedido": lo quiere grabado).
  const enableCustomizationForNewDesign = (designCount: number) => {
    if (designSlots(cartItems).length >= designCount) return;
    const candidate = cartItems.find(
      (item) =>
        item.isCustomizable &&
        variantCustomizedQty(cartItems, item.variantId) < variantTotalQty(cartItems, item.variantId)
    );
    if (!candidate) return;
    dispatch(
      setCustomizedQty({
        variantId: candidate.variantId,
        customizedQty: variantCustomizedQty(cartItems, candidate.variantId) + 1,
      })
    );
  };

  const handleAttachToOrder = () => {
    if (elements.length === 0) {
      toast.error('Agregá al menos un texto, figura o imagen antes de agregarlo al pedido.');
      return;
    }
    setSelectedId(null);
    setSaving(true);
    try {
      if (editing) {
        updateSavedDesign(editing.id, surface, elements);
        setEditing(null);
        setElementsOf(surface, []);
        toast.success('¡Cambios guardados!');
        returnToCheckoutDesigns();
        router.push(CART_CHECKOUT_URL);
        return;
      }

      const added = addSavedDesign(surface, elements, params.forSlot);
      const all = loadSavedDesigns();
      setSavedDesigns(all);
      enableCustomizationForNewDesign(all.length);
      // El lienzo queda limpio para el próximo mate.
      setElementsOf(surface, []);

      if (params.forSlot) {
        toast.success('¡Diseño agregado a tu pedido!');
        returnToCheckoutDesigns();
        router.push(CART_CHECKOUT_URL);
        return;
      }
      setJustAdded(added);
    } catch (err) {
      console.error('No se pudo guardar el diseño', err);
      toast.error('No se pudo guardar el diseño. Probá de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  const handleEditSaved = (design: SavedDesign) => {
    // Si hay algo sin agregar en el lienzo, se pide un segundo toque.
    if (elements.length > 0 && !editing && pendingConfirm !== `edit:${design.id}`) {
      setPendingConfirm(`edit:${design.id}`);
      toast('Lo que tenés en el lienzo se va a reemplazar. Tocá "Editar" de nuevo para seguir.', {
        icon: '⚠️',
        duration: 5000,
      });
      return;
    }
    setPendingConfirm(null);
    setEditing(design);
    setSurface(design.surface);
    setElementsOf(design.surface, design.elements);
    setSelectedId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    if (editing) setElementsOf(editing.surface, []);
    setEditing(null);
    setSelectedId(null);
  };

  const handleRemoveSaved = (design: SavedDesign) => {
    if (pendingConfirm !== `remove:${design.id}`) {
      setPendingConfirm(`remove:${design.id}`);
      return;
    }
    setPendingConfirm(null);
    removeSavedDesign(design.id);
    setSavedDesigns(loadSavedDesigns());
    if (editing?.id === design.id) handleCancelEdit();
  };

  const makePng = useCallback(
    () => (pngRequest ? designToPng(pngRequest.design) : Promise.reject(new Error('sin diseño'))),
    [pngRequest]
  );

  const goToCart = () => {
    if (cartItems.length > 0) {
      returnToCheckoutDesigns();
      router.push(CART_CHECKOUT_URL);
    } else {
      toast('Elegí el mate que más te guste para aplicar tu diseño.', {
        icon: '🧉',
        duration: 4000,
      });
      router.push('/shop?category=mate');
    }
  };

  return (
    <div className="space-y-4">
      {editing ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4AF37] bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span>
            Estás editando el <strong>{savedDesignLabel(savedDesigns, editing)}</strong>. Cuando
            termines tocá <strong>Guardar cambios del diseño</strong>.
          </span>
          <button
            type="button"
            onClick={handleCancelEdit}
            className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
          >
            Cancelar edición
          </button>
        </div>
      ) : (
        params.slotName && (
          <div className="rounded-xl border border-[#254642]/20 bg-[#254642]/5 px-4 py-3 text-center text-sm text-[#254642]">
            Estás diseñando el grabado de: <strong>{params.slotName}</strong>
          </div>
        )
      )}

      {/* Selector de Superficie: Virola vs Base de Cuero vs Calabaza del Criollo */}
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => {
            setSurface('virola');
            setSelectedId(null);
          }}
          className={`flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold shadow-xs transition ${
            surface === 'virola'
              ? 'bg-[#254642] text-white shadow-sm ring-2 ring-[#254642]/30'
              : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
          }`}
        >
          <span>Virola de Metal</span>
          {virolaElements.length > 0 && (
            <span className="py-0.2 ml-1 rounded-full bg-[#D4AF37] px-1.5 text-[11px] font-extrabold text-[#254642]">
              {virolaElements.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setSurface('leather');
            setSelectedId(null);
          }}
          className={`flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold shadow-xs transition ${
            surface === 'leather'
              ? 'bg-[#A86632] text-white shadow-sm ring-2 ring-[#A86632]/30'
              : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
          }`}
        >
          <span>Base de Cuero</span>
          {leatherElements.length > 0 && (
            <span className="py-0.2 ml-1 rounded-full bg-stone-900 px-1.5 text-[11px] font-extrabold text-white">
              {leatherElements.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setSurface('criollo');
            setSelectedId(null);
          }}
          className={`flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold shadow-xs transition ${
            surface === 'criollo'
              ? 'bg-[#7C3F1D] text-white shadow-sm ring-2 ring-[#7C3F1D]/30'
              : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
          }`}
        >
          <span>Calabaza del Criollo</span>
          {criolloElements.length > 0 && (
            <span className="py-0.2 ml-1 rounded-full bg-[#F3EBDD] px-1.5 text-[11px] font-extrabold text-[#7C3F1D]">
              {criolloElements.length}
            </span>
          )}
        </button>
      </div>

      {/* Indicador contextual de zona */}
      <div className="flex items-center justify-center gap-1.5 text-center text-xs text-stone-600">
        <span className="inline-block h-2 w-2 rounded-full bg-[#D4AF37]" />
        {surface === 'virola' ? (
          <p>
            <span className="font-semibold text-stone-700">Zona de grabado:</span> Anillo circular
            de metal (virola superior).
          </p>
        ) : surface === 'leather' ? (
          <p>
            <span className="font-semibold text-stone-700">Zona de grabado:</span> Faja de cuero
            color suela (lados izquierdo y derecho de la costura).
          </p>
        ) : (
          <p>
            <span className="font-semibold text-stone-700">Zona de grabado:</span> Frente de la
            calabaza del clásico Mate Criollo.
          </p>
        )}
      </div>

      {/* Lienzo y Herramientas */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start">
        <div className="flex min-w-0 flex-1 justify-center">
          {surface === 'virola' ? (
            <VirolaCanvas
              elements={elements}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onUpdateElement={handleCanvasUpdate}
            />
          ) : surface === 'leather' ? (
            <LeatherCanvas
              elements={elements}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onUpdateElement={handleCanvasUpdate}
            />
          ) : (
            <CriolloCanvas
              elements={elements}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onUpdateElement={handleCanvasUpdate}
            />
          )}
        </div>

        <CustomizeToolbar
          surface={surface}
          selectedElement={selectedElement}
          uploading={uploading}
          onAddText={handleAddText}
          onAddShape={handleAddShape}
          onUploadImage={handleUploadImage}
          onUpdateSelected={handleUpdateSelected}
          onDeleteSelected={handleDeleteSelected}
          onDeselect={() => setSelectedId(null)}
          onDownloadPng={handleDownloadPng}
          onAttachToOrder={() => {
            if (!saving) handleAttachToOrder();
          }}
          attachLabel={editing ? 'Guardar cambios del diseño' : 'Agregar diseño al pedido'}
        />
      </div>

      {savedDesigns.length > 0 && (
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-stone-800">
              Diseños agregados a tu pedido ({savedDesigns.length})
            </h2>
            <button
              type="button"
              onClick={goToCart}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#254642] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#1a3330]"
            >
              <ShoppingCart size={14} className="text-[#D4AF37]" /> Ir al carrito
            </button>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            Cada diseño va a un mate distinto. Si llevás otro mate con grabado, diseñalo arriba y
            tocá <strong>Agregar diseño al pedido</strong>: los anteriores no se borran.
          </p>
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {savedDesigns.map((design) => (
              <li
                key={design.id}
                className={`flex items-center gap-3 rounded-xl border p-2 ${
                  editing?.id === design.id
                    ? 'border-[#D4AF37] bg-amber-50/60'
                    : 'border-stone-200 bg-stone-50/60'
                }`}
              >
                <DesignThumb
                  design={{ version: 1, surface: design.surface, elements: design.elements }}
                  className="h-16 w-16"
                  rounded={design.surface === 'virola'}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-stone-800">
                    {savedDesignLabel(savedDesigns, design)}
                  </p>
                  {editing?.id === design.id ? (
                    <p className="text-xs font-medium text-amber-700">Lo estás editando</p>
                  ) : (
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEditSaved(design)}
                        className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-white px-2 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-100"
                      >
                        <Pencil size={12} /> Editar
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPngRequest({
                            title: savedDesignLabel(savedDesigns, design),
                            fileName: savedDesignFileName(savedDesigns, design, 'png'),
                            design: {
                              version: 1,
                              surface: design.surface,
                              elements: design.elements,
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-white px-2 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-100"
                      >
                        <Download size={12} /> Guardar imagen
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveSaved(design)}
                        className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50"
                        aria-label={`Quitar ${savedDesignLabel(savedDesigns, design)}`}
                      >
                        <Trash2 size={12} />
                        {pendingConfirm === `remove:${design.id}`
                          ? '¿Seguro? Tocá otra vez'
                          : 'Quitar'}
                      </button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {justAdded && (
        <div
          className="animate-in fade-in fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 duration-200"
          role="dialog"
          aria-modal="true"
          aria-label="Diseño agregado"
          onClick={(e) => {
            if (e.target === e.currentTarget) setJustAdded(null);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-xl">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setJustAdded(null)}
                className="-mt-2 -mr-2 rounded-full p-1.5 text-stone-400 hover:bg-stone-100"
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex justify-center">
              <DesignThumb
                design={{ version: 1, surface: justAdded.surface, elements: justAdded.elements }}
                className="h-28 w-28"
                rounded={justAdded.surface === 'virola'}
              />
            </div>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-base font-bold text-stone-800">
              <CheckCircle2 size={18} className="text-green-600" />¡
              {savedDesignLabel(savedDesigns, justAdded).split(' · ')[0]} agregado a tu pedido!
            </p>
            <p className="mt-1 text-sm text-stone-600">¿Llevás otro mate con grabado?</p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setJustAdded(null)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#D4AF37] bg-white px-4 py-2.5 text-sm font-bold text-[#254642] hover:bg-amber-50"
              >
                <PlusCircle size={16} /> Sí, diseñar el siguiente
              </button>
              <button
                type="button"
                onClick={() => {
                  setJustAdded(null);
                  goToCart();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#254642] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#1a3330]"
              >
                <ShoppingCart size={16} className="text-[#D4AF37]" />
                {cartItems.length > 0 ? 'No, ir al carrito' : 'No, elegir mi mate'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const design = justAdded;
                  setJustAdded(null);
                  setPngRequest({
                    title: savedDesignLabel(savedDesigns, design),
                    fileName: savedDesignFileName(savedDesigns, design, 'png'),
                    design: { version: 1, surface: design.surface, elements: design.elements },
                  });
                }}
                className="inline-flex items-center justify-center gap-1.5 py-1 text-xs font-semibold text-stone-500 hover:text-stone-700"
              >
                <Download size={13} /> Guardar este diseño como imagen
              </button>
            </div>
          </div>
        </div>
      )}

      {pngRequest && (
        <PngSaveModal
          title={pngRequest.title}
          fileName={pngRequest.fileName}
          makePng={makePng}
          onClose={() => setPngRequest(null)}
        />
      )}
    </div>
  );
}
