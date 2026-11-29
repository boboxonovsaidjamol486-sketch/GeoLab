import test from 'node:test';
import assert from 'node:assert/strict';
let JSDOM; try { ({ JSDOM } = await import('jsdom')); } catch { /* jsdom yo'q */ }
const t = JSDOM ? test : test.skip;

t('h(): false/null/true bolalar chizilmaydi ("false" matni chiqmaydi), 0 va matn chiziladi', async () => {
  globalThis.document = new JSDOM('<body></body>').window.document;
  const { h } = await import('../src/utils/dom.js');
  const el = h('div', {}, false, null, undefined, true, 'a', 0, [false, ['b']], h('i', {}, 'c'));
  assert.equal(el.textContent, 'a0bc');
});
t('regressiya: hech bir savol turida "false" yoki "undefined" matni chiqmaydi', async () => {
  globalThis.document = new JSDOM('<body></body>').window.document;
  const { renderQuestion } = await import('../src/modules/question-engine/renderers.js');
  const { SAMPLE_QUESTIONS } = await import('../src/modules/question-engine/samples.js');
  for (const q of SAMPLE_QUESTIONS) {
    const text = renderQuestion(q).el.textContent;
    assert.doesNotMatch(text, /false|undefined|null|true/, `${q.type}: ${text}`);
  }
});
