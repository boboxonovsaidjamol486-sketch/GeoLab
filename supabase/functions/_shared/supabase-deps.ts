// Supabase (Deno) bilan bog'lash. FAQAT shu yerda service_role ishlatiladi; u Edge Function muhit o'zgaruvchisidan olinadi
// (Supabase uni avtomatik beradi) va hech qachon javobga, logga yoki brauzerga chiqmaydi.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

export function makeDeps() {
  const env = Deno.env.toObject();
  const url = env.SUPABASE_URL, anon = env.SUPABASE_ANON_KEY, service = env.SUPABASE_SERVICE_ROLE_KEY;
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  return {
    env,
    // JWT ni Supabase Auth serverida tekshiradi (imzo + muddat). Faqat tekshirilgan foydalanuvchi qaytadi.
    async getUser(token: string) {
      const { data, error } = await createClient(url, anon, { auth: { persistSession: false } }).auth.getUser(token);
      return error ? null : data.user;
    },
    async isImporter(userId: string) {
      const { data } = await admin.from('question_importers').select('user_id').eq('user_id', userId).maybeSingle();
      return !!data;
    },
    async listTopics(section: string) {
      const { data } = await admin.from('topics').select('slug, sections!inner(slug)').eq('sections.slug', section);
      return (data ?? []).map((t: { slug: string }) => t.slug);
    },
    async findExistingHashes(section: string, hashes: string[]) {
      const found = new Set<string>();
      for (let i = 0; i < hashes.length; i += 200) {
        const { data } = await admin.from('questions').select('content_hash, sections!inner(slug)').eq('sections.slug', section).in('content_hash', hashes.slice(i, i + 200));
        for (const r of data ?? []) found.add(r.content_hash);
      }
      return found;
    },
    importRpc: (args: Record<string, unknown>) => admin.rpc('import_questions', args),
  };
}
