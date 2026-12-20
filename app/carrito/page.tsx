'use client';

import Image from 'next/image';
import { useDispatch, useSelector } from 'react-redux';
import {
  addToCart,
  decrementItem,
  removeItem,
  selectCartItems,
  selectCartTotalQty,
  selectCartTotalPrice,
  selectCartSubtotal,
  createOrder,
  // createPreference, // [DESHABILITADO] MP — no se usa hasta reactivar
  toggleCustomization,
  setCustomizedQty,
  type CartItem,
} from '@/redux/cartSlice';
import {
  designSlots,
  variantCustomizedQty,
  variantTotalQty,
  type DesignSlot,
} from '@/lib/cartCustomization';
import { engravingBaseName, type EngravingDesign as OrderEngravingDesign } from '@/lib/engravings';
import { designToFiles } from '@/lib/customize/png-export';
import {
  SAVED_DESIGNS_EVENT,
  SAVED_DESIGNS_STORAGE_KEY,
  autoAssignDesigns,
  clearSavedDesigns,
  loadSavedDesigns,
  savedDesignLabel,
  type SavedDesign,
} from '@/lib/customize/saved-designs';
import DesignThumb from '@/components/engraving/DesignThumb';
import { isCheckoutOpened, setCheckoutOpened, takeJumpToDesigns } from '@/lib/checkoutFlow';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import axios from 'axios';
// import PaymentMethodModal from "@/components/PaymentMethodModal"; // [DESHABILITADO] MP — no se usa hasta reactivar
import { AppDispatch } from '@/redux/store';
import {
  Minus,
  Plus,
  Trash2,
  Copy,
  Upload,
  FileText,
  CheckCircle,
  Sparkles,
  Pencil,
} from 'lucide-react';
import ProductModal, { Product } from '@/components/ProductModal';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1';

