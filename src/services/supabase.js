import { ENV } from '../config/env.js';

// supabase-js faqat kerak bo'lganda yuklanadi (kalitlar kiritilmagan bo'lsa ilova baribir ochiladi).
// Versiya aniq belgilangan (pin): kutilmagan yangilanish xavfi yo'q.
const CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
let client;
export function getClient() {
  client ??= import(CDN).then(({ createClient }) =>
    createClient(ENV.SUPABASE_URL, ENV.SUPABASE_ANON_KEY, {
      // PKCE: tasdiqlash/tiklash havolalari ?code=... bilan keladi va hash-router bilan to'qnashmaydi.
      auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    }));
  return client;
}
