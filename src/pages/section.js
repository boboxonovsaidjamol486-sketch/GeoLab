import { h } from '../utils/dom.js';
import { getSection } from '../config/sections.js';
import { testsTab } from './tests-tab.js';
import { statsTab } from './stats-tab.js';
import { mistakesTab } from './mistakes-tab.js';

export const TABS = [
  { id: 'topics',    label: 'Mavzular',        empty: ['Mavzular hali qo\u2018shilmagan', 'Mavzular ro\u2018yxati savollar bazasi ulangach (Phase 5) shu yerda chiqadi.'] },
  { id: 'tests',     label: 'Testlar',         empty: ['Testlar hali yo\u2018q', 'Test tuzish va boshlash Phase 6 da qo\u2018shiladi.'] },
  { id: 'stats',     label: 'Statistika' },
  { id: 'mistakes',  label: 'Xatolar daftari' },
  { id: 'bookmarks', label: 'Belgilanganlar',  empty: ['Belgilangan savollar yo\u2018q', 'Savolni belgilash imkoniyati test ishlash bilan birga qo\u2018shiladi.'] },
];

export function NotFoundPage() {
  return h('div', { class: 'page' }, h('h1', { class: 't-display' }, 'Sahifa topilmadi'),
    h('a', { class: 'btn', href: '#/dashboard' }, 'Bosh sahifaga qaytish'));
}

const empty = ([t, m]) => h('div', { class: 'empty' }, h('p', { class: 't-title' }, t), h('p', { class: 't-muted' }, m));

export function SectionPage(path) {
  const [, , slug, tabId = 'topics'] = path.split('/');
  const s = getSection(slug);
  const tab = TABS.find((t) => t.id === tabId);
  if (!s || !tab) return NotFoundPage();
  return h('div', { class: 'page' },
    h('nav', { class: 'crumbs', 'aria-label': 'Joylashuv' },
      h('a', { href: '#/dashboard' }, 'Bosh sahifa'), h('span', { 'aria-hidden': 'true' }, '/'), h('span', {}, s.short)),
    h('h1', { class: 't-display' }, s.title),
    h('nav', { class: 'tabs', 'aria-label': `${s.short} bo\u2018limlari` },
      ...TABS.map((t) => h('a', { href: `#/section/${slug}/${t.id}`, class: 'tab', ...(t.id === tabId ? { 'aria-current': 'page' } : {}) }, t.label))),
    tab.id === 'stats' ? statsTab(slug) : tab.id === 'tests' ? testsTab(slug) : tab.id === 'mistakes' ? mistakesTab(slug) : empty(tab.empty));
}
