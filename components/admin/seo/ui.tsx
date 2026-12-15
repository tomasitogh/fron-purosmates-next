'use client';

import React from 'react';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';

/** Piezas chicas compartidas por las pantallas del panel SEO. */

export function Card({
  title,
  subtitle,
  actions,
  children,
  className = '',
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 ${className}`}>
      {(title ?? actions) != null && (
        <header className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            {title != null && <h3 className="text-base font-semibold text-[#254642]">{title}</h3>}
            {subtitle != null && <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>}
          </div>
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: 'default' | 'good' | 'warn' | 'bad';
}) {
  const toneClass = {
    default: 'text-[#254642]',
    good: 'text-emerald-700',
    warn: 'text-amber-600',
    bad: 'text-red-600',
  }[tone];
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4">
      <p className="text-xs font-medium tracking-wide text-gray-500 uppercase">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${toneClass}`}>{value}</p>
      {hint != null && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

export function Bar({ value, color = '#254642' }: { value: number; color?: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: color }} />
    </div>
  );
}

export function Pill({
  children,
  className = 'bg-gray-100 text-gray-700',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${className}`}
    >
      {children}
    </span>
  );
}

export function Modal({
  title,
  onClose,
  children,
  footer,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3">
          <h3 className="font-semibold text-[#254642]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border-0 p-1.5 text-gray-500 hover:bg-gray-100"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer != null && (
          <div className="flex justify-end gap-2 border-t border-gray-100 px-5 py-3">{footer}</div>
        )}
      </div>
    </div>
  );
}

export const inputClass =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[#254642] focus:ring-1 focus:ring-[#254642] focus:outline-none';
export const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border-0 bg-[#254642] px-3 py-2 text-sm font-medium text-white transition hover:bg-[#1b3431] disabled:opacity-50';
export const btnSecondary =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-[#254642] transition hover:border-gray-400 hover:bg-gray-50 hover:text-[#254642] disabled:opacity-50';
export const btnGhost =
  'inline-flex items-center justify-center gap-1 rounded-lg border-0 px-2 py-1 text-xs font-medium text-gray-500 transition hover:bg-gray-100 hover:text-[#254642]';

export function copyToClipboard(text: string, okMessage = 'Copiado') {
  navigator.clipboard
    .writeText(text)
    .then(() => toast.success(okMessage))
    .catch(() => toast.error('No se pudo copiar'));
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** "a, b\nc" → ["a", "b", "c"] */
export function splitList(text: string, allowComma = true): string[] {
  return text
    .split(allowComma ? /[\n,]/ : /\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export const pct = (n: number) => `${Math.round(n * 100)}%`;
