'use client';

import { useEffect, useState } from 'react';
import { Download, Share2, X } from 'lucide-react';
import { canShareFile, saveFile } from '@/lib/engravingPng';

/**
 * Arma un PNG y ofrece guardarlo. Lo usan el personalizador (clientes) y el
 * admin.
 *
 * Los botones se tocan recién cuando el PNG está listo: iOS solo deja
 * compartir archivos (y desde ahí "Guardar imagen" en Fotos o "Guardar en
 * Archivos") si se hace en el mismo toque, sin esperas en el medio. La imagen
 * también se muestra en grande: en el celular se puede mantener apretada para
 * guardarla.
 */
export default function PngSaveModal({
  title,
  fileName,
  makePng,
  onClose,
}: {
  title: string;
  fileName: string;
  /** Debe ser estable (useCallback): si cambia, la imagen se vuelve a armar. */
  makePng: () => Promise<Blob>;
  onClose: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let objectUrl = '';
    makePng()
      .then((blob) => {
        if (cancelled) return;
        const png = new File([blob], fileName, { type: 'image/png' });
        objectUrl = URL.createObjectURL(png);
        setFile(png);
        setPreviewUrl(objectUrl);
      })
      .catch((err: unknown) => {
        console.error('Error armando el PNG del grabado:', err);
        if (!cancelled)
          setError('No se pudo armar la imagen. Revisá la conexión y probá de nuevo.');
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [makePng, fileName, attempt]);

  const shareable = file ? canShareFile(file) : false;

  const handleShare = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], title });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      // Si el celular no deja compartir, lo bajamos como archivo.
      saveFile(file);
    }
  };

  return (
    <div
      className="animate-in fade-in fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="relative flex max-h-[92vh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-2xl bg-white p-4 shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-bold text-gray-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-white">
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt={title} className="h-full w-full object-contain" />
          ) : error ? (
            <div className="flex flex-col items-center gap-3 px-6 text-center">
              <p className="text-sm text-red-600">{error}</p>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setAttempt((n) => n + 1);
                }}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Reintentar
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 text-sm text-gray-500">
              <span className="h-7 w-7 animate-spin rounded-full border-2 border-[#254642] border-t-transparent" />
              Preparando la imagen…
            </div>
          )}
        </div>

        {shareable && (
          <p className="text-center text-xs text-gray-500">
            En el menú que se abre elegí <strong>Guardar imagen</strong> (galería / Fotos) o{' '}
            <strong>Guardar en Archivos</strong>.
          </p>
        )}

        <div className="flex flex-col gap-2">
          {shareable && (
            <button
              type="button"
              onClick={() => void handleShare()}
              disabled={!file}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#254642] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1a3330] disabled:opacity-50"
            >
              <Share2 className="h-4 w-4" /> Guardar en el celular o compartir
            </button>
          )}
          <button
            type="button"
            onClick={() => file && saveFile(file)}
            disabled={!file}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-50 ${
              shareable
                ? 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                : 'bg-[#254642] text-white hover:bg-[#1a3330]'
            }`}
          >
            <Download className="h-4 w-4" /> Descargar PNG
          </button>
        </div>
      </div>
    </div>
  );
}
