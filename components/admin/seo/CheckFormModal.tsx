'use client';

import React, { useState } from 'react';
import { ClipboardCopy, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';
import type { TokenGetter } from '@/lib/apiClient';
import { readableError, seoApi } from '@/lib/seo/api';
import { ENGINES, engineInfo, engineSearchUrl } from '@/lib/seo/engines';
import type { SeoEngine, SeoPrompt } from '@/lib/seo/types';
import {
  Modal,
  btnPrimary,
  btnSecondary,
  copyToClipboard,
  inputClass,
  splitList,
  todayIso,
} from './ui';

/** Formulario para anotar lo que respondió una IA a una pregunta. */
export default function CheckFormModal({
  prompt,
  engine: initialEngine,
  getToken,
  onClose,
  onSaved,
}: {
  prompt: SeoPrompt;
  engine: SeoEngine;
  getToken: TokenGetter;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [engine, setEngine] = useState<SeoEngine>(initialEngine);
  const [checkedOn, setCheckedOn] = useState(todayIso());
  const [appeared, setAppeared] = useState(false);
  const [position, setPosition] = useState('');
  const [linkedToSite, setLinkedToSite] = useState(false);
  const [competitors, setCompetitors] = useState('');
  const [sources, setSources] = useState('');
  const [answerExcerpt, setAnswerExcerpt] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const url = engineSearchUrl(engine, prompt.text);

  const save = async () => {
    setSaving(true);
    try {
      const parsedPosition = Number.parseInt(position, 10);
      await seoApi.createCheck(getToken, {
        promptId: prompt.id,
        engine,
        checkedOn,
        appeared,
        position: appeared && Number.isFinite(parsedPosition) ? parsedPosition : null,
        linkedToSite,
        competitors: splitList(competitors),
        // Las fuentes pueden traer comas en la URL: una por línea.
        sources: splitList(sources, false),
        answerExcerpt: answerExcerpt.trim() || null,
        notes: notes.trim() || null,
      });
      toast.success('Resultado guardado');
      onSaved();
      onClose();
    } catch (e) {
      toast.error(readableError(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Anotar resultado"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btnSecondary} onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className={btnPrimary}
            disabled={saving}
            onClick={() => void save()}
          >
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl bg-[#f5f5f0] p-3">
          <p className="text-sm font-medium text-[#254642]">“{prompt.text}”</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className={btnSecondary}
              onClick={() => copyToClipboard(prompt.text, 'Pregunta copiada')}
            >
              <ClipboardCopy className="h-4 w-4" /> Copiar pregunta
            </button>
            {url && (
              <a href={url} target="_blank" rel="noopener noreferrer" className={btnSecondary}>
                <ExternalLink className="h-4 w-4" /> Abrir en {engineInfo(engine).label}
              </a>
            )}
          </div>
          <p className="mt-2 text-xs text-gray-500">{engineInfo(engine).howTo}</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            <span className="mb-1 block font-medium text-gray-700">Motor</span>
            <select
              className={inputClass}
              value={engine}
              onChange={(e) => setEngine(e.target.value as SeoEngine)}
            >
              {ENGINES.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium text-gray-700">Fecha</span>
            <input
              type="date"
              className={inputClass}
              value={checkedOn}
              onChange={(e) => setCheckedOn(e.target.value)}
            />
          </label>
        </div>

        <fieldset className="grid gap-3 sm:grid-cols-3">
          <label className="flex items-center gap-2 rounded-lg border border-gray-200 p-3 text-sm">
            <input
              type="checkbox"
              checked={appeared}
              onChange={(e) => setAppeared(e.target.checked)}
              className="h-4 w-4 accent-[#254642]"
            />
            Nos nombra
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium text-gray-700">¿En qué lugar?</span>
            <input
              type="number"
              min={1}
              inputMode="numeric"
              disabled={!appeared}
              className={inputClass}
              placeholder="1 = primero"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
            />
          </label>
          <label className="flex items-center gap-2 rounded-lg border border-gray-200 p-3 text-sm">
            <input
              type="checkbox"
              checked={linkedToSite}
              onChange={(e) => setLinkedToSite(e.target.checked)}
              className="h-4 w-4 accent-[#254642]"
            />
            Enlaza purosmates.com.ar
          </label>
        </fieldset>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-gray-700">
            Tiendas o marcas que recomienda (separadas por coma)
          </span>
          <input
            className={inputClass}
            placeholder="Ej: Mercado Libre, Imperio Verde"
            value={competitors}
            onChange={(e) => setCompetitors(e.target.value)}
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-gray-700">
            Fuentes que cita (una URL por línea)
          </span>
          <textarea
            rows={3}
            className={inputClass}
            placeholder={'https://…\nhttps://…'}
            value={sources}
            onChange={(e) => setSources(e.target.value)}
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-gray-700">
            Parte de la respuesta (opcional)
          </span>
          <textarea
            rows={3}
            className={inputClass}
            placeholder="Pegá el párrafo donde nos nombra o lo que dijo en lugar de nosotros"
            value={answerExcerpt}
            onChange={(e) => setAnswerExcerpt(e.target.value)}
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-gray-700">Notas</span>
          <input
            className={inputClass}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ej: dijo algo incorrecto sobre nosotros, no tenía búsqueda activada…"
          />
        </label>
      </div>
    </Modal>
  );
}
