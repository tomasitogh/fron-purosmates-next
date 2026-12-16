import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  brandSplit,
  checkScore,
  competitorMentions,
  domainOf,
  engineVisibility,
  gscOpportunities,
  latestChecks,
  overallScore,
  parseGscCsv,
  parseGscNumber,
  sourceDomains,
  stalePrompts,
  suggestActions,
} from '../lib/seo/analysis.ts';
import type { SeoCheck, SeoCompetitor, SeoPrompt } from '../lib/seo/types.ts';

const prompt = (id: number, text: string, extra: Partial<SeoPrompt> = {}): SeoPrompt => ({
  id,
  text,
  cluster: null,
  intent: 'COMPRA',
  active: true,
  ...extra,
});

let nextId = 1;
const check = (c: Partial<SeoCheck> & Pick<SeoCheck, 'promptId' | 'engine'>): SeoCheck => ({
  id: nextId++,
  checkedOn: '2026-12-01',
  appeared: false,
  position: null,
  linkedToSite: false,
  competitors: [],
  sources: [],
  answerExcerpt: null,
  notes: null,
  ...c,
});

void describe('panel SEO: resultados de IA', () => {
  void it('usa el último resultado de cada pregunta y motor', () => {
    const old = check({ promptId: 1, engine: 'CHATGPT', checkedOn: '2026-11-01', appeared: true });
    const recent = check({ promptId: 1, engine: 'CHATGPT', checkedOn: '2026-12-10' });
    const latest = latestChecks([recent, old]);
    assert.equal(latest.size, 1);
    assert.equal(latest.get('1|CHATGPT')?.id, recent.id);
  });

  void it('puntaje: aparecer 60, enlace 25, 1º lugar 15', () => {
    assert.equal(checkScore({ appeared: true, linkedToSite: true, position: 1 }), 100);
    assert.equal(checkScore({ appeared: true, linkedToSite: false, position: 4 }), 60);
    assert.equal(checkScore({ appeared: false, linkedToSite: false, position: null }), 0);
  });

  void it('visibilidad por motor ignora preguntas pausadas', () => {
    const prompts = [prompt(1, 'a'), prompt(2, 'b', { active: false })];
    const checks = [
      check({ promptId: 1, engine: 'GEMINI', appeared: true, position: 2 }),
      check({ promptId: 2, engine: 'GEMINI', appeared: false }),
    ];
    const gemini = engineVisibility(prompts, checks).find((v) => v.engine === 'GEMINI');
    assert.equal(gemini?.checked, 1);
    assert.equal(gemini?.rate, 1);
    assert.equal(gemini?.avgPosition, 2);
    assert.equal(overallScore(prompts, checks), 70);
    assert.equal(overallScore(prompts, []), null);
  });

  void it('marca como pendientes los motores sin chequear o con chequeo viejo', () => {
    const prompts = [prompt(1, 'a')];
    const checks = (['CHATGPT', 'GEMINI', 'AI_OVERVIEW', 'AI_MODE', 'GOOGLE'] as const).map(
      (engine) => check({ promptId: 1, engine, checkedOn: '2026-12-10' })
    );
    assert.equal(stalePrompts(prompts, checks, new Date(2026, 11, 15)).length, 0);
    const stale = stalePrompts(prompts, checks, new Date(2027, 0, 15));
    assert.equal(stale[0]?.missing.length, 5);
  });

  void it('cuenta competidores sin importar mayúsculas y nunca a nosotros', () => {
    const competitors: SeoCompetitor[] = [
      { id: 1, name: 'Imperio Verde', domain: 'imperioverde.com.ar', instagram: null, notes: null },
    ];
    const checks = [
      check({ promptId: 1, engine: 'CHATGPT', competitors: ['imperio verde', 'Puros Mates'] }),
      check({ promptId: 2, engine: 'CHATGPT', competitors: ['Imperio Verde', 'Mate Shop'] }),
    ];
    const mentions = competitorMentions(checks, competitors);
    assert.deepEqual(
      mentions.map((m) => [m.name, m.count, m.tracked]),
      [
        ['Imperio Verde', 2, true],
        ['Mate Shop', 1, false],
      ]
    );
  });

  void it('agrupa fuentes por dominio y reconoce el nuestro', () => {
    assert.equal(domainOf('https://www.PurosMates.com.ar/customize?x=1'), 'purosmates.com.ar');
    assert.equal(domainOf('no es una url'), null);
    const checks = [
      check({
        promptId: 1,
        engine: 'AI_MODE',
        sources: ['https://www.purosmates.com.ar/blog/x', 'https://reddit.com/r/argentina/a'],
      }),
      check({ promptId: 2, engine: 'AI_MODE', sources: ['reddit.com/r/mate', 'reddit.com/b'] }),
    ];
    const domains = sourceDomains(checks, []);
    assert.deepEqual(domains[0], { domain: 'reddit.com', count: 2, own: false, competitor: null });
    assert.equal(domains.find((d) => d.own)?.domain, 'purosmates.com.ar');
  });
});

