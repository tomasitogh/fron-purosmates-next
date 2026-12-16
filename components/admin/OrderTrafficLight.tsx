'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Filter, X } from 'lucide-react';
import {
  filtersLabel,
  NO_FILTERS,
  PAYMENT_OPTIONS,
  SHIPPING_OPTIONS,
  toggleFilter,
  type OrderFilters,
  type OrderLight,
} from '@/lib/orderTrafficLight';

/** Clases de Tailwind por color del semáforo (literales para que Tailwind las vea). */
export const LIGHT_CLASSES: Record<OrderLight, { chip: string; dot: string; bar: string }> = {
  red: { chip: 'bg-red-50 text-red-800', dot: 'bg-red-600', bar: 'border-l-red-600' },
  yellow: { chip: 'bg-amber-50 text-amber-900', dot: 'bg-amber-500', bar: 'border-l-amber-500' },
  orange: {
    chip: 'bg-orange-50 text-orange-900',
    dot: 'bg-orange-500',
    bar: 'border-l-orange-500',
  },
  green: { chip: 'bg-green-50 text-green-900', dot: 'bg-green-600', bar: 'border-l-green-600' },
  gray: { chip: 'bg-gray-100 text-gray-700', dot: 'bg-gray-400', bar: 'border-l-gray-400' },
};

