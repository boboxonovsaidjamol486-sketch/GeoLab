// Brauzer va Edge Function BIR XIL tekshiruvchini ishlatishi uchun fayllar nusxalanadi.
// Ishlatish: node scripts/sync-shared.mjs          (nusxalaydi)
//            node scripts/sync-shared.mjs --check  (farq bo'lsa xato bilan chiqadi; testda ishlaydi)
import { copyFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SHARED = ['question-engine/schema.js', 'question-engine/text.js', 'import/pipeline.js'];
const from = (f) => join(root, 'src/modules', f);
const to = (f) => join(root, 'supabase/functions/_shared/modules', f);

export function outOfSync() {
  return SHARED.filter((f) => !existsSync(to(f)) || readFileSync(from(f), 'utf8') !== readFileSync(to(f), 'utf8'));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) {
    const bad = outOfSync();
    if (bad.length) { console.error('Nusxa eskirgan: ' + bad.join(', ') + '\nIshga tushiring: node scripts/sync-shared.mjs'); process.exit(1); }
    console.log('Nusxalar sinxron.');
  } else {
    for (const f of SHARED) { mkdirSync(dirname(to(f)), { recursive: true }); copyFileSync(from(f), to(f)); console.log('nusxalandi:', f); }
  }
}
