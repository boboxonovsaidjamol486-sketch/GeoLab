// Statistika xizmati: server funksiyalari (analytics_*, list_mistakes) javobini sahifalar ishlatadigan shaklga o'giradi.
// Barcha hisob-kitob serverda (supabase/migrations/...0009); bu yerda faqat o'girish va tavsiya matnlari.
import { SECTIONS } from '../config/sections.js';
import { getClient } from './supabase.js';

const DEFAULT_TZ = 'Asia/Tashkent';
const num = (v) => (v == null ? null : Number(v));
const pad = (n) => String(n).padStart(2, '0');
export const shortDate = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${pad(d.getDate())}.${pad(d.getMonth() + 1)}`; };
const shortOf = (slug) => SECTIONS.find((s) => s.slug === slug)?.short ?? slug;

export const emptySection = () => ({ totalTests: 0, attempts: 0, avgScore: null, accuracy: null, topicsDone: 0, topicsTotal: 0 });
export const emptyOverview = () => ({
  totalTests: 0, attempts: 0, avgScore: null, accuracy: null, totalSeconds: 0,
  recent: [], trend: [], recommendations: [],
  bySection: Object.fromEntries(SECTIONS.map((s) => [s.slug, emptySection()])),
});

// "Davom ettirish tavsiyalari": tugallanmagan urinish, zaif mavzular, hali boshlanmagan bo'limlar (eng ko'pi bilan 5 ta)
export function buildRecommendations(j) {
  const recs = [];
  for (const a of j.active_attempts ?? []) {
    recs.push({ title: `Davom ettiring: ${a.test_title}`, text: `${shortOf(a.section_slug)} \u00b7 tugallanmagan urinish`, href: `#/attempt/${a.attempt_id}` });
  }
  for (const w of j.weak_topics ?? []) {
    recs.push({ title: `Takrorlang: ${w.topic_title}`, text: `${shortOf(w.section_slug)} \u00b7 aniqlik ${Math.round(Number(w.accuracy_percent))}% (${w.answered} ta javob)`, href: `#/section/${w.section_slug}/mistakes` });
  }
  for (const s of SECTIONS) {
    const b = j.by_section?.[s.slug];
    if (b && b.attempts === 0 && b.total_tests > 0) recs.push({ title: `${s.short} bo\u2018limini boshlang`, text: 'Hali test ishlanmagan', href: `#/section/${s.slug}/tests` });
  }
  return recs.slice(0, 5);
}

export function mapOverview(j) {
  const sec = (slug) => {
    const s = j.by_section?.[slug];
    return s ? { totalTests: s.total_tests, attempts: s.attempts, avgScore: num(s.avg_score_percent), accuracy: num(s.accuracy_percent), topicsDone: s.topics_practiced, topicsTotal: s.topics_total } : emptySection();
  };
  return {
    totalTests: j.totals.available_tests, attempts: j.totals.attempts,
    avgScore: num(j.totals.avg_score_percent), accuracy: num(j.totals.accuracy_percent), totalSeconds: j.totals.total_seconds,
    recent: j.recent.map((r) => ({ attemptId: r.attempt_id, title: r.title, sectionSlug: r.section_slug, scorePercent: num(r.accuracy_percent), finishedAt: r.finished_at })),
    trend: j.trend.map((p, i) => ({ label: shortDate(p.finished_at) || String(i + 1), value: num(p.accuracy_percent) })),
    recommendations: buildRecommendations(j),
    bySection: Object.fromEntries(SECTIONS.map((s) => [s.slug, sec(s.slug)])),
  };
}

const browserTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TZ; } catch { return DEFAULT_TZ; } };

export function createStatsApi(getC = getClient) {
  const rpc = async (name, args = {}) => {
    const { data, error } = await (await getC()).rpc(name, args);
    if (error) throw error;
    return data;
  };
  return {
    async getOverview() { return mapOverview(await rpc('analytics_overview')); },
    getSectionAnalytics: (slug) => rpc('analytics_section', { p_section: slug }),
    async getProgress(slug, period = 'day', limit = 14, tz = browserTz()) {
      const call = (z) => rpc('analytics_progress', { p_section: slug, p_period: period, p_limit: limit, p_tz: z });
      try { return await call(tz); }
      catch (err) {   // brauzer bergan vaqt zonasi bazada tanilmasa, standart zonaga qaytamiz
        if (tz !== DEFAULT_TZ && /geo:bad_request/.test(String(err?.message))) return call(DEFAULT_TZ);
        throw err;
      }
    },
    listMistakes: (slug, { includeResolved = false, limit = 10, offset = 0 } = {}) =>
      rpc('list_mistakes', { p_section: slug, p_include_resolved: includeResolved, p_limit: limit, p_offset: offset }),
  };
}
export const statsApi = createStatsApi();
export const getOverview = () => statsApi.getOverview();
