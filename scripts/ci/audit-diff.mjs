#!/usr/bin/env node
// Falla si este PR agrega vulnerabilidades altas o críticas en dependencias de
// producción respecto de la rama base. Usa `pnpm audit` sobre los lockfiles, así que
// no necesita ninguna configuración de GitHub (Dependency graph, etc.).
//
// Uso: node scripts/ci/audit-diff.mjs <sha-base>
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const log = (msg) => process.stdout.write(`${msg}\n`);
const SEVERITIES = new Set(['high', 'critical']);
const base = process.argv[2];
if (!base) {
  console.error('Uso: audit-diff.mjs <sha-base>');
  process.exit(2);
}

function audit(cwd) {
  let out;
  try {
    out = execFileSync('pnpm', ['audit', '--prod', '--json'], {
      cwd,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch (err) {
    // pnpm audit sale con código != 0 cuando encuentra vulnerabilidades.
    out = err.stdout;
    if (!out) throw err;
  }
  const report = JSON.parse(out);
  const found = new Map();
  for (const adv of Object.values(report.advisories ?? {})) {
    if (SEVERITIES.has(adv.severity)) {
      found.set(adv.github_advisory_id ?? String(adv.id), adv);
    }
  }
  return found;
}

const baseDir = mkdtempSync(join(tmpdir(), 'audit-base-'));
for (const file of ['package.json', 'pnpm-lock.yaml']) {
  writeFileSync(join(baseDir, file), execFileSync('git', ['show', `${base}:${file}`]));
}

const before = audit(baseDir);
const after = audit(process.cwd());
const added = [...after.entries()].filter(([id]) => !before.has(id));

log(`Vulnerabilidades altas/críticas: base ${before.size}, este PR ${after.size}.`);
if (added.length === 0) {
  log('Este PR no agrega vulnerabilidades altas ni críticas ✔');
  process.exit(0);
}
for (const [id, adv] of added) {
  log(
    `::error::${adv.severity.toUpperCase()} nueva en ${adv.module_name} ` +
      `(${adv.vulnerable_versions}, arreglada en ${adv.patched_versions}): ${adv.title} [${id}]`
  );
}
process.exit(1);
