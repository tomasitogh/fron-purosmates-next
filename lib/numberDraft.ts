/**
 * Lógica de los campos numéricos que se pueden borrar mientras se escribe.
 *
 * El bug que resuelve: con `value={n}` + `onChange={(e) => set(Number(e.target.value) || 0)}`,
 * al borrar el último dígito el campo vuelve a 0 en el acto, y para cambiar un 0 por un 3
 * había que escribir "30" y después borrar el 0.
 */

/** Número que representa el texto, o `null` si está vacío o todavía no es un número. */
export function parseNumberDraft(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === ',') return null;
  const n = Number(trimmed.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/**
 * Qué valor confirmar al salir del campo: el número escrito, `emptyValue` si quedó vacío,
 * o `null` para no cambiar nada (el campo vuelve a mostrar el valor que tenía).
 */
export function commitNumberDraft(raw: string, emptyValue?: number): number | null {
  const parsed = parseNumberDraft(raw);
  if (parsed !== null) return parsed;
  return emptyValue ?? null;
}
