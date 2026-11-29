import { h } from '../utils/dom.js';
export const StatCard = (label, value, hint = '') =>
  h('div', { class: 'card stat' },
    h('p', { class: 't-muted' }, label),
    h('p', { class: 'stat-value' }, value),
    hint && h('p', { class: 't-muted' }, hint));
