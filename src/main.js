import { initTheme } from './modules/theme.js';
import { route, startRouter } from './modules/router.js';
import { Shell, AuthLayout } from './components/shell.js';
import { DashboardPage } from './pages/dashboard.js';
import { SectionPage, NotFoundPage, TABS } from './pages/section.js';
import { DesignSystemPage } from './pages/design-system.js';
import { ProfilePage } from './pages/profile.js';
import { AttemptPage } from './pages/attempt.js';
import { ResultPage } from './pages/result.js';
import { LoginPage, RegisterPage, ForgotPage, ResetPage } from './pages/auth.js';
import { ImportPage } from './pages/import.js';
import { SetupPage } from './pages/setup.js';
import { SECTIONS } from './config/sections.js';
import { isConfigured } from './config/env.js';
import * as auth from './services/auth.js';

initTheme();
const app = document.getElementById('app');

// Private (kirgan foydalanuvchi uchun)
route('/dashboard', DashboardPage);
route('/profile', ProfilePage);
route('/attempt/:id', AttemptPage);
route('/attempt/:id/result', ResultPage);
route('/import', ImportPage);
route('/design-system', DesignSystemPage);
SECTIONS.forEach((s) => {
  route(`/section/${s.slug}`, SectionPage);
  TABS.forEach((t) => route(`/section/${s.slug}/${t.id}`, SectionPage));
});
// Public (kirish sahifalari)
route('/login', LoginPage, { isPublic: true });
route('/register', RegisterPage, { isPublic: true });
route('/forgot', ForgotPage, { isPublic: true });
route('/reset-password', ResetPage, { isPublic: true });

if (!isConfigured()) app.replaceChildren(SetupPage());
else boot();

async function boot() {
  let recovery = false; // parol tiklash havolasidan kelgan holat
  let current = null;   // 'auth' | 'recovery' | 'app:<userId>': ortiqcha qayta chizishning oldini oladi
  let shell = null;

  function show(session) {
    const key = recovery ? 'recovery' : session ? `app:${session.user.id}` : 'auth';
    if (key === current) { shell?.setUser(session?.user); return; }
    current = key;
    if (key === 'app:' + session?.user.id) {
      shell = Shell({ user: session.user, onLogout: () => auth.signOut().catch(console.error) });
      app.replaceChildren(shell.root);
      startRouter(shell.main, NotFoundPage, '/dashboard', 'private');
    } else {
      shell = null;
      const layout = AuthLayout();
      app.replaceChildren(layout.root);
      if (key === 'recovery') location.hash = '#/reset-password';
      startRouter(layout.main, NotFoundPage, key === 'recovery' ? '/reset-password' : '/login', 'public');
    }
  }

  try {
    await auth.onAuthChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') recovery = true;
      else if (event === 'USER_UPDATED' && recovery) { recovery = false; location.hash = '#/dashboard'; }
      show(session);
    });
    show(await auth.getSession());
    if (location.search) history.replaceState(null, '', location.pathname + location.hash); // ?code=... ni tozalash
  } catch (err) {
    console.error(err);
    app.replaceChildren(SetupPage());
  }
}
