/**
 * Estado del paso a paso de la compra mientras la pestaña sigue abierta
 * (se pierde al recargar, a propósito).
 *
 * - `opened`: el cliente ya tocó "Confirmar carrito"; si vuelve al carrito,
 *   el formulario de compra sigue abierto.
 * - `jumpToDesigns`: viene del personalizador; el carrito lo lleva directo a
 *   "Diseño del grabado" sin tener que confirmar de nuevo.
 */
const flow = { opened: false, jumpToDesigns: false };

export function isCheckoutOpened(): boolean {
  return flow.opened;
}

export function setCheckoutOpened(opened: boolean): void {
  flow.opened = opened;
  if (!opened) flow.jumpToDesigns = false;
}

/** Lo llama el personalizador justo antes de volver al carrito. */
export function returnToCheckoutDesigns(): void {
  flow.opened = true;
  flow.jumpToDesigns = true;
}

/** Devuelve true una sola vez después de returnToCheckoutDesigns(). */
export function takeJumpToDesigns(): boolean {
  const jump = flow.jumpToDesigns;
  flow.jumpToDesigns = false;
  return jump;
}
