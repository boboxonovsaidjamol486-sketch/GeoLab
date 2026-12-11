import { h } from '../utils/dom.js';
import { Form } from '../components/form.js';
import { validateEmail, validatePassword, validateName, validateRepeat } from '../utils/validate.js';
import * as auth from '../services/auth.js';

const card = (title, lead, ...rest) =>
  h('div', { class: 'auth-card card' }, h('h1', { class: 't-title auth-title' }, title), lead && h('p', { class: 't-muted' }, lead), ...rest);
const alt = (text, href, label) => h('p', { class: 't-muted' }, text + ' ', h('a', { class: 'link', href }, label));

const guestBlock = () => {
  const msg = h('p', { class: 't-muted', role: 'alert' });
  const btn = h('button', { type: 'button', class: 'btn btn-ghost', onclick: async () => {
    btn.disabled = true; msg.textContent = '';
    try { await auth.signInAsGuest(); }
    catch (e) { console.error(e); btn.disabled = false; msg.textContent = 'Mehmon sifatida kirib bo\u2018lmadi. Keyinroq urinib ko\u2018ring yoki akkaunt yarating.'; }
  } }, 'Mehmon sifatida kirish');
  return h('div', {}, h('p', { class: 't-muted' }, 'Yoki akkauntsiz sinab ko\u2018ring (natijalar faqat shu brauzerda saqlanadi):'), btn, msg);
};

export const LoginPage = () => card('Kirish', 'Natijalaringiz akkauntingizga bog\u2018langan.',
  Form({
    submitLabel: 'Kirish',
    fields: [
      { label: 'Elektron pochta', name: 'email', type: 'email', autocomplete: 'email', validate: validateEmail },
      { label: 'Parol', name: 'password', type: 'password', autocomplete: 'current-password', validate: (v) => (v ? null : 'Parolni kiriting.') },
    ],
    onSubmit: (v) => auth.signIn(v),
  }),
  h('p', {}, h('a', { class: 'link', href: '#/forgot' }, 'Parolni unutdingizmi?')),
  alt('Akkaunt yo\u2018qmi?', '#/register', 'Ro\u2018yxatdan o\u2018tish'),
  guestBlock());

export const RegisterPage = () => card('Ro\u2018yxatdan o\u2018tish', null,
  Form({
    submitLabel: 'Akkaunt yaratish',
    fields: [
      { label: 'Ism', name: 'fullName', autocomplete: 'name', validate: validateName },
      { label: 'Elektron pochta', name: 'email', type: 'email', autocomplete: 'email', validate: validateEmail },
      { label: 'Parol', name: 'password', type: 'password', autocomplete: 'new-password', hint: 'Kamida 8 belgi, harf va raqam bilan.', validate: validatePassword },
      { label: 'Parolni takrorlang', name: 'repeat', type: 'password', autocomplete: 'new-password', validate: validateRepeat },
    ],
    onSubmit: async (v) => {
      const { needsConfirmation } = await auth.signUp(v);
      if (needsConfirmation) return { message: 'Akkaunt yaratildi. Pochtangizga yuborilgan havolani bosib, elektron pochtani tasdiqlang.' };
    },
  }),
  alt('Akkauntingiz bormi?', '#/login', 'Kirish'));

export const ForgotPage = () => card('Parolni tiklash', 'Elektron pochtangizni kiriting, tiklash havolasini yuboramiz.',
  Form({
    submitLabel: 'Havola yuborish',
    fields: [{ label: 'Elektron pochta', name: 'email', type: 'email', autocomplete: 'email', validate: validateEmail }],
    onSubmit: async (v) => {
      await auth.requestPasswordReset(v.email);
      // Akkaunt bor-yo'qligini oshkor qilmaymiz.
      return { message: 'Agar bu pochta ro\u2018yxatdan o\u2018tgan bo\u2018lsa, tiklash havolasi yuborildi.' };
    },
  }),
  alt('Esladingizmi?', '#/login', 'Kirish'));

export const ResetPage = () => card('Yangi parol', 'Yangi parolni kiriting.',
  Form({
    submitLabel: 'Parolni saqlash',
    fields: [
      { label: 'Yangi parol', name: 'password', type: 'password', autocomplete: 'new-password', hint: 'Kamida 8 belgi, harf va raqam bilan.', validate: validatePassword },
      { label: 'Parolni takrorlang', name: 'repeat', type: 'password', autocomplete: 'new-password', validate: validateRepeat },
    ],
    onSubmit: (v) => auth.updatePassword(v.password), // muvaffaqiyatda main.js ilovaga o'tkazadi
  }));
