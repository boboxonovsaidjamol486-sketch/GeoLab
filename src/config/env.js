// Faqat PUBLIC qiymatlar (URL, anon key). Haqiqiylarini Phase 3 da birga kiritamiz.
export const ENV = {
  SUPABASE_URL: 'https://kmzitnsdylozqqdifvep.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_fnh_tguO8iTf8CBW5H900w_aqMjufwn',
};
export const isConfigured = () => !ENV.SUPABASE_URL.startsWith('REPLACE_');
