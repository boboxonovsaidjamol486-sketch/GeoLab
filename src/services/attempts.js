// Test mexanizmi bilan aloqa. Hamma muhim qoida serverda (RPC); bu yerda faqat chaqiruvlar.
// RPC parametr nomlari supabase/migrations/...0008 dagi nomlar bilan bir xil bo'lishi shart
// (buni tests/attempts-service.test.mjs migratsiya faylini o'qib tekshiradi).
import { getClient } from './supabase.js';

export function createAttemptsApi(getC = getClient) {
  const rpc = async (name, args) => {
    const { data, error } = await (await getC()).rpc(name, args);
    if (error) throw error;
    return data;
  };
  const from = async (table) => (await getC()).from(table);
  return {
    startAttempt: (testId) => rpc('start_attempt', { p_test_id: testId }),
    getAttempt: (attemptId) => rpc('get_attempt', { p_attempt: attemptId }),
    saveAnswers: (attemptId, items) => rpc('save_answers', { p_attempt: attemptId, p_items: items }),
    submitAttempt: (attemptId, items = null) => rpc('submit_attempt', { p_attempt: attemptId, p_items: items }),
    getReview: (attemptId) => rpc('get_attempt_review', { p_attempt: attemptId }),
    createMixedTest: ({ section, count, topics = null, difficulty = null, timeLimit = null, kind = 'mixed' }) =>
      rpc('create_mixed_test', { p_section_slug: section, p_count: count, p_topic_slugs: topics, p_difficulty: difficulty, p_time_limit_seconds: timeLimit, p_kind: kind }),

    // RLS tufayli foydalanuvchi faqat o'ziga ochiq testlarni ko'radi
    async listTests(sectionSlug) {
      const { data, error } = await (await from('tests'))
        .select('id,title,description,kind,difficulty,time_limit_seconds,question_count,total_points,topics(title),sections!inner(slug)')
        .eq('sections.slug', sectionSlug).gt('question_count', 0).order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    async listActiveAttempts() {
      const { data, error } = await (await from('attempts')).select('id,test_id,deadline_at').eq('status', 'in_progress');
      if (error) throw error;
      return data;
    },
  };
}
export const attemptsApi = createAttemptsApi();
