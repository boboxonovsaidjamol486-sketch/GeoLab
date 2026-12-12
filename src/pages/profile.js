import { h } from '../utils/dom.js';
import { Form } from '../components/form.js';
import { asyncView } from '../utils/async-view.js';
import { validatePassword, validateName, validateRepeat } from '../utils/validate.js';
import * as auth from '../services/auth.js';

export function ProfilePage() {
  return h('div', { class: 'page' },
    h('h1', { class: 't-display' }, 'Profil'),
    asyncView(auth.getSession, (session) => {
      const user = session?.user;
      return [
        h('section', { class: 'card' },
          h('h2', { class: 't-title' }, 'Shaxsiy ma\u2018lumotlar'),
          auth.isGuest(user)
            ? h('p', { class: 't-muted' }, 'Siz mehmon sifatida kirgansiz: natijalar faqat shu brauzerda saqlanadi. Brauzer ma\u2018lumotlari tozalansa yoki chiqib ketsangiz, ular yo\u2018qoladi. Doimiy saqlash uchun akkaunt yarating.')
            : h('p', { class: 't-muted' }, `Elektron pochta: ${user?.email ?? '\u2014'}`),
          Form({
            submitLabel: 'Saqlash',
            fields: [{ label: 'Ism', name: 'fullName', autocomplete: 'name', value: auth.displayName(user), validate: validateName }],
            onSubmit: async (v) => { await auth.updateProfile(v); return { message: 'Ism saqlandi.' }; },
          })),
        auth.isGuest(user) ? null : h('section', { class: 'card' },
          h('h2', { class: 't-title' }, 'Parolni o\u2018zgartirish'),
          Form({
            submitLabel: 'Parolni yangilash',
            fields: [
              { label: 'Yangi parol', name: 'password', type: 'password', autocomplete: 'new-password', hint: 'Kamida 8 belgi, harf va raqam bilan.', validate: validatePassword },
              { label: 'Parolni takrorlang', name: 'repeat', type: 'password', autocomplete: 'new-password', validate: validateRepeat },
            ],
            onSubmit: async (v) => { await auth.updatePassword(v.password); return { message: 'Parol yangilandi.' }; },
          })),
      ];
    }));
}