export function LightDot({ light }: { light: OrderLight }) {
  return (
    <span
      className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${LIGHT_CLASSES[light].dot}`}
      aria-hidden="true"
    />
  );
}

/** Botón de color de la tarjeta: muestra Pago o Entrega y al tocarlo deja cambiarlo. */
export function StatusChip({
  title,
  label,
  light,
  onClick,
  compact = false,
}: {
  title: string;
  label: string;
  light: OrderLight;
  onClick: () => void;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`Cambiar ${title.toLowerCase()}: ${label}`}
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition hover:brightness-95 ${LIGHT_CLASSES[light].chip}`}
      >
        <LightDot light={light} />
        {label}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Cambiar ${title.toLowerCase()}: ${label}`}
      className={`flex min-h-[52px] flex-col items-start justify-center gap-0.5 rounded-xl px-3 py-2 text-left transition active:brightness-95 ${LIGHT_CLASSES[light].chip}`}
    >
      <span className="text-[11px] font-medium opacity-80">{title}</span>
      <span className="flex items-center gap-1.5 text-[13px] font-bold">
        <LightDot light={light} />
        {label}
      </span>
    </button>
  );
}

/** Fondo oscuro + ventana en el medio. Se cierra tocando afuera o con Escape. */
export function CenteredModal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="relative flex max-h-[90vh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-gray-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-lg bg-gray-100 p-2 text-gray-700 transition hover:bg-gray-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Ventana para elegir el pago o la entrega de un pedido con un toque. */
export function QuickStatusModal({
  orderId,
  field,
  current,
  saving,
  onPick,
  onClose,
}: {
  orderId: number;
  field: 'paymentStatus' | 'status';
  current: string;
  saving: boolean;
  onPick: (value: string) => void;
  onClose: () => void;
}) {
  const options = field === 'paymentStatus' ? PAYMENT_OPTIONS : SHIPPING_OPTIONS;
  // Cancelar devuelve el stock: se pide confirmación dentro de la misma ventana.
  const [confirmCancel, setConfirmCancel] = useState(false);
  const pick = (key: string) => {
    if (field === 'status' && key === 'CANCELLED' && current !== 'CANCELLED') {
      setConfirmCancel(true);
      return;
    }
    onPick(key);
  };
  return (
    <CenteredModal
      title={`${field === 'paymentStatus' ? 'Pago' : 'Entrega'} del pedido #${orderId}`}
      onClose={onClose}
    >
      <div className="flex flex-col gap-2">
        {options.map((option) => {
          const selected = option.key === current;
          return (
            <button
              key={option.key}
              type="button"
              disabled={saving}
              onClick={() => pick(option.key)}
              className={`flex min-h-[52px] items-center gap-3 rounded-xl border-[1.5px] px-4 text-left text-base font-semibold text-gray-900 transition disabled:opacity-60 ${
                selected
                  ? 'border-[#254642] bg-[#eef4f2]'
                  : 'border-gray-200 bg-white hover:bg-gray-50'
              }`}
            >
              <LightDot light={option.light} />
              <span className="flex-1">{option.label}</span>
              {selected && <Check className="h-5 w-5 text-[#254642]" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
      {confirmCancel && (
        <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">
          <p className="font-semibold">¿Cancelar el pedido #{orderId}?</p>
          <p>Se devuelve al stock lo que se había descontado.</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setConfirmCancel(false)}
              className="min-h-11 flex-1 rounded-lg border border-gray-300 bg-white font-semibold text-gray-800"
            >
              No
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => onPick('CANCELLED')}
              className="min-h-11 flex-1 rounded-lg bg-red-600 font-semibold text-white disabled:opacity-60"
            >
              Sí, cancelar
            </button>
          </div>
        </div>
      )}
      {field === 'paymentStatus' && (
        <p className="text-xs text-gray-500">
          Al marcarlo como pagado se le manda al cliente el mail con la factura.
        </p>
      )}
    </CenteredModal>
  );
}

/** Botón "Filtro" con un panel de dos grupos que se combinan (Pago + Entrega). */
export function OrdersFilterMenu({
  filters,
  open,
  count,
  countFor,
  onToggleOpen,
  onChange,
}: {
  filters: OrderFilters;
  open: boolean;
  count: number;
  countFor: (filters: OrderFilters) => number;
  onToggleOpen: (open: boolean) => void;
  onChange: (filters: OrderFilters) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onToggleOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open, onToggleOpen]);

  const groups = [
    { title: 'Pago', key: 'payment' as const, options: PAYMENT_OPTIONS },
    { title: 'Entrega', key: 'shipping' as const, options: SHIPPING_OPTIONS },
  ];

  return (
    <div ref={ref} className="relative w-full sm:w-auto">
      <button
        type="button"
        onClick={() => onToggleOpen(!open)}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-800 transition hover:border-[#254642]/40 sm:min-w-72"
      >
        <Filter className="h-4 w-4 shrink-0 text-[#254642]" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-left">
          Filtro: <b>{filtersLabel(filters)}</b> <span className="text-gray-500">({count})</span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute top-full right-0 left-0 z-40 mt-2 space-y-3 rounded-xl border border-gray-100 bg-white p-3 shadow-xl sm:w-96">
          {groups.map((group) => (
            <div key={group.key} className="space-y-2">
              <p className="text-sm font-bold text-gray-900">
                {group.title}{' '}
                {filters[group.key].length === 0 && (
                  <span className="font-normal text-gray-500">(todos)</span>
                )}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {group.options.map((option) => {
                  const on = filters[group.key].includes(option.key);
                  const next = {
                    ...filters,
                    [group.key]: toggleFilter(filters[group.key], option.key),
                  };
                  return (
                    <button
                      key={option.key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => onChange(next)}
                      className={`flex min-h-10 items-center gap-1.5 rounded-lg border-[1.5px] px-3 text-sm font-semibold transition ${
                        on
                          ? 'border-[#254642] bg-[#254642] text-white'
                          : 'border-gray-200 bg-white text-gray-800 hover:bg-gray-50'
                      }`}
                    >
                      <LightDot light={option.light} />
                      {option.label}
                      <span className={on ? 'text-white/80' : 'text-gray-500'}>
                        {countFor({
                          ...filters,
                          [group.key]: [option.key],
                        })}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="flex gap-2 border-t border-gray-100 pt-3">
            <button
              type="button"
              onClick={() => onChange(NO_FILTERS)}
              className="min-h-11 flex-1 rounded-lg border-[1.5px] border-gray-200 text-sm font-semibold text-[#254642] hover:bg-gray-50"
            >
              Limpiar
            </button>
            <button
              type="button"
              onClick={() => onToggleOpen(false)}
              className="min-h-11 flex-[2] rounded-lg bg-[#254642] text-sm font-semibold text-white hover:bg-[#1b3431]"
            >
              Ver {count} {count === 1 ? 'pedido' : 'pedidos'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
