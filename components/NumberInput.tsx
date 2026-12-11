'use client';

import { useState, type InputHTMLAttributes } from 'react';
import { commitNumberDraft, parseNumberDraft } from '@/lib/numberDraft';

type NumberInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: number;
  /** Se llama con cada número válido que se escribe (no con el campo vacío). */
  onValueChange: (value: number) => void;
  /**
   * Valor a confirmar si se sale del campo dejándolo vacío. Sin él, el campo
   * vuelve a mostrar el valor que tenía.
   */
  emptyValue?: number;
};

/**
 * Campo numérico que se puede borrar del todo mientras se escribe (para pasar
 * de 0 a 3 alcanza con borrar y escribir 3). Mientras tiene el foco guarda el
 * texto tal cual; al salir vuelve a mostrar el número confirmado.
 */
export default function NumberInput({
  value,
  onValueChange,
  emptyValue,
  onBlur,
  type = 'number',
  ...rest
}: NumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      {...rest}
      type={type}
      value={draft ?? String(value)}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        const parsed = parseNumberDraft(raw);
        if (parsed !== null) onValueChange(parsed);
      }}
      onBlur={(e) => {
        if (draft !== null && parseNumberDraft(draft) === null) {
          const committed = commitNumberDraft(draft, emptyValue);
          if (committed !== null) onValueChange(committed);
        }
        setDraft(null);
        onBlur?.(e);
      }}
    />
  );
}
