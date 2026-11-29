import { h } from '../utils/dom.js';
import { SECTIONS } from '../config/sections.js';
import { toggleTheme } from '../modules/theme.js';
import { displayName } from '../services/auth.js';

const link = (href, label) => h('a', { href, class: 'nav-link', 'data-nav': true }, label);

export function Shell({ user, onLogout }) {
  const nameEl = h('strong', {}); const mailEl = h('span', { class: 't-muted' });
  const setUser = (u) => { if (!u) return; nameEl.textContent = displayName(u); mailEl.textContent = u.email ?? ''; };
  setUser(user);
  const nav = h('nav', { class: 'nav', 'aria-label': 'Asosiy menyu' },
    link('#/dashboard', 'Bosh sahifa'),
    h('p', { class: 'nav-group' }, 'Bo\u2018limlar'),
    ...SECTIONS.map((s) => link(`#/section/${s.slug}`, s.short)),
    h('p', { class: 'nav-group' }, 'Hisob'),
    link('#/profile', 'Profil'),
    link('#/import', 'Savollar importi'),
    link('#/design-system', 'Dizayn tizimi'));
  const side = h('aside', { class: 'sidebar' },
    h('a', { class: 'brand', href: '#/dashboard' }, 'GeoLab'), nav,
    h('div', { class: 'user' }, nameEl, mailEl),
    h('div', { class: 'row' },
      h('button', { class: 'btn btn-ghost', type: 'button', onclick: toggleTheme }, 'Rejim'),
      h('button', { class: 'btn btn-ghost', type: 'button', onclick: onLogout }, 'Chiqish')));
  const main = h('main', { id: 'main', class: 'main', tabindex: '-1' });
  const skip = h('a', { class: 'skip', href: '#main' }, 'Asosiy kontentga o\u2018tish');
  return { root: h('div', { class: 'shell' }, skip, side, main), main, setUser };
}

export function AuthLayout() {
  const main = h('main', { id: 'main', class: 'auth', tabindex: '-1' });
  const bar = h('div', { class: 'auth-bar' }, h('span', { class: 'brand' }, 'GeoLab'),
    h('button', { class: 'btn btn-ghost', type: 'button', onclick: toggleTheme }, 'Rejim'));
  return { root: h('div', { class: 'auth-wrap' }, bar, main), main };
}
