/**
 * Diseños que el cliente agregó a su pedido desde el personalizador.
 *
 * Antes había un solo diseño "adjuntado" y cada nuevo pisaba al anterior: con
 * dos mates personalizados quedaba solo el último, repetido. Ahora es una
 * lista: cada "Agregar al pedido" suma un diseño y el carrito reparte uno a
 * cada mate con grabado.
 *
 * Las funciones de reparto son puras (se testean en tests/saved-designs.test.ts);
 * las de localStorage solo corren en el navegador.
 */
import type { CustomizeSurface, DesignElement } from '@/components/customize/types';

export const SAVED_DESIGNS_STORAGE_KEY = 'purosmates_engraving_designs';
/** Evento que avisa a otras partes de la página que la lista cambió. */
export const SAVED_DESIGNS_EVENT = 'purosmates:saved-designs';

export interface SavedDesign {
  id: string;
  surface: CustomizeSurface;
  elements: DesignElement[];
  createdAt: number;
  /** Mate del carrito para el que se diseñó (clave de DesignSlot), si se eligió. */
  forSlot?: string;
}

/** "Virola", "Base de cuero" o "Calabaza del Criollo". */
export function surfaceName(surface: CustomizeSurface): string {
  if (surface === 'leather') return 'Base de cuero';
  if (surface === 'criollo') return 'Calabaza del Criollo';
  return 'Virola';
}

/** Nombre corto para mostrar: "Diseño 2 · Virola". */
export function savedDesignLabel(designs: readonly SavedDesign[], design: SavedDesign): string {
  const index = designs.findIndex((d) => d.id === design.id);
  return `Diseño ${index >= 0 ? index + 1 : '?'} · ${surfaceName(design.surface)}`;
}

/** Nombre del archivo PNG: grabado-virola-2.png */
export function savedDesignFileName(
  designs: readonly SavedDesign[],
  design: SavedDesign,
  extension: 'png' | 'svg'
): string {
  const index = designs.findIndex((d) => d.id === design.id);
  const slug =
    design.surface === 'leather'
      ? 'base-cuero'
      : design.surface === 'criollo'
        ? 'calabaza-criollo'
        : 'virola';
  return `grabado-${slug}-${index >= 0 ? index + 1 : 1}.${extension}`;
}

/**
 * Completa los mates sin diseño con diseños del personalizador que todavía no
 * usa ningún mate. Primero el que se diseñó para ese mate, después en orden.
 * Nunca cambia un mate que ya tiene diseño ni repite un diseño.
 *
 * @param slotKeys mates con grabado, en orden
 * @param assigned diseño actual de cada mate: id de un SavedDesign, o
 *                 cualquier otro valor (ej. 'file') si el cliente subió un archivo
 * @returns solo los mates a los que se les asigna un diseño nuevo
 */
export function autoAssignDesigns(
  slotKeys: readonly string[],
  designs: readonly SavedDesign[],
  assigned: Readonly<Record<string, string | undefined>>
): Record<string, string> {
  const used = new Set(Object.values(assigned).filter(Boolean));
  const result: Record<string, string> = {};
  const empty = slotKeys.filter((key) => !assigned[key]);

  // 1. Diseños hechos para un mate en particular
  for (const key of empty) {
    const match = designs.find((d) => d.forSlot === key && !used.has(d.id));
    if (match) {
      result[key] = match.id;
      used.add(match.id);
    }
  }
  // 2. El resto, en el orden en que se agregaron
  for (const key of empty) {
    if (result[key]) continue;
    const next = designs.find((d) => !used.has(d.id));
    if (!next) break;
    result[key] = next.id;
    used.add(next.id);
  }
  return result;
}

function isSavedDesign(value: unknown): value is SavedDesign {
  if (!value || typeof value !== 'object') return false;
  const d = value as Partial<SavedDesign>;
  return (
    typeof d.id === 'string' &&
    (d.surface === 'virola' || d.surface === 'leather' || d.surface === 'criollo') &&
    Array.isArray(d.elements) &&
    d.elements.length > 0
  );
}

export function loadSavedDesigns(): SavedDesign[] {
  try {
    const raw = localStorage.getItem(SAVED_DESIGNS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isSavedDesign) : [];
  } catch {
    return [];
  }
}

function storeSavedDesigns(designs: SavedDesign[]): void {
  localStorage.setItem(SAVED_DESIGNS_STORAGE_KEY, JSON.stringify(designs));
  window.dispatchEvent(new Event(SAVED_DESIGNS_EVENT));
}

let idCounter = 0;
function newId(): string {
  idCounter += 1;
  return `d-${Date.now().toString(36)}-${idCounter}`;
}

/** Suma un diseño al final de la lista. Tira error si el storage está lleno. */
export function addSavedDesign(
  surface: CustomizeSurface,
  elements: DesignElement[],
  forSlot?: string
): SavedDesign {
  const design: SavedDesign = {
    id: newId(),
    surface,
    elements,
    createdAt: Date.now(),
    ...(forSlot ? { forSlot } : {}),
  };
  storeSavedDesigns([...loadSavedDesigns(), design]);
  return design;
}

/** Reemplaza el contenido de un diseño ya agregado (al editarlo). */
export function updateSavedDesign(
  id: string,
  surface: CustomizeSurface,
  elements: DesignElement[]
): boolean {
  const designs = loadSavedDesigns();
  const index = designs.findIndex((d) => d.id === id);
  if (index < 0) return false;
  designs[index] = { ...designs[index], surface, elements };
  storeSavedDesigns(designs);
  return true;
}

export function removeSavedDesign(id: string): void {
  storeSavedDesigns(loadSavedDesigns().filter((d) => d.id !== id));
}

/** Después de comprar: la lista vuelve a empezar para el próximo pedido. */
export function clearSavedDesigns(): void {
  storeSavedDesigns([]);
}
