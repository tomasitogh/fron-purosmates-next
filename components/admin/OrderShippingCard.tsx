'use client';

import { useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { CheckCircle, ExternalLink, Loader2, Printer, Truck } from 'lucide-react';
import { TokenGetter, withAuthRetry } from '@/lib/apiClient';
import { SHIPPING_METHOD_LABELS, provinceName, type ShippingMethod } from '@/lib/shipping';

const SHIPPING_ADMIN_URL = process.env.NEXT_PUBLIC_API_BASE_URL
  ? `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/v1/admin/shipping/orders`
  : 'http://localhost:8080/api/v1/admin/shipping/orders';

/** Panel de MiCorreo: ahí se pagan e imprimen las etiquetas de los envíos importados. */
const MICORREO_URL = 'https://www.correoargentino.com.ar/MiCorreo/public/';

export interface OrderShippingInfo {
  id: number;
  shippingMethod?: ShippingMethod | null;
  shippingCost?: number | null;
  postalCode?: string | null;
  provinceCode?: string | null;
  city?: string | null;
  agencyName?: string | null;
  carrierStatus?: string | null;
  carrierImportedAt?: string | null;
  carrierError?: string | null;
}

interface Props {
  order: OrderShippingInfo;
  getToken: TokenGetter;
  onUpdated: (order: OrderShippingInfo) => void;
}

/**
 * Envío del pedido en el detalle del admin. Para Correo Argentino: un botón carga el
 * envío en MiCorreo y otro abre MiCorreo para pagar e imprimir la etiqueta.
 */
export default function OrderShippingCard({ order, getToken, onUpdated }: Props) {
  const [sending, setSending] = useState(false);
  if (!order.shippingMethod) return null;

  const isCorreo = order.shippingMethod !== 'LOCAL_COURIER';
  const imported = order.carrierStatus === 'IMPORTED';

  const handleImport = async () => {
    setSending(true);
    const toastId = toast.loading('Cargando el envío en MiCorreo...');
    try {
      const { data } = await withAuthRetry(getToken, (token) =>
        axios.post<OrderShippingInfo>(`${SHIPPING_ADMIN_URL}/${order.id}/correo`, null, {
          headers: { Authorization: `Bearer ${token}` },
        })
      );
      onUpdated(data);
      toast.success('Listo. Abrí MiCorreo para pagar e imprimir la etiqueta.', { id: toastId });
    } catch (err: unknown) {
      const data: unknown = axios.isAxiosError(err) ? err.response?.data : undefined;
      const message =
        data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
          ? data.error
          : 'No se pudo cargar el envío en MiCorreo.';
      toast.error(message, { id: toastId });
      onUpdated({ ...order, carrierStatus: 'ERROR', carrierError: message });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 sm:col-span-2">
      <div className="mb-2 flex items-center gap-2">
        <Truck className="h-4 w-4 text-[#254642]" />
        <p className="text-sm font-semibold text-gray-900">
          {SHIPPING_METHOD_LABELS[order.shippingMethod]}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        <dt className="text-gray-500">Costo cobrado</dt>
        <dd className="font-medium text-gray-900">
          {order.shippingCost != null
            ? `$${order.shippingCost.toLocaleString('es-AR')}`
            : 'A coordinar'}
        </dd>
        <dt className="text-gray-500">CP / Provincia</dt>
        <dd className="font-medium text-gray-900">
          {order.postalCode || '-'} · {provinceName(order.provinceCode)}
        </dd>
        {order.agencyName && (
          <>
            <dt className="text-gray-500">Sucursal</dt>
            <dd className="font-medium text-gray-900">{order.agencyName}</dd>
          </>
        )}
      </dl>

      {isCorreo && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {imported ? (
            <span className="inline-flex items-center gap-1 text-sm font-medium text-green-700">
              <CheckCircle className="h-4 w-4" /> Cargado en MiCorreo
            </span>
          ) : (
            <button
              type="button"
              disabled={sending}
              onClick={() => void handleImport()}
              className="inline-flex items-center gap-2 rounded-md bg-[#254642] px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-[#1b3532] disabled:opacity-60"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Truck className="h-4 w-4" />
              )}
              1. Cargar envío en MiCorreo
            </button>
          )}
          <a
            href={MICORREO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-semibold transition ${
              imported
                ? 'border-[#D4AF37] bg-[#D4AF37] text-[#254642] hover:bg-[#DAA520]'
                : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-100'
            }`}
          >
            <Printer className="h-4 w-4" /> 2. Imprimir etiqueta
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}
      {isCorreo && order.carrierStatus === 'ERROR' && order.carrierError && (
        <p className="mt-2 text-xs text-red-600">Error de MiCorreo: {order.carrierError}</p>
      )}
      {!isCorreo && (
        <p className="mt-2 text-xs text-gray-600">
          Pedí un Uber Moto/Auto (o Flash) a la dirección y avisale al cliente por WhatsApp. El
          viaje lo paga aparte.
        </p>
      )}
    </div>
  );
}
