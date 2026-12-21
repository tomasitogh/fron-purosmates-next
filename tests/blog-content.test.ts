import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Valida el contenido SEO del blog sin importar lib/blog.ts (usa "server-only").
const DIR = path.join(process.cwd(), 'content', 'blog');
const posts = fs
  .readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ file: f, data: JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) }));
const slugs = new Set(posts.map((p) => p.data.slug));

void describe('contenido del blog', () => {
  void it('el nombre del archivo coincide con el slug y los slugs son únicos', () => {
    assert.equal(slugs.size, posts.length);
    for (const { file, data } of posts) assert.equal(file, `${data.slug}.json`);
  });

  void it('cada nota cumple las reglas de SEO y de respuesta directa', () => {
    for (const { data: p } of posts) {
      assert.ok(p.description.length <= 165, `${p.slug}: description muy larga`);
      assert.ok(p.answer.length >= 80, `${p.slug}: answer muy corta`);
      assert.ok(p.faqs.length >= 3, `${p.slug}: necesita 3+ preguntas frecuentes`);
      assert.match(p.datePublished, /^\d{4}-\d{2}-\d{2}$/);
      for (const s of p.sections) {
        for (const para of s.paragraphs) assert.ok(para.trim(), `${p.slug}: párrafo vacío`);
      }
    }
  });

  void it('related y enlaces internos /blog/... apuntan a notas existentes', () => {
    for (const { data: p } of posts) {
      for (const r of p.related ?? []) assert.ok(slugs.has(r), `${p.slug} -> related ${r}`);
      const text = JSON.stringify(p);
      for (const m of text.matchAll(/\]\(\/blog\/([^)]+)\)/g)) {
        assert.ok(slugs.has(m[1]), `${p.slug} -> /blog/${m[1]}`);
      }
    }
  });
});

void describe('las notas no compiten entre sí', () => {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9 ]/g, '')
      .trim();

  void it('cada título es único', () => {
    const titles = posts.map((p) => norm(p.data.title));
    assert.equal(new Set(titles).size, titles.length);
  });

  // Repeticiones que ya estaban publicadas antes de este test. Esta lista solo puede achicarse:
  // al arreglar una, sacala de acá. No agregues casos nuevos.
  const KNOWN_REPEATED = new Set([
    norm('¿Se puede lavar un mate de calabaza con detergente?'),
    norm('¿Qué yerba conviene para empezar?'),
  ]);

  void it('una misma pregunta frecuente no se repite en dos notas', () => {
    const seen = new Map<string, string>();
    for (const { data: p } of posts) {
      for (const faq of p.faqs) {
        const q = norm(faq.question);
        if (KNOWN_REPEATED.has(q)) continue;
        assert.ok(!seen.has(q), `"${faq.question}" está en ${seen.get(q)} y en ${p.slug}`);
        seen.set(q, p.slug);
      }
    }
  });

  void it('los enlaces externos usan https', () => {
    for (const { data: p } of posts) {
      const text = JSON.stringify(p);
      for (const m of text.matchAll(/\]\((?!\/)([^)]+)\)/g)) {
        assert.match(m[1], /^https:\/\//, `${p.slug} -> ${m[1]}`);
      }
    }
  });
});
