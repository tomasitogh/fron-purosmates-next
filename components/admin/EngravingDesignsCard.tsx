'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Download, FileCode, Share2, Sparkles, X } from 'lucide-react';
import { downloadReceipt } from '@/lib/receipts';
import {
  engravingDownloadName,
  engravingPngName,
  engravingRasterUrl,
  isSvgEngraving,
  type EngravingDesign,
} from '@/lib/engravings';
import { canShareFile, engravingToPng, saveFile } from '@/lib/engravingPng';

/** Grabados que subió el cliente, uno por mate personalizado. */
export default function EngravingDesignsCard({
  orderId,
  designs,
}: {
  orderId: number;
  designs: EngravingDesign[];
}) {
  const [pngDesign, setPngDesign] = useState<EngravingDesign | null>(null);

  return (
    <div className="border-t border-gray-200 pt-3 sm:col-span-2">
      <p className="mb-2 flex items-center gap-1.5 text-xs tracking-wide text-gray-500 uppercase">
        <Sparkles className="h-3.5 w-3.5 text-[#D4AF37]" />
        {designs.length === 1 ? 'Diseño de grabado' : `Diseños de grabado (${designs.length})`}
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {designs.map((design) => (
          <EngravingDesignItem
            key={design.position}
            orderId={orderId}
            design={design}
            onOpenPng={() => setPngDesign(design)}
          />
        ))}
      </div>
      {pngDesign && (
        <EngravingPngModal
          key={pngDesign.position}
          orderId={orderId}
          design={pngDesign}
          onClose={() => setPngDesign(null)}
        />
      )}
    </div>
  );
}

function EngravingDesignItem({
  orderId,
  design,
  onOpenPng,
}: {
  orderId: number;
  design: EngravingDesign;
  onOpenPng: () => void;
}) {
  const [downloading, setDownloading] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const isSvg = isSvgEngraving(design.url);
  // Las fotos se muestran achicadas (y el HEIC del iPhone convertido a JPG).
  const previewUrl = isSvg ? design.url : engravingRasterUrl(design.url, 'jpg', 480);

  const handleDownloadOriginal = async () => {
    setDownloading(true);
    try {
      await downloadReceipt(design.url, engravingDownloadName(orderId, design));
    } catch {
      toast.error('No se pudo descargar el archivo original.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 p-3">
      <p className="w-full text-sm font-bold text-gray-800">
        Mate {design.position}
        {design.label ? `: ${design.label}` : ''}
      </p>
      <button
        type="button"
        onClick={onOpenPng}
        className="flex h-40 w-40 items-center justify-center overflow-hidden rounded-full border-4 border-stone-300 bg-white"
        title="Ver el diseño en grande"
      >
        {previewFailed ? (
          <span className="px-3 text-center text-xs text-gray-500">Sin vista previa</span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewUrl}
            alt={`Grabado del mate ${design.position}`}
            className="h-full w-full object-contain p-2"
            loading="lazy"
            onError={() => setPreviewFailed(true)}
          />
        )}
      </button>
      {design.fileName && (
        <p className="w-full truncate text-center text-xs text-gray-500" title={design.fileName}>
          {design.fileName}
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={onOpenPng}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#254642] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#1a3330]"
        >
          <Download className="h-3.5 w-3.5" /> Bajar PNG
        </button>
        <button
          type="button"
          onClick={() => void handleDownloadOriginal()}
          disabled={downloading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-100 disabled:opacity-60"
          title="El archivo tal cual lo subió el cliente (para la grabadora láser)"
        >
          <FileCode className="h-3.5 w-3.5" />{' '}
          {downloading ? 'Descargando…' : isSvg ? 'Original (SVG)' : 'Original'}
        </button>
      </div>
    </div>
  );
}

/**
 * Arma el PNG dentro de la app (sin abrir Cloudinary en otra pestaña, que en
 * el iPhone instalado como app deja una pantalla negra sin salida) y ofrece
 * guardarlo o compartirlo. Compartir/Descargar se tocan recién cuando el PNG
 * está listo: iOS solo deja compartir archivos si es en el mismo toque.
 */
function EngravingPngModal({
  orderId,
  design,
  onClose,
}: {
  orderId: number;
  design: EngravingDesign;
  onClose: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let objectUrl = '';
    engravingToPng(design.url)
      .then((blob) => {
        if (cancelled) return;
        const png = new File([blob], engravingPngName(orderId, design), { type: 'image/png' });
        objectUrl = URL.createObjectURL(png);
        setFile(png);
        setPreviewUrl(objectUrl);
      })
      .catch((err: unknown) => {
        console.error('Error armando el PNG del grabado:', err);
        if (!cancelled) setError('No se pudo armar el PNG. Revisá la conexión y probá de nuevo.');
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [design, orderId, attempt]);

  const shareable = file ? canShareFile(file) : false;

  const handleShare = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], title: `Grabado pedido #${orderId}` });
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
      aria-label={`Grabado del mate ${design.position} en PNG`}
    >
      <div className="relative flex max-h-[92vh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-2xl bg-white p-4 shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-bold text-gray-900">
            Mate {design.position}
            {design.label ? `: ${design.label}` : ''}
          </h3>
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
            <img
              src={previewUrl}
              alt={`Grabado del mate ${design.position}`}
              className="h-full w-full object-contain"
            />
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
              Preparando el PNG…
            </div>
          )}
        </div>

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
