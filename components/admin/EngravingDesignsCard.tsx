'use client';

import { useCallback, useState } from 'react';
import toast from 'react-hot-toast';
import { Download, FileCode, Sparkles } from 'lucide-react';
import { downloadReceipt } from '@/lib/receipts';
import {
  engravingDownloadName,
  engravingPngName,
  engravingRasterUrl,
  engravingSvgName,
  isSvgEngraving,
  type EngravingDesign,
} from '@/lib/engravings';
import { engravingToPng } from '@/lib/engravingPng';
import PngSaveModal from '@/components/engraving/PngSaveModal';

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

  const handleDownload = async (url: string, name: string) => {
    setDownloading(true);
    try {
      await downloadReceipt(url, name);
    } catch {
      toast.error('No se pudo descargar el archivo.');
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
        {design.svgUrl ? (
          // Diseño del personalizador: `url` es el PNG; el vector va aparte.
          <button
            type="button"
            onClick={() => {
              if (design.svgUrl) {
                void handleDownload(design.svgUrl, engravingSvgName(orderId, design));
              }
            }}
            disabled={downloading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-100 disabled:opacity-60"
            title="El diseño en vector, para la grabadora láser"
          >
            <FileCode className="h-3.5 w-3.5" /> {downloading ? 'Descargando…' : 'Bajar SVG'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void handleDownload(design.url, engravingDownloadName(orderId, design))}
            disabled={downloading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-100 disabled:opacity-60"
            title="El archivo tal cual lo subió el cliente (para la grabadora láser)"
          >
            <FileCode className="h-3.5 w-3.5" />{' '}
            {downloading ? 'Descargando…' : isSvg ? 'Bajar SVG' : 'Original'}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Arma el PNG dentro de la app (sin abrir Cloudinary en otra pestaña, que en
 * el iPhone instalado como app deja una pantalla negra sin salida).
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
  const makePng = useCallback(() => engravingToPng(design.url), [design.url]);
  return (
    <PngSaveModal
      title={`Mate ${design.position}${design.label ? `: ${design.label}` : ''}`}
      fileName={engravingPngName(orderId, design)}
      makePng={makePng}
      onClose={onClose}
    />
  );
}
