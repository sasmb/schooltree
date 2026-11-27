// (Bundled to web/.seed-export.mjs before running, so paths are relative to web/.)
// Writes the demo seed to server/internal/seed/seed.json so the Go API serves the same data.
// Run: npm run seed:export
import { writeFileSync, mkdirSync } from 'node:fs';
import { buildSeed, SCHOOL } from '../src/app/core/seed/seed';

const out = new URL('../server/internal/seed/seed.json', import.meta.url);
mkdirSync(new URL('.', out), { recursive: true });
writeFileSync(out, JSON.stringify({ school: SCHOOL, ...buildSeed() }));
console.log('Wrote', out.pathname);
