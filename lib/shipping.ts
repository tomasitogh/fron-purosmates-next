/**
 * Envíos del checkout: cotización (MiCorreo) y moto/auto coordinado (CABA y GBA).
 *
 * El backend cotiza y firma el precio (`quoteToken`); al crear la orden vuelve a
 * validar esa firma, así que el precio que se muestra acá es el que se cobra.
 * Las opciones son "marca blanca": no nombran al transportista.
 */

export type ShippingMethod = 'CORREO_HOME' | 'CORREO_BRANCH' | 'LOCAL_COURIER';

export interface ShippingOption {
  method: ShippingMethod;
  label: string;
  description: string;
  /** null = el costo se coordina por WhatsApp (moto/auto). */
  price: number | null;
  requiresAgency: boolean;
  quoteToken: string | null;
}

export interface ShippingQuote {
  options: ShippingOption[];
  warning: string | null;
}

export interface ShippingAgency {
  code: string;
  name: string;
  address: string;
  city: string;
  postalCode: string;
}

export interface ShippingForm {
  provinceCode: string;
  postalCode: string;
  city: string;
  streetName: string;
  streetNumber: string;
  floorApartment: string;
}

/** Códigos de provincia de Correo Argentino (ISO 3166-2:AR sin el prefijo). */
export const PROVINCES: { code: string; name: string }[] = [
  { code: 'C', name: 'Ciudad Autónoma de Buenos Aires' },
  { code: 'B', name: 'Buenos Aires' },
  { code: 'K', name: 'Catamarca' },
  { code: 'H', name: 'Chaco' },
  { code: 'U', name: 'Chubut' },
  { code: 'X', name: 'Córdoba' },
  { code: 'W', name: 'Corrientes' },
  { code: 'E', name: 'Entre Ríos' },
  { code: 'P', name: 'Formosa' },
  { code: 'Y', name: 'Jujuy' },
  { code: 'L', name: 'La Pampa' },
  { code: 'F', name: 'La Rioja' },
  { code: 'M', name: 'Mendoza' },
  { code: 'N', name: 'Misiones' },
  { code: 'Q', name: 'Neuquén' },
  { code: 'R', name: 'Río Negro' },
  { code: 'A', name: 'Salta' },
  { code: 'J', name: 'San Juan' },
  { code: 'D', name: 'San Luis' },
  { code: 'Z', name: 'Santa Cruz' },
  { code: 'S', name: 'Santa Fe' },
  { code: 'G', name: 'Santiago del Estero' },
  { code: 'V', name: 'Tierra del Fuego' },
  { code: 'T', name: 'Tucumán' },
];

export const SHIPPING_METHOD_LABELS: Record<ShippingMethod, string> = {
  CORREO_HOME: 'Correo Argentino · a domicilio',
  CORREO_BRANCH: 'Correo Argentino · retiro en sucursal',
  LOCAL_COURIER: 'Moto / auto (coordinar por WhatsApp)',
};

/** Extrae los 4 números del CP ("C1425ABC" → "1425"); null si no hay. */
export function normalizePostalCode(raw: string): string | null {
  const match = /(\d{4})/.exec(raw.trim());
  return match ? match[1] : null;
}

export function provinceName(code: string | null | undefined): string {
  return PROVINCES.find((p) => p.code === code)?.name ?? code ?? '';
}

/** Costo a sumar al total: 0 si no hay opción elegida o si se coordina aparte. */
export function shippingCostOf(option: ShippingOption | null | undefined): number {
  return option?.price ?? 0;
}

export function totalWithShipping(
  subtotal: number,
  option: ShippingOption | null | undefined
): number {
  return subtotal + shippingCostOf(option);
}

/** Texto del renglón "Envío" en el resumen. */
export function shippingLineLabel(option: ShippingOption | null | undefined): string {
  if (!option) return 'A calcular';
  if (option.price === null) return 'A coordinar';
  if (option.price === 0) return 'Gratis';
  return `$${option.price.toLocaleString('es-AR')}`;
}

/**
 * Valida el envío antes de confirmar la compra. Devuelve el mensaje de error para
 * mostrar, o null si está todo bien.
 */
export function validateShipping(
  form: ShippingForm,
  option: ShippingOption | null,
  agency: ShippingAgency | null
): string | null {
  if (!form.provinceCode) return 'Elegí tu provincia.';
  if (!normalizePostalCode(form.postalCode)) return 'Ingresá un código postal válido (4 números).';
  if (!option) return 'Calculá el envío y elegí una opción.';
  if (option.method === 'CORREO_BRANCH') {
    return agency ? null : 'Elegí la sucursal donde vas a retirar el pedido.';
  }
  if (!form.city.trim() || !form.streetName.trim() || !form.streetNumber.trim()) {
    return 'Completá localidad, calle y número para el envío.';
  }
  return null;
}

/** Campos de envío que se agregan al body de POST /orders. */
export function shippingOrderFields(
  form: ShippingForm,
  option: ShippingOption,
  agency: ShippingAgency | null
) {
  const branch = option.method === 'CORREO_BRANCH';
  return {
    shippingMethod: option.method,
    shippingQuoteToken: option.quoteToken ?? undefined,
    provinceCode: form.provinceCode,
    postalCode: normalizePostalCode(form.postalCode) ?? form.postalCode,
    city: branch ? agency?.city || form.city.trim() : form.city.trim(),
    streetName: branch ? undefined : form.streetName.trim(),
    streetNumber: branch ? undefined : form.streetNumber.trim(),
    floorApartment: branch ? undefined : form.floorApartment.trim(),
    agencyCode: branch ? agency?.code : undefined,
    agencyName: branch && agency ? `${agency.name} (${agency.address}, ${agency.city})` : undefined,
    // Campos legacy que muestran el panel y los mails.
    locality: branch ? agency?.city || form.city.trim() : form.city.trim(),
    address: branch ? undefined : `${form.streetName.trim()} ${form.streetNumber.trim()}`.trim(),
  };
}
