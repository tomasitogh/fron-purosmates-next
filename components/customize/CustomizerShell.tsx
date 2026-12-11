'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { vectorizeImage } from '@/app/customize/actions';
import { generateSvgFromDesign } from '@/lib/customize/svg-generator';
import { selectCartItems, toggleCustomization } from '@/redux/cartSlice';
import type { AppDispatch } from '@/redux/store';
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

export default function CustomizerShell() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const cartItems = useSelector(selectCartItems);

  const [surface, setSurface] = useState<CustomizeSurface>('virola');
  const [virolaElements, setVirolaElements] = useState<DesignElement[]>(() =>
    loadSavedDesign(DESIGN_STORAGE_KEY)
  );
  const [leatherElements, setLeatherElements] = useState<DesignElement[]>(() =>
    loadSavedDesign(LEATHER_STORAGE_KEY)
  );
  const [criolloElements, setCriolloElements] = useState<DesignElement[]>(() =>
    loadSavedDesign(CRIOLLO_STORAGE_KEY)
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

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
      const key =
        surface === 'virola'
          ? DESIGN_STORAGE_KEY
          : surface === 'leather'
            ? LEATHER_STORAGE_KEY
            : CRIOLLO_STORAGE_KEY;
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

  const handleDownloadSvg = async () => {
    if (elements.length === 0) {
      toast.error('Agregá al menos un elemento al diseño.');
      return;
    }
    const toastId = toast.loading('Preparando matriz SVG para grabado láser…');
    try {
      const svg = await generateSvgFromDesign({ version: 1, surface, elements });
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const surfaceSlug =
        surface === 'virola' ? 'virola' : surface === 'leather' ? 'base-cuero' : 'calabaza-criollo';
      link.download = `grabado-${surfaceSlug}.svg`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success('SVG descargado exitosamente.');
    } catch {
      toast.error('No se pudo generar el SVG.');
    } finally {
      toast.dismiss(toastId);
    }
  };

  const handleConfirm = () => {
    if (elements.length === 0) {
      toast.error('Agregá al menos un elemento al diseño.');
      return;
    }
    const design: CustomizeDesign = { version: 1, surface, elements };
    const storageKey =
      surface === 'virola'
        ? DESIGN_STORAGE_KEY
        : surface === 'leather'
          ? LEATHER_STORAGE_KEY
          : CRIOLLO_STORAGE_KEY;
    try {
      localStorage.setItem(storageKey, JSON.stringify(design));
      toast.success('¡Diseño guardado con éxito!');
    } catch {
      toast.error('No se pudo guardar el diseño.');
    }
  };

  const handleAttachToOrder = async () => {
    if (elements.length === 0) {
      toast.error('Agregá al menos un texto o figura a tu mate antes de adjuntarlo.');
      return;
    }
    const toastId = toast.loading('Adjuntando tu diseño al pedido…');
    try {
      const svg = await generateSvgFromDesign({ version: 1, surface, elements });
      const surfaceName =
        surface === 'virola' ? 'Virola' : surface === 'leather' ? 'Base-Cuero' : 'Calabaza-Criollo';
      const fileName = `Grabado-${surfaceName}.svg`;

      const design: CustomizeDesign = { version: 1, surface, elements };
      const storageKey =
        surface === 'virola'
          ? DESIGN_STORAGE_KEY
          : surface === 'leather'
            ? LEATHER_STORAGE_KEY
            : CRIOLLO_STORAGE_KEY;

      localStorage.setItem(storageKey, JSON.stringify(design));
      localStorage.setItem(ATTACHED_SVG_STORAGE_KEY, svg);
      localStorage.setItem(ATTACHED_SVG_NAME_KEY, fileName);
      window.dispatchEvent(new Event('storage'));

      // Si el cliente ya tiene un mate en el carrito que puede grabarse, le activamos el grabado automáticamente
      const customizableItem = cartItems.find((item) => item.isCustomizable);
      const alreadyHasCustomization = cartItems.some((item) => item.hasCustomization);

      if (customizableItem && !alreadyHasCustomization) {
        dispatch(
          toggleCustomization({
            variantId: customizableItem.variantId,
            hasCustomization: true,
          })
        );
      }

      toast.success('¡Diseño adjuntado con éxito!', { id: toastId });

      if (cartItems.length > 0) {
        router.push('/carrito');
      } else {
        toast('Elegí el mate que más te guste en la tienda para aplicarlo.', {
          icon: '🧉',
          duration: 4000,
        });
        router.push('/shop?category=mate');
      }
    } catch (err) {
      console.error(err);
      toast.error('No se pudo adjuntar el diseño.', { id: toastId });
    }
  };

  return (
    <div className="space-y-4">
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
          onDownloadSvg={handleDownloadSvg}
          onConfirm={handleConfirm}
          onAttachToOrder={handleAttachToOrder}
        />
      </div>
    </div>
  );
}