void describe('panel SEO: Search Console', () => {
  void it('lee números en formato argentino y en inglés', () => {
    assert.equal(parseGscNumber('1,2 %', 'percent'), 0.012);
    assert.equal(parseGscNumber('12.5%', 'percent'), 0.125);
    assert.equal(parseGscNumber('6,8', 'decimal'), 6.8);
    assert.equal(parseGscNumber('1.234', 'int'), 1234);
    assert.equal(parseGscNumber('1.234,5', 'decimal'), 1234.5);
  });

  void it('lee el CSV de Consultas con comillas y detecta columnas', () => {
    const csv =
      '﻿Consultas principales,Clics,Impresiones,CTR,Posición\n' +
      'cebame un mate juego,18,131,"13,74 %","3,2"\n' +
      '"mate, personalizado",5,19,26.3%,4.1\n';
    const rows = parseGscCsv(csv);
    assert.equal(rows.length, 2);
    assert.deepEqual(rows[0], {
      key: 'cebame un mate juego',
      clicks: 18,
      impressions: 131,
      ctr: 0.1374,
      position: 3.2,
    });
    assert.equal(rows[1]?.key, 'mate, personalizado');
  });

  void it('separa búsquedas de marca de las genéricas', () => {
    const rows = parseGscCsv(
      'Query,Clicks,Impressions,CTR,Position\npuros mates,10,13,77%,1\npuro mate,7,246,2.8%,3\nvirola de mate,5,19,26%,4'
    );
    const split = brandSplit(rows);
    assert.equal(split.branded.clicks, 17);
    assert.equal(split.generic.clicks, 5);
  });

  void it('detecta CTR bajo en página 1 y consultas casi en página 1', () => {
    const opps = gscOpportunities([
      { key: 'puro mate', clicks: 7, impressions: 246, ctr: 0.028, position: 3 },
      { key: 'mates artesanales', clicks: 2, impressions: 200, ctr: 0.01, position: 12 },
      { key: 'poca data', clicks: 0, impressions: 5, ctr: 0, position: 2 },
    ]);
    assert.deepEqual(
      opps.map((o) => [o.kind, o.row.key]),
      [
        ['CTR_BAJO', 'puro mate'],
        ['CASI_PAGINA_1', 'mates artesanales'],
      ]
    );
  });
});

void describe('panel SEO: accionables automáticos', () => {
  void it('sugiere una acción por pregunta donde no aparecemos y no repite las guardadas', () => {
    const prompts = [prompt(1, 'dónde comprar un mate en Canning', { intent: 'LOCAL' })];
    const checks = [
      check({ promptId: 1, engine: 'CHATGPT', competitors: ['Tienda X'] }),
      check({ promptId: 1, engine: 'AI_MODE', competitors: ['Tienda X'] }),
    ];
    const base = {
      prompts,
      checks,
      competitors: [],
      gscQueries: [],
      gscPages: [],
      existingSources: new Set<string>(),
    };
    const actions = suggestActions(base);
    const noAparecemos = actions.find((a) => a.source === 'auto:no-aparecemos:1');
    assert.equal(noAparecemos?.category, 'LOCAL');
    assert.equal(noAparecemos?.impact, 'ALTO');
    assert.ok(noAparecemos?.description.includes('Tienda X'));
    assert.ok(actions.some((a) => a.source === 'auto:competidor:tienda x'));

    const again = suggestActions({
      ...base,
      existingSources: new Set(['auto:no-aparecemos:1', 'auto:competidor:tienda x']),
    });
    assert.equal(again.length, 0);
  });
});
