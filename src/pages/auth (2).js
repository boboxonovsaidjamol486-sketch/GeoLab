import { getClient } from './supabase.js';

const redirectTo = () => location.origin + location.pathname;
const must = ({ data, error }) => { if (error) throw error; return data; };

export const isGuest = (user) => !!user?.is_anonymous;

export const displayName = (user) =>
  user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Foydalanuvchi';

export async function signUp({ email, password, fullName }) {
  const c = await getClient();
  const data = must(await c.auth.signUp({
    email: email.trim(), password,
    options: { data: { full_name: fullName.trim() }, emailRedirectTo: redirectTo() },
  }));
  return { needsConfirmation: !data.session };
}
export async function signIn({ email, password }) {
  const c = await getClient();
  return must(await c.auth.signInWithPassword({ email: email.trim(), password }));
}
// Mehmon: Supabase "anonymous sign-in". Oddiy `authenticated` foydalanuvchi (RLS o'zgarmaydi), faqat pochta/parolsiz.
export async function signInAsGuest() {
  const c = await getClient();
  return must(await c.auth.signInAnonymously({ options: { data: { full_name: 'Mehmon' } } }));
}
export async function signOut() { must({ error: (await (await getClient()).auth.signOut()).error }); }
export async function requestPasswordReset(email) {
  const c = await getClient();
  must(await c.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirectTo() }));
}
export async function updatePassword(password) {
  const c = await getClient();
  must(await c.auth.updateUser({ password }));
}
export async function updateProfile({ fullName }) {
  const c = await getClient();
  must(await c.auth.updateUser({ data: { full_name: fullName.trim() } }));
}
export async function getSession() {
  const c = await getClient();
  return must(await c.auth.getSession()).session;
}
export async function onAuthChange(cb) {
  const c = await getClient();
  c.auth.onAuthStateChange((event, session) => cb(event, session));
}
