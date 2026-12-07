'use client';

import { useId, useMemo, useRef, useState } from 'react';
import type { Product, ProductVariant } from '@/redux/productSlice';
import { searchVariantOptions } from '@/lib/adminProductSearch';

interface ProductSearchSelectProps {
  products: Product[];
  /** Se llama al elegir una opción: el pedido suma 1 unidad de esa variante. */
  onPick: (product: Product, variant: ProductVariant) => void;
}

/**
 * Buscador del pedido manual: escribís y se va filtrando (Mates, Bombillas, Yerbas,
 * Accesorios, Otros). Cada opción es un producto con su variante; tocarla (o Enter)
 * la suma directo al pedido y el campo queda listo para buscar el siguiente.
 */
export default function ProductSearchSelect({ products, onPick }: ProductSearchSelectProps) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);

  const groups = useMemo(() => searchVariantOptions(products, query), [products, query]);
  const flat = useMemo(() => groups.flatMap((g) => g.options), [groups]);

  const pick = (index: number) => {
    const option = flat[index];
    if (!option || option.variant.stock <= 0) return;
    onPick(option.product, option.variant);
    setQuery('');
    setHighlight(0);
    setOpen(false);
    inputRef.current?.focus();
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
      // Enter suma el producto resaltado; nunca envía el formulario del pedido.
      e.preventDefault();
      if (open) pick(highlight);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  let index = -1;
  return (
    <div className="relative">
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder="Escribí para buscar (ej: bom)"
        value={query}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          setQuery(e.target.value);
          setHighlight(0);
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm focus:border-[#254642] focus:outline-none"
      />

      {open && (
        <div
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-80 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg"
        >
          {flat.length === 0 ? (
            <p className="px-3 py-2 text-sm text-gray-500">No hay productos con «{query}».</p>
          ) : (
            groups.map((g) => (
              <div key={g.group}>
                <p className="sticky top-0 bg-gray-100 px-3 py-1 text-[11px] font-bold tracking-wide text-gray-600 uppercase">
                  {g.group}
                </p>
                {g.options.map(({ product, variant }) => {
                  index += 1;
                  const i = index;
                  const inStock = variant.stock > 0;
                  const showVariant = product.variants.filter((v) => v.active).length > 1;
                  return (
                    <div
                      key={variant.id}
                      role="option"
                      aria-selected={i === highlight}
                      aria-disabled={!inStock}
                      // onMouseDown (no onClick) para elegir antes de que el blur cierre la lista.
                      onMouseDown={(e) => {
                        e.preventDefault();
                        pick(i);
                      }}
                      onMouseEnter={() => setHighlight(i)}
                      className={`flex items-center justify-between gap-2 px-3 py-2 text-sm ${
                        inStock ? 'cursor-pointer' : 'cursor-not-allowed'
                      } ${i === highlight && inStock ? 'bg-[#254642]/10' : ''}`}
                    >
                      <span className={inStock ? 'text-gray-900' : 'text-gray-400'}>
                        {product.name}
                        {showVariant && <span className="text-gray-500"> · {variant.name}</span>}
                        {!product.active && <span className="ml-1 text-[10px]">(pausado)</span>}
                      </span>
                      <span className="shrink-0 text-right text-xs text-gray-500">
                        {inStock ? (
                          <>
                            ${product.price.toLocaleString('es-AR')}
                            <span className="ml-1.5 text-gray-400">({variant.stock})</span>
                          </>
                        ) : (
                          'Sin stock'
                        )}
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
