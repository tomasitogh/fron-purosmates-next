'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Download, ExternalLink, Sparkles } from 'lucide-react';
import { downloadReceipt } from '@/lib/receipts';
import { engravingDownloadName, type EngravingDesign } from '@/lib/engravings';

/** Grabados que subió el cliente, uno por mate personalizado. */
export default function EngravingDesignsCard({
  orderId,
  designs,
}: {
  orderId: number;
  designs: EngravingDesign[];
}) {
  return (
    <div className="border-t border-gray-200 pt-3 sm:col-span-2">
      <p className="mb-2 flex items-center gap-1.5 text-xs tracking-wide text-gray-500 uppercase">
        <Sparkles className="h-3.5 w-3.5 text-[#D4AF37]" />
        {designs.length === 1 ? 'Diseño de grabado' : `Diseños de grabado (${designs.length})`}
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {designs.map((design) => (
          <EngravingDesignItem key={design.position} orderId={orderId} design={design} />
        ))}
      </div>
    </div>
  );
}

function EngravingDesignItem({ orderId, design }: { orderId: number; design: EngravingDesign }) {
  const [downloading, setDownloading] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadReceipt(design.url, engravingDownloadName(orderId, design));
    } catch {
      toast.error('No se pudo descargar el diseño. Probá con "Ver".');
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
      <a
        href={design.url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-40 w-40 items-center justify-center overflow-hidden rounded-full border-4 border-stone-300 bg-white"
        title="Ver el diseño en grande"
      >
        {previewFailed ? (
          <span className="px-3 text-center text-xs text-gray-500">Sin vista previa</span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={design.url}
            alt={`Grabado del mate ${design.position}`}
            className="h-full w-full object-contain p-2"
            loading="lazy"
            onError={() => setPreviewFailed(true)}
          />
        )}
      </a>
      {design.fileName && (
        <p className="w-full truncate text-center text-xs text-gray-500" title={design.fileName}>
          {design.fileName}
        </p>
      )}
      <div className="flex gap-2">
        <a
          href={design.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 transition hover:bg-gray-100"
        >
          <ExternalLink className="h-3.5 w-3.5" /> Ver
        </a>
        <button
          type="button"
          onClick={() => void handleDownload()}
          disabled={downloading}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#254642] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1a3330] disabled:opacity-60"
        >
          <Download className="h-3.5 w-3.5" /> {downloading ? 'Descargando…' : 'Descargar'}
        </button>
      </div>
    </div>
  );
}
