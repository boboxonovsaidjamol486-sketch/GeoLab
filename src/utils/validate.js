// Forma tekshiruvlari. Xato matnini qaytaradi, hammasi joyida bo'lsa null.
// Muhim: bu faqat qulaylik uchun. Haqiqiy himoya serverda (Supabase Auth, RLS).
export const validateEmail = (v) => {
  const s = (v ?? '').trim();
  if (!s) return 'Elektron pochtani kiriting.';
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) ? null : 'Elektron pochta noto\u2018g\u2018ri yozilgan.';
};
export const validatePassword = (v) => {
  if (!v) return 'Parolni kiriting.';
  if (v.length < 8) return 'Parol kamida 8 belgidan iborat bo\u2018lsin.';
  if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) return 'Parolda kamida bitta harf va bitta raqam bo\u2018lsin.';
  return null;
};
export const validateName = (v) => {
  const s = (v ?? '').trim();
  if (s.length < 2) return 'Ismni kiriting (kamida 2 belgi).';
  return s.length > 60 ? 'Ism 60 belgidan oshmasin.' : null;
};
export const validateRepeat = (v, values) => (v === values.password ? null : 'Parollar bir xil emas.');