export default function Carrito() {
  const dispatch = useDispatch<AppDispatch>();
  const items = useSelector(selectCartItems);
  const totalQty = useSelector(selectCartTotalQty);
  const totalPrice = useSelector(selectCartTotalPrice);
  const subtotal = useSelector(selectCartSubtotal);

  const router = useRouter();
  const { isAuthenticated, getToken } = useAuth();
  // El formulario de compra queda abierto si ya se confirmó el carrito en esta
  // visita (por ejemplo, al volver del personalizador).
  const [showCheckout, setShowCheckout] = useState(isCheckoutOpened);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'transfer'>('cash');
  const [comprobanteFile, setComprobanteFile] = useState<File | null>(null);
  const [comprobantePreview, setComprobantePreview] = useState<string | null>(null);
  const [mateNotes, setMateNotes] = useState('');
  // Un diseño por cada mate con grabado, por clave de DesignSlot. Se guarda
  // también en memoria del módulo para no perderlo al ir al personalizador y volver.
  const [designs, setDesignsState] = useState<Record<string, EngravingDesign>>(
    () => slotMemory.designs
  );
  const setDesigns = useCallback(
    (update: (prev: Record<string, EngravingDesign>) => Record<string, EngravingDesign>) => {
      setDesignsState((prev) => {
        const next = update(prev);
        rememberSlotDesigns(next);
        return next;
      });
    },
    []
  );
  const [savedDesigns, setSavedDesigns] = useState<SavedDesign[]>([]);

  const [guestData, setGuestData] = useState({
    firstname: '',
    lastname: '',
    email: '',
    phone: '',
    shippingPreference: 'vendedor',
    locality: '',
    address: '',
    floorApartment: '',
    extraIndications: '',
  });
  const [mounted, setMounted] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  useEffect(() => {
    setMounted(true);
    if (isAuthenticated) {
      (async () => {
        try {
          const token = await getToken();
          if (!token) return;
          const response = await axios.get(
            `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1'}/users/me`,
            {
              headers: { Authorization: `Bearer ${token}` },
            }
          );
          const data = response.data;
          if (data) {
            setGuestData((prev) => ({
              ...prev,
              phone: data.phoneNumber || prev.phone,
              shippingPreference: data.shippingPreference || 'vendedor',
              locality: data.locality || '',
              address: data.address || '',
              floorApartment: data.floorApartment || '',
              extraIndications: data.extraIndications || '',
              // Extract firstname/lastname from name
              firstname: prev.firstname || (data.name ? data.name.split(' ')[0] : ''),
              lastname: prev.lastname || (data.name ? data.name.split(' ').slice(1).join(' ') : ''),
            }));
          }
        } catch (e) {
          console.error('Error fetching user data', e);
        }
      })();
    }
  }, [isAuthenticated, getToken]);

  const slots = designSlots(items);
  const slotKeysJoined = slots.map((slot) => slot.key).join(',');
  const filledCount = slots.filter((slot) => designs[slot.key]).length;

  const setSlotDesign = useCallback(
    (key: string, design: EngravingDesign | null) => {
      setDesigns((prev) => {
        const old = prev[key];
        if (old?.kind === 'file' && old.previewImg && old !== design) {
          URL.revokeObjectURL(old.previewImg);
        }
        const next = { ...prev };
        if (design) next[key] = design;
        else delete next[key];
        return next;
      });
    },
    [setDesigns]
  );

  // Diseños del personalizador: se leen al entrar y cuando cambian (otra
  // pestaña, o al volver a la página).
  useEffect(() => {
    const refresh = () => setSavedDesigns(loadSavedDesigns());
    refresh();
    const onStorage = (e: StorageEvent) => {
      if (e.key === SAVED_DESIGNS_STORAGE_KEY) refresh();
    };
    window.addEventListener(SAVED_DESIGNS_EVENT, refresh);
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener(SAVED_DESIGNS_EVENT, refresh);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  // A cada mate sin diseño le toca uno del personalizador que no use otro
  // mate. Los diseños borrados en el personalizador se sueltan.
  useEffect(() => {
    const keys = slotKeysJoined ? slotKeysJoined.split(',') : [];
    setDesigns((prev) => {
      const savedIds = new Set(savedDesigns.map((d) => d.id));
      const assigned: Record<string, string> = {};
      let changed = false;
      const next = { ...prev };
      for (const key of keys) {
        const current = prev[key];
        if (!current) continue;
        if (current.kind === 'saved' && !savedIds.has(current.savedId)) {
          delete next[key];
          changed = true;
          continue;
        }
        assigned[key] = current.kind === 'saved' ? current.savedId : 'file';
      }
      for (const key of keys) {
        if (!prev[key] && clearedSlots.has(key)) {
          // Solo recibe un diseño hecho especialmente para este mate.
          const own = savedDesigns.find(
            (d) => d.forSlot === key && !Object.values(assigned).includes(d.id)
          );
          if (own) {
            next[key] = { kind: 'saved', savedId: own.id };
            changed = true;
            clearedSlots.delete(key);
            assigned[key] = own.id;
          } else {
            assigned[key] = 'cleared';
          }
        }
      }
      const fresh = autoAssignDesigns(keys, savedDesigns, assigned);
      for (const [key, savedId] of Object.entries(fresh)) {
        next[key] = { kind: 'saved', savedId };
        changed = true;
      }
      return changed ? next : prev;
    });
  }, [slotKeysJoined, savedDesigns, setDesigns]);

  const handleConfirmCart = () => {
    setShowCheckout(true);
    setCheckoutOpened(true);
    scrollToSection('checkout-section');
  };

  // Al volver del personalizador: directo a los diseños, con el formulario abierto.
  const hasItems = items.length > 0;
  useEffect(() => {
    if (!mounted || !hasItems || !takeJumpToDesigns()) return;
    scrollToSection(
      document.getElementById('engraving-section') ? 'engraving-section' : 'checkout-section'
    );
  }, [mounted, hasItems]);

  const handleUploadFile = (key: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error('El archivo supera los 10 MB. Por favor subí uno más liviano.');
      return;
    }
    const isSvg = file.name.toLowerCase().endsWith('.svg') || file.type === 'image/svg+xml';
    const isImage = file.type.startsWith('image/') || /\.(heic|heif)$/i.test(file.name);
    if (!isSvg && !isImage) {
      toast.error('Subí una imagen (foto, captura o PNG/JPG).');
      return;
    }
    clearedSlots.delete(key);
    setSlotDesign(key, {
      kind: 'file',
      file,
      fileName: file.name,
      previewImg: URL.createObjectURL(file),
    });
    toast.success('Diseño cargado');
  };

  const handlePickSaved = (slot: DesignSlot, design: SavedDesign) => {
    const repeated = slots.find((other) => {
      const d = designs[other.key];
      return other.key !== slot.key && d?.kind === 'saved' && d.savedId === design.id;
    });
    clearedSlots.delete(slot.key);
    setSlotDesign(slot.key, { kind: 'saved', savedId: design.id });
    if (repeated) {
      toast(
        `Es el mismo diseño que el del mate ${repeated.position}. Si este mate lleva otro, diseñalo con "Diseñar el grabado de este mate".`,
        { icon: '⚠️', duration: 7000 }
      );
    }
  };

  const designName = (design: EngravingDesign): string => {
    if (design.kind === 'file') return design.fileName;
    const saved = savedDesigns.find((d) => d.id === design.savedId);
    return saved ? savedDesignLabel(savedDesigns, saved) : 'Diseño del personalizador';
  };

  const handleFinalizePurchase = async () => {
    // Validation
    if (!guestData.firstname || !guestData.lastname || !guestData.phone) {
      toast.error('Nombre, apellido y teléfono son obligatorios.');
      return;
    }
    if (!isAuthenticated && !guestData.email) {
      toast.error('El email es obligatorio para continuar.');
      return;
    }
    if (guestData.shippingPreference === 'correo') {
      if (!guestData.locality || !guestData.address || !guestData.floorApartment) {
        toast.error(
          'Para envío por Correo Argentino, la localidad, dirección exacta y piso/departamento son obligatorios.'
        );
        return;
      }
    }

    // Validación de comprobante si eligió Transferencia bancaria
    if (paymentMethod === 'transfer' && !comprobanteFile) {
      toast.error('Por favor, subí el comprobante de pago para continuar.');
      return;
    }

    // Validación de grabado si hay productos personalizados
    const missingDesign = slots.find((slot) => !designs[slot.key]);
    if (missingDesign) {
      toast.error(
        slots.length === 1
          ? 'Por favor, subí el diseño de tu grabado para continuar.'
          : `Falta el diseño del mate ${missingDesign.position} (${slotLabel(items, missingDesign)}).`
      );
      document.getElementById(`design-slot-${missingDesign.key}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
      return;
    }

    try {
      let uploadedReceiptUrl: string | undefined = undefined;

      // Subir archivo real a Cloudinary si es transferencia
      if (paymentMethod === 'transfer' && comprobanteFile) {
        const toastId = toast.loading('Subiendo comprobante de pago...');
        try {
          const receiptFormData = new FormData();
          receiptFormData.append('file', comprobanteFile);

          const uploadRes = await axios.post(`${API_URL}/orders/upload-receipt`, receiptFormData, {
            headers: {
              'Content-Type': 'multipart/form-data',
            },
          });

          uploadedReceiptUrl = uploadRes.data?.receiptUrl;
          toast.success('Comprobante subido correctamente', { id: toastId });
        } catch (uploadErr: any) {
          console.error('Error al subir comprobante:', uploadErr);
          const errMsg =
            uploadErr.response?.data?.error ||
            'Error al subir el comprobante. Por favor intentá nuevamente.';
          toast.error(errMsg, { id: toastId });
          return;
        }
      }

      // Subir cada diseño de grabado para que el admin lo vea en el pedido.
      // Si alguno falla, el pedido se registra igual (no perder la venta) y se
      // le pide al cliente que lo mande por WhatsApp.
      const engravingDesigns: EngravingDesignPayload[] = [];
      if (slots.length > 0) {
        const toastId = toast.loading(
          slots.length === 1
            ? 'Subiendo tu diseño de grabado...'
            : 'Subiendo tus diseños de grabado...'
        );
        const failed: number[] = [];
        for (const slot of slots) {
          const design = designs[slot.key];
          const uploaded = design ? await uploadSlotDesign(design, slot, savedDesigns) : null;
          if (design && uploaded) {
            engravingDesigns.push({
              position: slot.position,
              variantId: slot.variantId,
              label: slotLabel(items, slot),
              fileName: designName(design),
              ...uploaded,
            });
          } else {
            failed.push(slot.position);
          }
        }
        if (failed.length === 0) {
          toast.success(slots.length === 1 ? 'Diseño subido' : 'Diseños subidos', { id: toastId });
        } else {
          toast.error(
            `No pudimos subir ${failed.length === 1 ? 'el diseño del mate' : 'los diseños de los mates'} ${failed.join(', ')}. Tu pedido se registra igual: mandanos ${failed.length === 1 ? 'ese diseño' : 'esos diseños'} por WhatsApp.`,
            { id: toastId, duration: 10000 }
          );
        }
      }

      // Unificamos las notas del mate, indicaciones de envío y referencias de archivos
      const indicationsList: string[] = [];
      if (mateNotes.trim()) {
        indicationsList.push(`Aclaraciones mate: ${mateNotes.trim()}`);
      }
      if (guestData.extraIndications.trim()) {
        indicationsList.push(`Envío: ${guestData.extraIndications.trim()}`);
      }
      if (slots.length === 1) {
        const only = designs[slots[0].key];
        if (only) indicationsList.push(`Grabado: ${designName(only)}`);
      } else if (slots.length > 1) {
        // La columna del pedido es corta: nombres recortados.
        const names = slots.map((slot) => {
          const design = designs[slot.key];
          return `${slot.position}) ${shorten(design ? designName(design) : '-', 30)}`;
        });
        indicationsList.push(`Grabados (${slots.length}): ${names.join(', ')}`);
      }
      if (paymentMethod === 'transfer' && comprobanteFile) {
        indicationsList.push(
          `Comprobante Transferencia: ${comprobanteFile.name} (${(comprobanteFile.size / 1024).toFixed(1)} KB)`
        );
      }
      const combinedIndications = indicationsList.join(' | ');

      const orderData = {
        items,
        getToken: isAuthenticated ? getToken : undefined,
        guestData: {
          guestPhone: guestData.phone,
          guestFirstname: guestData.firstname,
          guestLastname: guestData.lastname,
          shippingPreference: guestData.shippingPreference,
          locality: guestData.locality,
          address: guestData.address,
          floorApartment: guestData.floorApartment,
          extraIndications: combinedIndications,
          receiptUrl: uploadedReceiptUrl,
          ...(!isAuthenticated
            ? {
                guestEmail: guestData.email,
              }
            : {}),
        },
        paymentMethod,
        receiptUrl: uploadedReceiptUrl,
        engravingDesigns,
      };

      const resultAction = await dispatch(createOrder(orderData));

      if (createOrder.fulfilled.match(resultAction)) {
        const order = resultAction.payload;

        if (paymentMethod === 'transfer') {
          toast.success('Pedido realizado con éxito. ¡Gracias!');
          router.push(`/compra-exitosa?orderId=${order.id}`);
        } else {
          // Cash
          const phoneNumber = '5491130548207';
          const message = `Hola, realicé el pedido #${order.id} (Efectivo).${
            mateNotes ? ` Aclaración: ${mateNotes}` : ''
          }`;
          const whatsappUrl = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
          window.open(whatsappUrl, '_blank');
          toast.success('Pedido realizado. Redirigiendo a WhatsApp...');
          router.push(`/compra-exitosa?orderId=${order.id}`);
        }

        dispatch({ type: 'cart/clearCart' });
        // El pedido ya tiene sus diseños: el próximo empieza de cero.
        clearSavedDesigns();
        forgetSlotDesigns();
        setCheckoutOpened(false);
      } else {
        toast.error('Error al crear la orden');
      }
    } catch (error) {
      console.error(error);
      toast.error('Ocurrió un error');
    }
  };

  // [DESHABILITADO] Descuento por método de pago — precio final siempre es el total
  if (!mounted) {
    return null;
  }

  // ... (rendering)

  if (totalQty === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="text-center">
          <h1 className="mb-4 text-3xl font-bold text-gray-800">Tu Carrito</h1>
          <p className="mb-8 text-gray-600">Tu carrito está vacío</p>
          <button
            onClick={() => router.push('/shop')}
            className="rounded-lg bg-[#D4AF37] px-6 py-3 font-semibold text-[#254642] transition hover:bg-[#DAA520]"
          >
            Ir a comprar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="mb-8 text-3xl font-bold text-gray-800">Tu Carrito</h1>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Lista de productos — layout tipo prototipo:
                       [img-badge]   nombre           $precio
                                     variant
                                     [controles]                */}
        <div className="space-y-3 lg:col-span-2">
          {items.map((item, index) => {
            // G2: thumbnail usa variantImageUrl si está (foto del SKU
            // específico), sino la primera imagen del product.
            const thumbUrl = item.variantImageUrl ?? item.images?.[0]?.url;
            const thumbTransform = item.variantImageUrl
              ? null // las imágenes de variant no tienen transform del admin editor
              : item.images?.[0];
            // E7: chip con el `name` de la variant.
            const variantLabel = item.variantName || item.variantSku;
            return (
              <div
                key={`${item.variantId}-${!!item.hasCustomization}`}
                className="flex items-center gap-4 rounded-lg bg-white p-4 shadow-sm sm:p-5"
              >
                {/* Imagen con badge numerado */}
                <div
                  className="relative h-20 w-20 flex-shrink-0 cursor-pointer overflow-hidden rounded-lg bg-gray-100 transition hover:opacity-90 sm:h-24 sm:w-24"
                  onClick={() => setSelectedProduct(item)}
                >
                  {thumbUrl ? (
                    <Image
                      src={thumbUrl}
                      alt={item.name}
                      fill
                      className="object-cover"
                      style={
                        thumbTransform
                          ? {
                              transform: `scale(${thumbTransform.scale || 1}) translate(${thumbTransform.x || 0}%, ${thumbTransform.y || 0}%)`,
                              transformOrigin: 'center',
                            }
                          : undefined
                      }
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gray-100 text-gray-400">
                      <span className="text-xs">Sin img</span>
                    </div>
                  )}
                  {/* Badge numerado — esquina superior derecha */}
                  <div className="absolute top-0 right-0 flex h-6 w-6 items-center justify-center rounded-full border border-gray-300 bg-white text-xs font-bold text-gray-700 shadow-sm">
                    {index + 1}
                  </div>
                </div>

                {/* Centro: nombre + variant + controles */}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-gray-900">{item.name}</p>
                  {variantLabel && (
                    <p className="truncate text-sm text-gray-500" title={item.variantSku}>
                      {variantLabel}
                    </p>
                  )}

                  {/* Controles: cantidad, personalizar, eliminar */}
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <div className="flex items-center rounded-md border border-gray-300 bg-white">
                      <button
                        onClick={() =>
                          dispatch(
                            decrementItem({
                              variantId: item.variantId,
                              hasCustomization: item.hasCustomization,
                            })
                          )
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-l-md border-0 p-0 text-gray-800 transition hover:bg-gray-100 active:bg-gray-200"
                        aria-label="Disminuir cantidad"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="min-w-[28px] px-1 text-center text-sm font-medium text-gray-800">
                        {item.qty}
                      </span>
                      <button
                        onClick={async () => {
                          const result = await dispatch(addToCart(item));
                          if (addToCart.rejected.match(result)) {
                            toast.error('Este producto no tiene stock disponible');
                          }
                        }}
                        disabled={item.qty >= item.variantStock}
                        className="flex h-9 w-9 items-center justify-center rounded-r-md border-0 p-0 text-gray-800 transition hover:bg-gray-100 active:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50"
                        aria-label="Aumentar cantidad"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    {item.isCustomizable && (
                      <CustomizationControl
                        item={item}
                        items={items}
                        isFirstLineOfVariant={
                          items.findIndex((i) => i.variantId === item.variantId) === index
                        }
                        onToggle={() =>
                          dispatch(
                            toggleCustomization({
                              variantId: item.variantId,
                              hasCustomization: !item.hasCustomization,
                            })
                          )
                        }
                        onSetCustomizedQty={(customizedQty) =>
                          dispatch(setCustomizedQty({ variantId: item.variantId, customizedQty }))
                        }
                      />
                    )}

                    <button
                      onClick={() =>
                        dispatch(
                          removeItem({
                            variantId: item.variantId,
                            hasCustomization: item.hasCustomization,
                          })
                        )
                      }
                      className="ml-auto flex items-center gap-1 py-1 text-xs text-red-600 transition hover:text-red-800"
                      aria-label="Eliminar del carrito"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Eliminar
                    </button>
                  </div>
                </div>

                {/* Precio a la derecha */}
                <div className="flex-shrink-0 text-right">
                  <p className="font-bold text-gray-900">${item.price.toLocaleString('es-AR')}</p>
                  {item.qty > 1 && (
                    <p className="mt-0.5 text-xs text-gray-500">
                      x{item.qty} = ${(item.price * item.qty).toLocaleString('es-AR')}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Resumen del pedido */}
        <div className="lg:col-span-1">
          <div className="sticky top-24 rounded-lg bg-white p-6 shadow-md">
            <h2 className="mb-4 text-xl font-bold text-gray-800">Resumen del Pedido</h2>

            <div className="mb-4 space-y-2">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal ({totalQty} productos)</span>
                <span>${subtotal.toLocaleString('es-AR')}</span>
              </div>

              {/* [DESHABILITADO] Descuento combo — hasta reactivar
                            {hasComboDiscount && (
                                <div className="flex justify-between text-green-600 font-semibold">
                                    <span>🎉 Descuento Combo (10%)</span>
                                    <span>-${discount.toLocaleString('es-AR')}</span>
                                </div>
                            )}
                            */}
            </div>

            {/* [DESHABILITADO] Banner combo — hasta reactivar
                        {hasComboDiscount && (
                            <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4">
                                <p className="text-sm text-green-800 font-medium">
                                    ✅ ¡Combo aplicado! tenés Mate + Bombilla
                                </p>
                            </div>
                        )}
                        */}

            <div className="mb-4 border-t pt-4">
              <div className="flex justify-between text-lg font-bold text-gray-800">
                <span>Total</span>
                <span>${totalPrice.toLocaleString('es-AR')}</span>
              </div>
            </div>

            <button
              onClick={handleConfirmCart}
              className="mb-3 w-full rounded-lg bg-[#D4AF37] px-6 py-3 font-semibold text-[#254642] transition hover:bg-[#DAA520]"
            >
              Confirmar carrito
            </button>

            <button
              onClick={() => router.push('/shop')}
              className="w-full rounded-lg bg-gray-200 px-6 py-3 font-semibold text-gray-800 transition hover:bg-gray-300"
            >
              Seguir Comprando
            </button>
          </div>
        </div>
      </div>

      {/* CHECKOUT FORM */}
      {showCheckout && (
        <div
          id="checkout-section"
          className="mx-auto mt-8 max-w-4xl scroll-mt-20 rounded-lg bg-white p-6 shadow-md"
        >
          <h2 className="mb-6 text-2xl font-bold text-gray-800">Finalizar Compra</h2>

          {/* Subtítulo 1: Método de pago */}
          <div className="mb-12">
            <h3 className="mb-4 border-b pb-2 text-lg font-semibold text-gray-800">
              Método de pago
            </h3>
            <div className="space-y-4">
              {/* Efectivo */}
              <label className="flex cursor-pointer items-start space-x-3 rounded-lg border p-3 transition hover:bg-gray-50">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="cash"
                  checked={paymentMethod === 'cash'}
                  onChange={() => setPaymentMethod('cash')}
                  className="mt-1 h-4 w-4 text-[#D4AF37] focus:ring-[#D4AF37]"
                />
                <div>
                  <span className="font-medium text-gray-800">Efectivo </span>
                  {/* [DESHABILITADO] Badge descuento — hasta reactivar
                                    <span className="text-green-600 font-bold text-sm bg-green-100 px-2 py-0.5 rounded ml-2">10% OFF</span>
                                    */}
                  <p className="mt-1 text-sm text-gray-500">
                    El vendedor se comunicará con vos para coordinar el pago y el envío.
                  </p>
                </div>
              </label>

              {/* Transferencia bancaria */}
              <label className="flex cursor-pointer items-start space-x-3 rounded-lg border p-3 transition hover:bg-gray-50">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="transfer"
                  checked={paymentMethod === 'transfer'}
                  onChange={() => setPaymentMethod('transfer')}
                  className="mt-1 h-4 w-4 text-[#D4AF37] focus:ring-[#D4AF37]"
                />
                <div className="w-full">
                  <div>
                    <span className="font-medium text-gray-800">Transferencia bancaria</span>
                  </div>
                  <p className="mt-1 text-sm text-gray-500">
                    Aboná mediante transferencia a nuestro alias y adjuntá tu comprobante.
                  </p>

                  {paymentMethod === 'transfer' && (
                    <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-4">
                      <p className="mb-2 text-sm font-medium text-gray-700">
                        El alias para transferir es:
                      </p>
                      <div className="mb-3 flex items-center gap-2">
                        <code className="rounded border border-gray-200 bg-white px-2.5 py-1.5 font-mono text-sm font-bold text-gray-900">
                          puros.mates2026
                        </code>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            navigator.clipboard.writeText('puros.mates2026');
                            toast.success('Alias copiado');
                          }}
                          className="rounded-md border bg-white p-1.5 text-gray-600 transition hover:bg-gray-50 hover:text-gray-900"
                          title="Copiar alias"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                      </div>

                      {/* Caja para subir comprobante */}
                      <div className="mt-4">
                        <label className="mb-1.5 block text-sm font-medium text-gray-700">
                          Subir comprobante de pago (Obligatorio)
                        </label>
                        <p className="mb-3 text-xs text-gray-500">
                          Podés adjuntar una captura de pantalla, foto o archivo PDF (máx. 10 MB).
                        </p>

                        {!comprobanteFile ? (
                          <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-white p-5 text-center transition hover:border-[#D4AF37] hover:bg-amber-50/20">
                            <Upload className="mb-2 h-7 w-7 text-gray-400" />
                            <span className="text-sm font-medium text-gray-700">
                              Hacé clic acá para seleccionar tu comprobante
                            </span>
                            <span className="mt-1 text-xs text-gray-400">
                              Formatos permitidos: PNG, JPG, JPEG, WEBP o PDF
                            </span>
                            <input
                              type="file"
                              accept="image/*,application/pdf"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                if (file.size > 10 * 1024 * 1024) {
                                  toast.error(
                                    'El archivo supera los 10 MB. Por favor subí uno más liviano.'
                                  );
                                  return;
                                }
                                setComprobanteFile(file);
                                if (file.type.startsWith('image/')) {
                                  setComprobantePreview(URL.createObjectURL(file));
                                } else {
                                  setComprobantePreview(null);
                                }
                                toast.success('Comprobante adjuntado');
                              }}
                            />
                          </label>
                        ) : (
                          <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-white p-3 shadow-xs">
                            <div className="flex items-center gap-3 overflow-hidden">
                              {comprobantePreview ? (
                                <div className="relative h-14 w-14 flex-shrink-0 overflow-hidden rounded-md border border-gray-200 bg-gray-50">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={comprobantePreview}
                                    alt="Comprobante"
                                    className="h-full w-full object-cover"
                                  />
                                </div>
                              ) : (
                                <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-600">
                                  <FileText className="h-7 w-7" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-gray-800">
                                  {comprobanteFile.name}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {(comprobanteFile.size / 1024).toFixed(1)} KB •{' '}
                                  {comprobanteFile.type.includes('pdf')
                                    ? 'Documento PDF'
                                    : 'Imagen'}
                                </p>
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-green-600">
                                  <CheckCircle className="h-3 w-3" /> Adjunto con éxito
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                if (comprobantePreview) {
                                  URL.revokeObjectURL(comprobantePreview);
                                }
                                setComprobanteFile(null);
                                setComprobantePreview(null);
                              }}
                              className="rounded-md p-2 text-gray-400 transition hover:bg-gray-100 hover:text-red-600"
                              title="Quitar comprobante"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </label>
            </div>
          </div>

          {/* Preferencia de envío */}
          <div className="mb-8 border-b pb-8">
            <h3 className="mb-4 border-b pb-2 text-lg font-semibold text-gray-800">
              Preferencia de envío
            </h3>
            <div className="space-y-4">
              <label className="flex cursor-pointer items-start space-x-3 rounded-lg border p-3 transition hover:bg-gray-50">
                <input
                  type="radio"
                  name="shippingPreference"
                  value="correo"
                  checked={guestData.shippingPreference === 'correo'}
                  onChange={() => setGuestData({ ...guestData, shippingPreference: 'correo' })}
                  className="mt-1 h-4 w-4 text-[#D4AF37] focus:ring-[#D4AF37]"
                />
                <div>
                  <span className="font-medium text-gray-800">Correo Argentino</span>
                  <p className="mt-1 text-sm text-gray-500">Envíos a todo el país.</p>
                </div>
              </label>

              <label className="flex cursor-pointer items-start space-x-3 rounded-lg border p-3 transition hover:bg-gray-50">
                <input
                  type="radio"
                  name="shippingPreference"
                  value="vendedor"
                  checked={guestData.shippingPreference === 'vendedor'}
                  onChange={() => setGuestData({ ...guestData, shippingPreference: 'vendedor' })}
                  className="mt-1 h-4 w-4 text-[#D4AF37] focus:ring-[#D4AF37]"
                />
                <div>
                  <span className="font-medium text-gray-800">Me comunico con el vendedor</span>
                  <p className="mt-1 text-sm text-gray-500">
                    Coordinar un punto de retiro con el vendedor.
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Subtítulo 2: Datos personales */}
          <div className="mb-8">
            <h3 className="margin mb-4 border-b pb-2 text-lg font-semibold text-gray-800">
              Datos personales
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Nombre (Obligatorio)
                </label>
                <input
                  type="text"
                  value={guestData.firstname}
                  onChange={(e) => setGuestData({ ...guestData, firstname: e.target.value })}
                  className="w-full rounded-lg border px-3 py-2 focus:border-[#D4AF37] focus:ring-[#D4AF37]"
                  placeholder="Tu nombre"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Apellido (Obligatorio)
                </label>
                <input
                  type="text"
                  value={guestData.lastname}
                  onChange={(e) => setGuestData({ ...guestData, lastname: e.target.value })}
                  className="w-full rounded-lg border px-3 py-2 focus:border-[#D4AF37] focus:ring-[#D4AF37]"
                  placeholder="Tu apellido"
                  required
                />
              </div>

              {!isAuthenticated && (
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Email (Obligatorio)
                  </label>
                  <input
                    type="email"
                    value={guestData.email}
                    onChange={(e) => setGuestData({ ...guestData, email: e.target.value })}
                    className="w-full rounded-lg border px-3 py-2 focus:border-[#D4AF37] focus:ring-[#D4AF37]"
                    placeholder="tu@email.com"
                    required
                  />
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Número de teléfono (Obligatorio)
                </label>
                <input
                  type="tel"
                  value={guestData.phone}
                  onChange={(e) => setGuestData({ ...guestData, phone: e.target.value })}
                  className="w-full rounded-lg border px-3 py-2 focus:border-[#D4AF37] focus:ring-[#D4AF37]"
                  placeholder="Ej: 11 1234 5678"
                  required
                />
                <p className="mt-1 text-xs text-gray-500">Para coordinar el envío y pago.</p>
              </div>

              {guestData.shippingPreference === 'correo' && (
                <>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Localidad (Obligatorio)
                    </label>
                    <input
                      type="text"
                      value={guestData.locality}
                      onChange={(e) => setGuestData({ ...guestData, locality: e.target.value })}
                      className="w-full rounded-lg border px-3 py-2 focus:border-[#D4AF37] focus:ring-[#D4AF37]"
                      placeholder="Ej: Córdoba Capital"
                      required
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Dirección exacta (Obligatorio)
                    </label>
                    <input
                      type="text"
                      value={guestData.address}
                      onChange={(e) => setGuestData({ ...guestData, address: e.target.value })}
                      className="w-full rounded-lg border px-3 py-2 focus:border-[#D4AF37] focus:ring-[#D4AF37]"
                      placeholder="Ej: San Martín 123"
                      required
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Piso y departamento (Obligatorio)
                    </label>
                    <input
                      type="text"
                      value={guestData.floorApartment}
                      onChange={(e) =>
                        setGuestData({ ...guestData, floorApartment: e.target.value })
                      }
                      className="w-full rounded-lg border px-3 py-2 focus:border-[#D4AF37] focus:ring-[#D4AF37]"
                      placeholder="Ej: PB A"
                      required
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Indicaciones extras
                    </label>
                    <input
                      type="text"
                      value={guestData.extraIndications}
                      onChange={(e) =>
                        setGuestData({ ...guestData, extraIndications: e.target.value })
                      }
                      className="w-full rounded-lg border px-3 py-2 focus:border-[#D4AF37] focus:ring-[#D4AF37]"
                      placeholder="Ej: Tocar el timbre del medio"
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Sección Grabado Láser (si hay mates personalizados en el carrito) */}
          {slots.length > 0 && (
            <div
              id="engraving-section"
              className="mb-8 scroll-mt-24 rounded-xl border border-gray-200 bg-white p-5 shadow-xs"
            >
              <div className="border-b pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-[#D4AF37]" />
                    <h3 className="text-lg font-semibold text-gray-800">Diseño del grabado</h3>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                      filledCount === slots.length
                        ? 'bg-green-100 text-green-800'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {slots.length === 1
                      ? filledCount === 1
                        ? 'Diseño listo'
                        : 'Falta el diseño'
                      : `${filledCount} de ${slots.length} mates con diseño`}
                  </span>
                </div>
                <p className="mt-1 text-xs text-gray-600">
                  {slots.length === 1
                    ? 'Diseñalo en nuestro personalizador o subí una foto o imagen.'
                    : `Llevás ${slots.length} mates con grabado: cada uno lleva su diseño. Diseñalos en el personalizador o subí una foto o imagen.`}
                </p>
              </div>

              <div className="mt-2 space-y-2">
                {slots.map((slot) => (
                  <DesignSlotCard
                    key={slot.key}
                    slot={slot}
                    title={
                      slots.length > 1
                        ? `Mate ${slot.position}: ${slotLabel(items, slot)}`
                        : slotLabel(items, slot)
                    }
                    design={designs[slot.key]}
                    savedDesigns={savedDesigns}
                    usedBy={(savedId) =>
                      slots.find((other) => {
                        const d = designs[other.key];
                        return (
                          other.key !== slot.key && d?.kind === 'saved' && d.savedId === savedId
                        );
                      })?.position
                    }
                    onUpload={(e) => handleUploadFile(slot.key, e)}
                    onPickSaved={(design) => handlePickSaved(slot, design)}
                    onClear={() => {
                      clearedSlots.add(slot.key);
                      setSlotDesign(slot.key, null);
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Subtítulo: Aclaraciones sobre el mate o grabado */}
          <div className="mb-8 border-b pb-8">
            <h3 className="mb-2 border-b pb-2 text-lg font-semibold text-gray-800">Aclaraciones</h3>
            <p className="mb-3 text-sm text-gray-600">
              Cada calabaza es un fruto natural único. Dejanos acá si tenés alguna preferencia o
              algún detalle especial sobre el mate o grabado.
            </p>
            <textarea
              rows={3}
              value={mateNotes}
              onChange={(e) => setMateNotes(e.target.value)}
              placeholder="Ej: Prefiero una calabaza de tamaño mediano/chico, o algún detalle específico sobre el mate o el grabado..."
              className="w-full rounded-lg border border-gray-300 p-3 text-sm focus:border-[#D4AF37] focus:ring-[#D4AF37] focus:outline-none"
            />
          </div>

          {/* Total y Comprar */}
          <div className="flex flex-col items-end border-t pt-6">
            <div className="mb-6 flex items-end gap-x-3">
              {/* [DESHABILITADO] Descuento por método de pago — hasta reactivar
                            {(paymentMethod === 'cash' || paymentMethod === 'transfer') ? (
                                <>
                                    <div className="text-gray-400 line-through text-lg">
                                        ${totalPrice.toLocaleString('es-AR')}
                                    </div>
                                    <div className="text-3xl font-bold text-gray-800">
                                        ${displayTotal.toLocaleString('es-AR')}
                                    </div>
                                    <span className="text-green-600 font-bold bg-green-100 px-2 py-1 rounded text-sm mb-1">
                                        10% OFF
                                    </span>
                                </>
                            ) : (
                                <div className="text-3xl font-bold text-gray-800">
                                    ${totalPrice.toLocaleString('es-AR')}
                                </div>
                            )}
                            */}
              <div className="text-3xl font-bold text-gray-800">
                ${totalPrice.toLocaleString('es-AR')}
              </div>
            </div>

            <button
              onClick={handleFinalizePurchase}
              className="w-full rounded-lg bg-[#D4AF37] px-8 py-3 text-lg font-bold text-[#254642] shadow-lg transition hover:bg-[#DAA520] sm:w-auto"
            >
              Confirmar Compra
            </button>
          </div>
        </div>
      )}

      {selectedProduct && (
        <ProductModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />
      )}
    </div>
  );
}

type EngravingDesignPayload = OrderEngravingDesign;

/**
 * Diseño cargado en un mate: uno hecho en el personalizador (se guarda en la
 * lista del navegador) o un archivo que eligió el cliente.
 */
type EngravingDesign =
  | { kind: 'saved'; savedId: string }
  | { kind: 'file'; file: File; fileName: string; previewImg: string };

// Diseños por mate mientras la pestaña sigue abierta: así no se pierden al ir
// al personalizador y volver (los archivos subidos no entran en localStorage).
/**
 * Lleva a una sección dejando lugar para el encabezado fijo. Se repite cuando
 * la página termina de acomodarse: en iPhone el scroll suave a veces quedaba
 * corto o al final. La corrección solo actúa si quedó lejos, para no pelear
 * con el dedo del cliente.
 */
function scrollToSection(id: string): void {
  const go = (smooth: boolean) => {
    const section = document.getElementById(id);
    if (!section) return;
    const top = section.getBoundingClientRect().top + window.scrollY - 90;
    window.scrollTo({ top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' });
  };
  setTimeout(() => go(true), 100);
  setTimeout(() => {
    const top = document.getElementById(id)?.getBoundingClientRect().top;
    if (top !== undefined && (top < 0 || top > 250)) go(false);
  }, 900);
}

const slotMemory: { designs: Record<string, EngravingDesign> } = { designs: {} };
// Mates que el cliente dejó vacíos a propósito ("Cambiar diseño"): no se les
// vuelve a asignar un diseño solo hasta que elija uno o diseñe uno para ese mate.
const clearedSlots = new Set<string>();

function rememberSlotDesigns(designs: Record<string, EngravingDesign>): void {
  slotMemory.designs = designs;
}

function forgetSlotDesigns(): void {
  slotMemory.designs = {};
  clearedSlots.clear();
}

/** Sube un diseño (con un reintento). Devuelve la URL o null si no se pudo. */
async function uploadEngraving(file: File): Promise<string | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await axios.post<{ url?: string }>(`${API_URL}/orders/upload-engraving`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data.url) return res.data.url;
    } catch (err) {
      console.error('Error al subir diseño de grabado', err);
    }
  }
  return null;
}

/**
 * Sube el diseño de un mate. Los del personalizador van como PNG (lo que ve
 * el cliente, con las letras) y además como SVG para la grabadora del admin.
 */
async function uploadSlotDesign(
  design: EngravingDesign,
  slot: DesignSlot,
  savedDesigns: SavedDesign[]
): Promise<{ url: string; svgUrl?: string } | null> {
  if (design.kind === 'file') {
    const url = await uploadEngraving(design.file);
    return url ? { url } : null;
  }
  const saved = savedDesigns.find((d) => d.id === design.savedId);
  if (!saved) return null;
  try {
    const { png, svg } = await designToFiles(
      { version: 1, surface: saved.surface, elements: saved.elements },
      engravingBaseName(`grabado-mate-${slot.position}`)
    );
    const url = await uploadEngraving(png);
    if (!url) return null;
    // Si el SVG falla, el pedido igual tiene el PNG.
    const svgUrl = await uploadEngraving(svg);
    return svgUrl ? { url, svgUrl } : { url };
  } catch (err) {
    console.error('Error al armar la imagen del diseño', err);
    return null;
  }
}

function shorten(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** "Mate Imperial Deluxe · Negro (1 de 2)" */
function slotLabel(items: CartItem[], slot: DesignSlot): string {
  const item = items.find((i) => i.variantId === slot.variantId && i.hasCustomization);
  const variant = item?.variantName || item?.variantSku;
  const name = `${item?.name ?? 'Mate'}${variant ? ` · ${variant}` : ''}`;
  return slot.unitsOfVariant > 1 ? `${name} (${slot.unit} de ${slot.unitsOfVariant})` : name;
}

/**
 * Grabado de una línea del carrito. Con una sola unidad del producto es un
 * checkbox; con varias, el cliente elige cuántas van personalizadas.
 */
function CustomizationControl({
  item,
  items,
  isFirstLineOfVariant,
  onToggle,
  onSetCustomizedQty,
}: {
  item: CartItem;
  items: CartItem[];
  isFirstLineOfVariant: boolean;
  onToggle: () => void;
  onSetCustomizedQty: (customizedQty: number) => void;
}) {
  const cost = `+$${item.customizationCost?.toLocaleString('es-AR') ?? 0}`;
  const total = variantTotalQty(items, item.variantId);

  if (total <= 1) {
    return (
      <label className="flex cursor-pointer items-center gap-1.5 select-none">
        <input
          type="checkbox"
          checked={item.hasCustomization || false}
          onChange={onToggle}
          className="h-4 w-4 cursor-pointer rounded text-blue-600 focus:ring-blue-500"
        />
        <span className="text-xs text-gray-600">Personalizado ({cost})</span>
      </label>
    );
  }

  // El selector va una sola vez por producto; la otra línea solo dice qué es.
  if (!isFirstLineOfVariant) {
    return (
      <span className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
        {item.hasCustomization ? 'Con grabado' : 'Sin grabado'}
      </span>
    );
  }

  const customized = variantCustomizedQty(items, item.variantId);
  const splitInTwoLines = customized > 0 && customized < total;
  return (
    <label className="flex flex-wrap items-center gap-1.5 text-xs text-gray-600">
      {splitInTwoLines && (
        <span className="rounded bg-gray-100 px-2 py-0.5">
          {item.hasCustomization ? 'Con grabado' : 'Sin grabado'}
        </span>
      )}
      <span>Personalizados ({cost} c/u):</span>
      <select
        value={customized}
        onChange={(e) => onSetCustomizedQty(Number(e.target.value))}
        className="rounded border border-gray-300 bg-white px-1.5 py-1 text-xs font-medium text-gray-800 focus:border-[#D4AF37] focus:ring-[#D4AF37]"
        aria-label={`Cuántos de los ${total} van personalizados`}
      >
        {Array.from({ length: total + 1 }, (_, n) => (
          <option key={n} value={n}>
            {n === 0 ? 'Ninguno' : n === total ? `Los ${total}` : `${n} de ${total}`}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Carga y vista previa del diseño de un mate con grabado. */
function DesignSlotCard({
  slot,
  title,
  design,
  savedDesigns,
  usedBy,
  onUpload,
  onPickSaved,
  onClear,
}: {
  slot: DesignSlot;
  title: string;
  design: EngravingDesign | undefined;
  savedDesigns: SavedDesign[];
  /** Número del otro mate que ya usa ese diseño, si hay. */
  usedBy: (savedId: string) => number | undefined;
  onUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onPickSaved: (design: SavedDesign) => void;
  onClear: () => void;
}) {
  const saved =
    design?.kind === 'saved' ? savedDesigns.find((d) => d.id === design.savedId) : undefined;
  const customizeHref = `/customize?mate=${encodeURIComponent(slot.key)}&nombre=${encodeURIComponent(title)}`;

  return (
    <div id={`design-slot-${slot.key}`} className="space-y-3 border-t pt-4 first:border-t-0">
      <p className="text-sm font-bold text-gray-800">
        {title}
        {!design && <span className="ml-2 text-xs font-medium text-red-600">Falta el diseño</span>}
      </p>

      {!design ? (
        <div className="space-y-3">
          <Link
            href={customizeHref}
            className="flex w-full items-center justify-center gap-2.5 rounded-lg border-2 border-[#D4AF37] bg-white px-4 py-3 text-center font-bold text-[#254642] shadow-sm transition hover:bg-[#D4AF37]"
          >
            <Sparkles className="h-5 w-5 text-[#D4AF37]" />
            <span className="text-sm sm:text-base">Diseñar el grabado de este mate</span>
          </Link>

          {savedDesigns.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold text-gray-600">
                O elegí uno de tus diseños:
              </p>
              <div className="flex flex-wrap gap-2">
                {savedDesigns.map((d) => {
                  const other = usedBy(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onPickSaved(d)}
                      className="flex w-24 flex-col items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 p-2 transition hover:border-[#D4AF37] hover:bg-amber-50/40"
                    >
                      <DesignThumb
                        design={{ version: 1, surface: d.surface, elements: d.elements }}
                        className="h-16 w-16"
                        rounded={d.surface === 'virola'}
                      />
                      <span className="text-center text-[11px] leading-tight font-medium text-stone-700">
                        {savedDesignLabel(savedDesigns, d).replace(' · ', ' ')}
                      </span>
                      {other && (
                        <span className="text-[10px] text-amber-700">Ya en mate {other}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 bg-gray-50/50 px-4 py-2.5 text-center text-xs font-semibold text-gray-700 transition hover:border-[#D4AF37] hover:bg-amber-50/20">
            <Upload className="h-4 w-4 text-gray-500" />
            Ya tengo mi diseño: subir foto o imagen
            <input
              type="file"
              accept="image/*,.svg,image/svg+xml,.heic,.heif"
              className="hidden"
              onChange={onUpload}
            />
          </label>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-4 rounded-lg border border-green-200 bg-green-50/40 p-3">
          {design.kind === 'saved' && saved ? (
            <DesignThumb
              design={{ version: 1, surface: saved.surface, elements: saved.elements }}
              className="h-24 w-24"
              rounded={saved.surface === 'virola'}
            />
          ) : design.kind === 'file' ? (
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-stone-200 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={design.previewImg}
                alt="Tu diseño"
                className="h-full w-full object-contain p-1"
              />
            </div>
          ) : null}
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-sm font-bold text-gray-800">
              <CheckCircle className="h-4 w-4 shrink-0 text-green-600" />
              <span className="break-words">
                {design.kind === 'file'
                  ? design.fileName
                  : saved
                    ? savedDesignLabel(savedDesigns, saved)
                    : 'Diseño del personalizador'}
              </span>
            </p>
            <p className="text-xs text-green-700">Diseño listo para el grabado</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {design.kind === 'saved' && (
                <Link
                  href={`/customize?editar=${encodeURIComponent(design.savedId)}`}
                  className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
                >
                  <Pencil className="h-3.5 w-3.5" /> Editar
                </Link>
              )}
              <button
                type="button"
                onClick={onClear}
                className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-100"
              >
                Cambiar diseño
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
