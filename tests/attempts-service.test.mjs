import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createAttemptsApi } from '../src/services/attempts.js';

const sql = readFileSync(new URL('../supabase/migrations/20261114000008_test_engine.sql', import.meta.url), 'utf8');
// SQL dagi funksiya parametr nomlarini o'qiydi: create function public.<nom>( ... ) returns
const sqlParams = (name) => {
  const m = new RegExp(`create function public\\.${name}\\(([\\s\\S]*?)\\)\\s*returns`).exec(sql);
  assert.ok(m, `${name} SQL da topilmadi`);
  return m[1].split(',').map((p) => p.trim().split(/\s+/)[0]).filter(Boolean);
};

test('RPC parametr nomlari SQL funksiyalari bilan bir xil', async () => {
  const seen = {};
  const client = { rpc: async (name, args) => { seen[name] = Object.keys(args); return { data: {}, error: null }; } };
  const api = createAttemptsApi(async () => client);
  await api.startAttempt('t'); await api.getAttempt('a'); await api.saveAnswers('a', []); await api.submitAttempt('a', []);
  await api.getReview('a'); await api.createMixedTest({ section: 'grade-8', count: 5 });
  for (const [name, keys] of Object.entries(seen)) {
    assert.deepEqual(keys.sort(), sqlParams(name).sort(), `${name}: parametrlar mos emas`);
  }
  assert.equal(Object.keys(seen).length, 6);
});
test('RPC xatosi tashlanadi (jim yutilmaydi)', async () => {
  const api = createAttemptsApi(async () => ({ rpc: async () => ({ data: null, error: new Error('geo:attempt_not_found') }) }));
  await assert.rejects(() => api.getAttempt('x'), /attempt_not_found/);
});
