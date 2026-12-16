'use client';

import Image from 'next/image';
import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { Package, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { updateOrderItems, type Order } from '@/redux/adminSlice';
import type { Product, ProductVariant } from '@/redux/productSlice';
import type { AppDispatch } from '@/redux/store';
import type { TokenGetter } from '@/lib/apiClient';
import {
  addFreeItem,
  addOneUnit,
  isFreeItem,
  itemsTotal,
  itemUnitPrice,
  setQuantity,
  unitsToOrder,
} from '@/lib/manualOrderItems';
import {
  displayTotal,
  orderItemToRow,
  toEditItemPayload,
  totalToSend,
  type EditItemRow,
} from '@/lib/editOrderItems';
import ProductSearchSelect from './ProductSearchSelect';

interface EditOrderItemsModalProps {
  order: Order;
  customerName: string;
  products: Product[];
  getToken: TokenGetter;
  onClose: () => void;
}

const money = (n: number) => `$${n.toLocaleString('es-AR')}`;

/**
 * Lápiz de Admin → Pedidos: cambiar lo que tiene el pedido (sumar la bombilla que
 * pidió después, quitar algo, cambiar cantidades) y, si hace falta, el precio final.
 * El estado y el pago se cambian desde los botones de color de la tarjeta.
 */
export default function EditOrderItemsModal({
  order,
  customerName,
  products,
  getToken,
  onClose,
}: EditOrderItemsModalProps) {
  const dispatch = useDispatch<AppDispatch>();
  const [rows, setRows] = useState<EditItemRow[]>(() => (order.items ?? []).map(orderItemToRow));
  // Precio puesto a mano. null = se usa la suma de los productos.
  const [manualTotal, setManualTotal] = useState<string | null>(() => {
    const sum = itemsTotal((order.items ?? []).map(orderItemToRow));
    return Math.abs((order.total ?? 0) - sum) > 0.009 ? String(order.total ?? 0) : null;
  });
  const [freeItem, setFreeItem] = useState({ name: '', price: '' });
  const [saving, setSaving] = useState(false);

  const sum = itemsTotal(rows);
  const total = displayTotal(rows, manualTotal);

  const handlePick = (product: Product, variant: ProductVariant) => {
    setRows(
      addOneUnit(rows, {
        productId: product.id,
        productName: product.name,
        variantId: variant.id,
        variantName: variant.name,
        variantSku: variant.sku,
        variantStock: variant.stock,
        unitPrice: product.price,
        customizationCost: product.customizationCost || 0,
        isCustomizable: !!product.isCustomizable,
        imageUrl: variant.imageUrl || product.images?.[0]?.url,
      })
    );
  };

  const handleAddFree = () => {
    const result = addFreeItem(rows, {
      name: freeItem.name,
      unitPrice: freeItem.price.trim() === '' ? Number.NaN : Number(freeItem.price),
    });
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setRows(result.items);
    setFreeItem({ name: '', price: '' });
  };

  const handleSave = async () => {
    if (rows.length === 0) {
      toast.error('El pedido necesita al menos un producto');
      return;
    }
    if (manualTotal !== null && manualTotal.trim() !== '' && totalToSend(manualTotal) === null) {
      toast.error('Poné un total válido');
      return;
    }
    setSaving(true);
    try {
      await dispatch(
        updateOrderItems({
          orderId: order.id,
          items: rows.map(toEditItemPayload),
          total: totalToSend(manualTotal),
          getToken,
        })
      ).unwrap();
      onClose();
    } catch {
      // El toast con el motivo lo muestra AdminOrders a partir del error del slice.
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-order-items-title"
    >
      <div className="relative flex max-h-[90vh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="edit-order-items-title" className="text-lg font-bold text-gray-900">
              Editar Pedido #{order.id}
            </h3>
            <p className="text-sm text-gray-500">{customerName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-lg bg-gray-100 p-2 text-gray-700 transition hover:bg-gray-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-semibold text-gray-800">Productos del pedido</p>
          {rows.length === 0 && (
            <div className="rounded-lg border border-dashed border-gray-300 p-4 text-center text-xs text-gray-500">
              El pedido quedó vacío. Agregá al menos un producto.
            </div>
          )}
          {rows.map((row, idx) => {
            const free = isFreeItem(row) && row.orderItemId === undefined;
            const toOrder = unitsToOrder(rows, idx);
            return (
              <div
                key={row.orderItemId ?? `new-${idx}`}
                className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-gray-200 p-2.5 text-sm"
              >
                {row.imageUrl ? (
                  <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-gray-100">
                    <Image src={row.imageUrl} alt={row.productName} fill className="object-cover" />
                  </div>
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-gray-100 text-gray-400">
                    <Package className="h-5 w-5" aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0 flex-1 basis-40">
                  <p className="font-semibold break-words text-gray-900">
                    {row.variantName ? `${row.productName} — ${row.variantName}` : row.productName}
                  </p>
                  <p className="text-xs text-gray-500">
                    {money(itemUnitPrice(row))} c/u
                    {row.hasCustomization ? ' · con grabado' : ''}
                    {free ? ' · precio a mano' : ''}
                    {row.orderItemId === undefined ? ' · nuevo' : ''}
                  </p>
                  {toOrder > 0 && (
                    <p className="mt-0.5 w-fit rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                      {toOrder === row.quantity ? 'Sin stock: a pedido' : `${toOrder} a pedido`}
                    </p>
                  )}
                </div>
                <div className="ml-auto flex items-center rounded-lg border border-gray-300">
                  <button
                    type="button"
                    onClick={() => setRows(setQuantity(rows, idx, row.quantity - 1))}
                    disabled={row.quantity <= 1}
                    className="h-9 w-9 text-base leading-none text-gray-700 disabled:opacity-30"
                    aria-label="Uno menos"
                  >
                    −
                  </button>
                  <span className="min-w-6 text-center text-sm font-semibold">{row.quantity}</span>
                  <button
                    type="button"
                    onClick={() => setRows(setQuantity(rows, idx, row.quantity + 1))}
                    className="h-9 w-9 text-base leading-none text-gray-700"
                    aria-label="Uno más"
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setRows(rows.filter((_, i) => i !== idx))}
                  className="rounded-lg p-2 text-red-600 transition hover:bg-red-50"
                  aria-label={`Quitar ${row.productName}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>

        <div className="space-y-3 rounded-xl border border-dashed border-[#254642]/50 p-3">
          <p className="text-sm font-semibold text-[#254642]">+ Agregar producto</p>
          <ProductSearchSelect products={products} onPick={handlePick} />
          <div className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1fr_7rem_auto]">
            <input
              type="text"
              placeholder="Algo que no está en la web"
              aria-label="Nombre del ítem libre"
              value={freeItem.name}
              maxLength={200}
              onChange={(e) => setFreeItem({ ...freeItem, name: e.target.value })}
              className="col-span-2 min-w-0 rounded-lg border border-gray-300 px-3 py-2 text-base focus:border-[#254642] focus:outline-none sm:col-span-1 sm:text-sm"
            />
            <input
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="Precio $"
              aria-label="Precio del ítem libre"
              value={freeItem.price}
              onChange={(e) => setFreeItem({ ...freeItem, price: e.target.value })}
              className="min-w-0 rounded-lg border border-gray-300 px-3 py-2 text-base focus:border-[#254642] focus:outline-none sm:text-sm"
            />
            <button
              type="button"
              onClick={handleAddFree}
              className="rounded-lg bg-[#254642] px-3 py-2 text-sm font-semibold text-white hover:bg-[#1b3431]"
            >
              Agregar
            </button>
          </div>
        </div>

        <div className="space-y-2 rounded-xl bg-gray-50 p-3 text-sm">
          <div className="flex justify-between text-gray-600">
            <span>Suma de productos</span>
            <span className="font-semibold text-gray-900">{money(sum)}</span>
          </div>
          <label className="flex items-center justify-between gap-3 font-semibold text-gray-900">
            Total a cobrar
            <input
              type="text"
              inputMode="decimal"
              aria-label="Total a cobrar"
              value={manualTotal ?? String(sum)}
              onChange={(e) => setManualTotal(e.target.value)}
              onBlur={() => {
                // Vacío o igual a la suma = no hay precio a mano: vuelve a sumar solo.
                if (
                  manualTotal !== null &&
                  (manualTotal.trim() === '' || totalToSend(manualTotal) === sum)
                ) {
                  setManualTotal(null);
                }
              }}
              className="w-36 rounded-lg border border-gray-300 px-3 py-2 text-right text-base font-bold focus:border-[#254642] focus:outline-none"
            />
          </label>
          {manualTotal !== null && (
            <div className="flex items-center justify-between gap-2 text-xs text-amber-800">
              <span>Precio puesto a mano: no se suma solo</span>
              <button
                type="button"
                onClick={() => setManualTotal(null)}
                className="font-semibold text-[#254642] underline"
              >
                Volver a {money(sum)}
              </button>
            </div>
          )}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="flex-[1.4] rounded-lg bg-[#254642] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1b3431] disabled:opacity-60"
          >
            {saving ? 'Guardando…' : `Guardar · ${money(total)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
