import { h } from '../utils/dom.js';

export const SetupPage = () => h('main', { class: 'auth' },
  h('div', { class: 'auth-card card' },
    h('h1', { class: 't-title auth-title' }, 'Supabase ulanishi sozlanmagan'),
    h('p', { class: 't-muted' }, 'Platforma ishlashi uchun loyiha kalitlarini kiriting:'),
    h('ol', { class: 'steps' },
      h('li', {}, 'supabase.com da yangi loyiha yarating.'),
      h('li', {}, 'Project Settings \u2192 API bo\u2018limidan Project URL va anon public kalitni nusxalang.'),
      h('li', {}, 'Ularni src/config/env.js fayliga yozing (service_role kalitini emas).'),
      h('li', {}, 'Sahifani yangilang.')),
    h('p', { class: 't-muted' }, 'Batafsil: docs/SUPABASE_SETUP.md')));
