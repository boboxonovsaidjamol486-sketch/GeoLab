import { h } from '../utils/dom.js';
import { LineChart } from '../components/line-chart.js';
import { renderQuestion } from '../modules/question-engine/renderers.js';
import { SAMPLE_QUESTIONS } from '../modules/question-engine/samples.js';

const sw = (name, v) => h('div', { class: 'swatch' }, h('i', { style: `background:var(${v})` }), h('span', {}, name));

function questionSamples() {
  return SAMPLE_QUESTIONS.map((q) => {
    const out = h('pre', { class: 'q-out t-muted' }, 'javob: null');
    const r = renderQuestion(q, { onChange: (v) => { out.textContent = 'javob: ' + JSON.stringify(v); } });
    return h('div', { class: 'card' }, r.el, out);
  });
}

export function DesignSystemPage() {
  return h('div', { class: 'page' },
    h('h1', { class: 't-display' }, 'Dizayn tizimi'),
    h('p', { class: 't-lead' }, 'Ranglar, shriftlar va komponentlar src/styles/tokens.css dan keladi.'),
    h('h2', { class: 't-title' }, 'Ranglar'),
    h('div', { class: 'swatches' }, sw('Fon', '--bg'), sw('Sirt', '--surface'), sw('Sirt 2', '--surface-2'),
      sw('Chiziq', '--line'), sw('Asosiy', '--accent'), sw('Ikkinchi', '--accent-2'), sw('To\u2018g\u2018ri', '--ok'), sw('Xato', '--bad')),
    h('h2', { class: 't-title' }, 'Tugmalar'),
    h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button' }, 'Testni boshlash'),
      h('button', { class: 'btn btn-ghost', type: 'button' }, 'Bekor qilish'),
      h('button', { class: 'btn', type: 'button', disabled: true }, 'Yuklanmoqda')),
    h('h2', { class: 't-title' }, 'Forma'),
    h('label', { class: 'field' }, h('span', {}, 'Elektron pochta'),
      h('input', { class: 'input', type: 'email', placeholder: 'ism@pochta.uz' })),
    h('h2', { class: 't-title' }, 'Grafik (namuna ma\u2018lumot, faqat dizayn uchun)'),
    h('div', { class: 'card' }, LineChart([{ label: '1', value: 40 }, { label: '2', value: 55 }, { label: '3', value: 52 }, { label: '4', value: 71 }])),
    h('h2', { class: 't-title' }, 'Savol turlari (namuna, haqiqiy savol emas)'),
    ...questionSamples(),
    h('h2', { class: 't-title' }, 'Holatlar'),
    h('div', { class: 'skeleton', role: 'status', 'aria-label': 'Yuklanmoqda' }),
    h('div', { class: 'alert alert-bad', role: 'alert' }, 'Ulanishda xato. Internetni tekshirib, qayta urining.'));
}
