// Supabase xatolarini tushunarli o'zbekcha xabarga aylantiradi.
// Maqsad: xato aniq bo'lsin, lekin akkaunt mavjudligi haqida ortiqcha ma'lumot bermasin.
export function mapAuthError(err) {
  const msg = String(err?.message ?? '').toLowerCase();
  if (err?.status === 429 || msg.includes('rate limit') || msg.includes('too many'))
    return 'Juda ko\u2018p urinish bo\u2018ldi. Bir ozdan keyin qayta urining.';
  if (msg.includes('invalid login credentials')) return 'Elektron pochta yoki parol noto\u2018g\u2018ri.';
  if (msg.includes('email not confirmed')) return 'Elektron pochta hali tasdiqlanmagan. Pochtangizdagi havolani bosing.';
  if (msg.includes('password') && (msg.includes('weak') || msg.includes('at least') || msg.includes('should')))
    return 'Parol talabga javob bermaydi. Uzunroq va murakkabroq parol tanlang.';
  if (msg.includes('same password') || msg.includes('different from the old'))
    return 'Yangi parol eskisidan farq qilishi kerak.';
  if (msg.includes('failed to fetch') || msg.includes('network') || err instanceof TypeError)
    return 'Internet bilan aloqa yo\u2018q. Ulanishni tekshirib, qayta urining.';
  return 'Kutilmagan xato yuz berdi. Qayta urinib ko\u2018ring.';
}
