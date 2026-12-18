'use client';

import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Sparkles } from 'lucide-react';
import { revalidateStorefront } from '@/lib/actions/revalidate.actions';
import { TokenGetter, requireFreshToken } from '@/lib/apiClient';
import { formatEngravingCost, parseEngravingCostInput } from '@/lib/engravingCost';

interface EngravingCostResponse {
  cost: number | null;
  customizableProducts: number;
  updatedProducts: number;
}

const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080';

/** /admin → Ajustes: precio del grabado para todos los mates personalizables. */
export default function EngravingCostSettings({ getToken }: { getToken: TokenGetter }) {
  const [current, setCurrent] = useState<EngravingCostResponse | null>(null);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const loadedRef = useRef(false);

  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    const load = async () => {
      try {
        const token = await requireFreshToken(getToken);
        const res = await fetch(`${baseUrl}/products/engraving-cost`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(`Error ${res.status}`);
        const data = (await res.json()) as EngravingCostResponse;
        setCurrent(data);
        setDraft(data.cost != null ? formatEngravingCost(data.cost) : '');
      } catch (err) {
        console.error('Error cargando el precio del grabado:', err);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [getToken]);

  const parsed = parseEngravingCostInput(draft);
  const unchanged = parsed !== null && current?.cost === parsed;

  const handleSave = async () => {
    if (parsed === null) {
      toast.error('Escribí un precio válido, por ejemplo 28.000');
      return;
    }
    setSaving(true);
    try {
      const token = await requireFreshToken(getToken);
      const res = await fetch(`${baseUrl}/products/engraving-cost`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ cost: parsed }),
      });
      if (!res.ok) throw new Error(`Error ${res.status}`);
      const data = (await res.json()) as EngravingCostResponse;
      setCurrent(data);
      setDraft(data.cost != null ? formatEngravingCost(data.cost) : '');
      revalidateStorefront(['/', '/shop']).catch((e: unknown) =>
        console.error('Error revalidating:', e)
      );
      toast.success(
        `Precio del grabado actualizado en ${data.customizableProducts} ${
          data.customizableProducts === 1 ? 'producto' : 'productos'
        }`
      );
    } catch (err) {
      console.error('Error guardando el precio del grabado:', err);
      toast.error('No se pudo guardar el precio del grabado');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-xl border border-gray-100 bg-white">
      <div className="border-b border-gray-100 bg-gray-50/50 px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[#254642]" />
          <h2 className="text-lg font-bold text-gray-900">Precio del grabado</h2>
        </div>
      </div>
      <div className="space-y-3 p-4 sm:p-6">
        <p className="text-sm text-gray-500">
          Lo que se suma al precio del mate cuando el cliente pide personalizarlo. Se aplica a todos
          los productos personalizables
          {current ? ` (${current.customizableProducts})` : ''}. Los pedidos que ya se hicieron no
          cambian.
        </p>
        {loading ? (
          <div className="h-10 w-48 animate-pulse rounded-lg bg-gray-100" />
        ) : (
          <form
            className="flex flex-wrap items-center gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSave();
            }}
          >
            <label className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 focus-within:ring-2 focus-within:ring-[#254642]/30">
              <span className="text-gray-500">$</span>
              <input
                type="text"
                inputMode="decimal"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="28.000"
                aria-label="Precio del grabado"
                className="w-32 bg-transparent text-base text-gray-900 outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={saving || parsed === null || unchanged}
              className="rounded-lg bg-[#254642] px-4 py-2 text-sm font-medium text-white hover:bg-[#1d3530] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? 'Guardando...' : 'Guardar precio'}
            </button>
            {draft.trim() !== '' && parsed === null && (
              <span className="text-xs text-red-600">Escribí solo el número, ej: 28.000</span>
            )}
          </form>
        )}
        {!loading && current?.customizableProducts === 0 && (
          <p className="text-xs text-amber-700">
            Todavía no hay productos personalizables. Marcá uno como personalizable en Productos.
          </p>
        )}
      </div>
    </section>
  );
}
