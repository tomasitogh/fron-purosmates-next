'use client';

import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Loader2, MapPin, Package, Bike } from 'lucide-react';
import {
  PROVINCES,
  normalizePostalCode,
  type ShippingAgency,
  type ShippingForm,
  type ShippingOption,
  type ShippingQuote,
} from '@/lib/shipping';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1';

interface CartUnit {
  variantId: number;
  qty: number;
}

interface ShippingSelectorProps {
  items: CartUnit[];
  form: ShippingForm;
  onFormChange: (form: ShippingForm) => void;
  selected: ShippingOption | null;
  onSelect: (option: ShippingOption | null) => void;
  agency: ShippingAgency | null;
  onAgencyChange: (agency: ShippingAgency | null) => void;
}

const inputClass = 'w-full rounded-lg border px-3 py-2 focus:border-[#D4AF37] focus:ring-[#D4AF37]';

function errorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const data: unknown = err.response?.data;
    if (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string') {
      return data.error;
    }
  }
  return fallback;
}

/**
 * Cotiza el envío con el CP y la provincia, deja elegir la opción y, según cuál,
 * pide la dirección o la sucursal de retiro. Re-cotiza solo si cambia el CP, la
 * provincia o la cantidad de productos.
 */
export default function ShippingSelector({
  items,
  form,
  onFormChange,
  selected,
  onSelect,
  agency,
  onAgencyChange,
}: ShippingSelectorProps) {
  // Resultados guardados con la clave que los pidió: si el CP, la provincia o el
  // carrito cambian, el resultado viejo deja de valer sin tener que borrarlo.
  const [quoteResult, setQuoteResult] = useState<{
    key: string;
    quote: ShippingQuote | null;
    error: string | null;
  } | null>(null);
  const [agencyResult, setAgencyResult] = useState<{
    provinceCode: string;
    agencies: ShippingAgency[];
  } | null>(null);

  const postalCode = normalizePostalCode(form.postalCode);
  const units = useMemo(() => items.reduce((sum, i) => sum + i.qty, 0), [items]);
  const quoteKey =
    postalCode && form.provinceCode ? `${form.provinceCode}-${postalCode}-${units}` : null;

  const current = quoteKey && quoteResult?.key === quoteKey ? quoteResult : null;
  const quoting = quoteKey !== null && current === null;
  const quote = current?.quote ?? null;
  const quoteError = current?.error ?? null;

  const needsAgencies = selected?.method === 'CORREO_BRANCH';
  const agencies = agencyResult?.provinceCode === form.provinceCode ? agencyResult.agencies : null;
  const loadingAgencies = needsAgencies && agencies === null;

  const changeForm = (next: ShippingForm) => {
    if (next.postalCode !== form.postalCode || next.provinceCode !== form.provinceCode) {
      onSelect(null);
      onAgencyChange(null);
    }
    onFormChange(next);
  };

  const selectOption = (option: ShippingOption) => {
    if (option.method !== selected?.method) onAgencyChange(null);
    onSelect(option);
  };

  // Cotización automática (con una pequeña espera mientras se escribe el CP).
  useEffect(() => {
    if (!quoteKey) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      // Si cambió el carrito, la opción elegida antes ya no vale.
      onSelect(null);
      axios
        .post<ShippingQuote>(`${API_URL}/shipping/quote`, {
          postalCode,
          provinceCode: form.provinceCode,
          items: items.map((i) => ({ variantId: i.variantId, quantity: i.qty })),
        })
        .then(({ data }) => {
          if (cancelled) return;
          const empty =
            data.options.length === 0
              ? data.warning ||
                'No hay envíos disponibles para ese código postal. Elegí coordinar con nosotros.'
              : null;
          setQuoteResult({ key: quoteKey, quote: data, error: empty });
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setQuoteResult({
            key: quoteKey,
            quote: null,
            error: errorMessage(err, 'No pudimos calcular el envío.'),
          });
        });
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // Solo re-cotizar cuando cambia la clave (CP, provincia o unidades).
    // eslint-disable-next-line react-hooks/exhaustive-deps -- items/onSelect cambian de identidad en cada render
  }, [quoteKey]);

  // Sucursales de la provincia, solo si eligió retiro en sucursal.
  useEffect(() => {
    if (!needsAgencies || !form.provinceCode || agencies !== null) return;
    const provinceCode = form.provinceCode;
    let cancelled = false;
    axios
      .get<ShippingAgency[]>(`${API_URL}/shipping/agencies`, { params: { provinceCode } })
      .then(({ data }) => {
        if (!cancelled) setAgencyResult({ provinceCode, agencies: data });
      })
      .catch(() => {
        if (!cancelled) setAgencyResult({ provinceCode, agencies: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [needsAgencies, form.provinceCode, agencies]);

  // Sucursales más cercanas primero: las del mismo CP, después el resto.
  const sortedAgencies = useMemo(() => {
    if (!agencies) return [];
    if (!postalCode) return agencies;
    return [...agencies].sort((a, b) => {
      const da = Math.abs(Number(normalizePostalCode(a.postalCode) ?? 0) - Number(postalCode));
      const db = Math.abs(Number(normalizePostalCode(b.postalCode) ?? 0) - Number(postalCode));
      return da - db;
    });
  }, [agencies, postalCode]);

  const showAddress = selected && selected.method !== 'CORREO_BRANCH';

  return (
    <div className="space-y-4 sm:col-span-2">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Provincia</label>
          <select
            value={form.provinceCode}
            onChange={(e) => changeForm({ ...form, provinceCode: e.target.value })}
            className={`${inputClass} bg-white`}
          >
            <option value="">Elegí tu provincia</option>
            {PROVINCES.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Código postal</label>
          <input
            type="text"
            inputMode="numeric"
            value={form.postalCode}
            onChange={(e) => changeForm({ ...form, postalCode: e.target.value })}
            className={inputClass}
            placeholder="Ej: 1425"
            maxLength={8}
          />
        </div>
      </div>

      {quoting && (
        <p className="flex items-center gap-2 text-sm text-gray-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Calculando envío...
        </p>
      )}
      {quoteError && !quoting && <p className="text-sm text-red-600">{quoteError}</p>}
      {quote?.warning && quote.options.length > 0 && (
        <p className="text-sm text-amber-700">{quote.warning}</p>
      )}

      {quote && quote.options.length > 0 && (
        <div className="space-y-2">
          {quote.options.map((option) => {
            const Icon =
              option.method === 'LOCAL_COURIER'
                ? Bike
                : option.method === 'CORREO_BRANCH'
                  ? MapPin
                  : Package;
            return (
              <label
                key={option.method}
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition hover:bg-gray-50 ${
                  selected?.method === option.method ? 'border-[#D4AF37] bg-amber-50/30' : ''
                }`}
              >
                <input
                  type="radio"
                  name="shippingOption"
                  checked={selected?.method === option.method}
                  onChange={() => selectOption(option)}
                  className="mt-1 h-4 w-4 text-[#D4AF37] focus:ring-[#D4AF37]"
                />
                <Icon className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#254642]" />
                <div className="flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium text-gray-800">{option.label}</span>
                    <span className="font-semibold whitespace-nowrap text-gray-800">
                      {option.price === null
                        ? 'A coordinar'
                        : `$${option.price.toLocaleString('es-AR')}`}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-gray-500">{option.description}</p>
                </div>
              </label>
            );
          })}
        </div>
      )}

      {needsAgencies && (
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Sucursal de retiro</label>
          {loadingAgencies ? (
            <p className="flex items-center gap-2 text-sm text-gray-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Buscando sucursales...
            </p>
          ) : sortedAgencies.length === 0 ? (
            <p className="text-sm text-red-600">
              No pudimos traer las sucursales. Probá de nuevo o elegí envío a domicilio.
            </p>
          ) : (
            <select
              value={agency?.code ?? ''}
              onChange={(e) =>
                onAgencyChange(sortedAgencies.find((a) => a.code === e.target.value) ?? null)
              }
              className={`${inputClass} bg-white`}
            >
              <option value="">Elegí una sucursal</option>
              {sortedAgencies.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.name} — {a.address}, {a.city}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {showAddress && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
          <div className="sm:col-span-6">
            <label className="mb-1 block text-sm font-medium text-gray-700">Localidad</label>
            <input
              type="text"
              value={form.city}
              onChange={(e) => changeForm({ ...form, city: e.target.value })}
              className={inputClass}
              placeholder="Ej: Palermo"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="mb-1 block text-sm font-medium text-gray-700">Calle</label>
            <input
              type="text"
              value={form.streetName}
              onChange={(e) => changeForm({ ...form, streetName: e.target.value })}
              className={inputClass}
              placeholder="Ej: San Martín"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium text-gray-700">Número</label>
            <input
              type="text"
              value={form.streetNumber}
              onChange={(e) => changeForm({ ...form, streetNumber: e.target.value })}
              className={inputClass}
              placeholder="Ej: 123"
            />
          </div>
          <div className="sm:col-span-6">
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Piso y departamento (si corresponde)
            </label>
            <input
              type="text"
              value={form.floorApartment}
              onChange={(e) => changeForm({ ...form, floorApartment: e.target.value })}
              className={inputClass}
              placeholder="Ej: 3 B"
            />
          </div>
        </div>
      )}
    </div>
  );
}
