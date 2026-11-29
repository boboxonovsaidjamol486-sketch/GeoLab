import { mapAuthError } from './auth-errors.js';
// Server funksiyalari "geo:<kod>" xabari bilan xato beradi (supabase/migrations/...0008).
const MAP = {
  not_authenticated: 'Avval tizimga kiring.',
  test_not_found: 'Test topilmadi yoki sizga ochiq emas.',
  test_empty: 'Bu testda hali savollar yo\u2018q.',
  attempt_not_found: 'Urinish topilmadi.',
  attempt_not_finished: 'Natijani ko\u2018rish uchun avval testni topshiring.',
  bad_payload: 'Javoblarni yuborishda xato. Sahifani yangilab ko\u2018ring.',
  bad_request: 'So\u2018rov noto\u2018g\u2018ri berilgan.',
  section_not_found: 'Bo\u2018lim topilmadi.',
  no_questions: 'Tanlangan shartlar bo\u2018yicha savol topilmadi.',
  too_many_tests: 'Bir kunda juda ko\u2018p test yaratdingiz. Ertaga qayta urinib ko\u2018ring.',
};
export function mapGeoError(err) {
  const m = /geo:([a-z_]+)/.exec(String(err?.message ?? ''));
  return (m && MAP[m[1]]) || mapAuthError(err);
}
