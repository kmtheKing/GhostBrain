import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { validateBaseline } from './persistence.mjs';
const filename = fileURLToPath(new URL('./rag_triad_baseline.json', import.meta.url));
const baseline = validateBaseline(JSON.parse(fs.readFileSync(filename, 'utf8')));
console.log(`Validated baseline version ${baseline.schemaVersion}; ${baseline.runs.length} historical mode records. Runtime structural validator; full published JSON Schema is provided separately.`);
