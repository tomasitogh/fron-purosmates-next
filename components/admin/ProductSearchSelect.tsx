'use client';

import { useId, useMemo, useState } from 'react';
import type { Product } from '@/redux/productSlice';
import { searchProductsGrouped } from '@/lib/adminProductSearch';

interface ProductSearchSelectProps {
  products: Product[];
  selectedId: number | '';
  onSelect: (productId: number | '') => void;
}

const activeStock = (p: Product) =>
  (p.variants ?? []).filter((v) => v.active).reduce((sum, v) => sum + (v.stock || 0), 0);

/**
 * Campo para elegir un producto escribiendo: filtra mientras se escribe y muestra
 * los resultados agrupados en Mates, Bombillas, Accesorios y Otros.
 * Se maneja con mouse/toque o con teclado (flechas, Enter, Escape).
 */
export default function ProductSearchSelect({
  products,
  selectedId,
  onSelect,
}: ProductSearchSelectProps) {
  const listId = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);

  const selected = products.find((p) => p.id === selectedId);
  const groups = useMemo(() => searchProductsGrouped(products, query), [products, query]);
  const flat = useMemo(() => groups.flatMap((g) => g.products), [groups]);

  const choose = (product: Product) => {
    onSelect(product.id);
    setQuery('');
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setHighlight((h) => Math.min(h + 1, flat.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter') {
      // Enter elige el producto resaltado; nunca envía el formulario del pedido.
      e.preventDefault();
      const product = flat[highlight];
      if (open && product) choose(product);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  let index = -1;
  return (
    <div className="relative">
      <input
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder="Escribí para buscar…"
        value={open ? query : (selected?.name ?? '')}
        onFocus={() => {
          setQuery('');
          setHighlight(0);
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          setQuery(e.target.value);
          setHighlight(0);
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-[#254642] focus:outline-none"
      />

      {open && (
        <div
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg sm:min-w-[22rem]"
        >
          {flat.length === 0 ? (
            <p className="px-3 py-2 text-sm text-gray-500">No hay productos con «{query}».</p>
          ) : (
            groups.map((g) => (
              <div key={g.group}>
                <p className="sticky top-0 bg-gray-100 px-3 py-1 text-[11px] font-bold tracking-wide text-gray-600 uppercase">
                  {g.group}
                </p>
                {g.products.map((p) => {
                  index += 1;
                  const i = index;
                  const stock = activeStock(p);
                  return (
                    <div
                      key={p.id}
                      role="option"
                      aria-selected={i === highlight}
                      // onMouseDown (no onClick) para elegir antes de que el blur cierre la lista.
                      onMouseDown={(e) => {
                        e.preventDefault();
                        choose(p);
                      }}
                      onMouseEnter={() => setHighlight(i)}
                      className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm ${
                        i === highlight ? 'bg-[#254642]/10' : ''
                      } ${p.id === selectedId ? 'font-semibold' : ''}`}
                    >
                      <span className={stock > 0 ? 'text-gray-900' : 'text-gray-400'}>
                        {p.name}
                        {!p.active && <span className="ml-1 text-[10px]">(pausado)</span>}
                      </span>
                      <span className="shrink-0 text-xs text-gray-500">
                        {stock > 0 ? `$${p.price.toLocaleString('es-AR')}` : 'Sin stock'}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
