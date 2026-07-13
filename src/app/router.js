import { escapeHtml, setView } from '../shared/utils/dom.js';
import { getCurrentUser } from '../modules/auth/infrastructure/auth-repository.js';
import { renderLoginPage } from '../modules/auth/ui/login-page.js';
import { renderDashboardPage } from '../modules/events/ui/dashboard-page.js';
import { renderEventsPage } from '../modules/events/ui/events-page.js';
import { renderEventFormPage } from '../modules/events/ui/event-form-page.js';
import { renderEventDetailsPage } from '../modules/events/ui/event-details-page.js';
import { renderFinancePage } from '../modules/events/ui/finance-page.js';
import { renderHistoryPage } from '../modules/events/ui/history-page.js';
import { setSessionUser } from './session.js';

export async function renderRoute() {
  try {
    const path = window.location.pathname;
    const user = await getCurrentUser();
    setSessionUser(user);

    if (path === '/login') {
      await renderLoginPage();
      return;
    }

    if (!user) {
      window.history.replaceState({}, '', '/login');
      await renderLoginPage();
      return;
    }

    if (path === '/' || path === '/dashboard') {
      await renderDashboardPage();
      return;
    }

    if (path === '/events') {
      await renderEventsPage();
      return;
    }

    if (path === '/finance') {
      await renderFinancePage();
      return;
    }

    if (path === '/events/new') {
      await renderEventFormPage();
      return;
    }

    if (path === '/history') {
      await renderHistoryPage();
      return;
    }

    const legacyCloseMatch = path.match(/^\/events\/([^/]+)\/close$/);
    if (legacyCloseMatch) {
      window.history.replaceState({}, '', `/events/${legacyCloseMatch[1]}?tab=fechamento`);
      await renderEventDetailsPage(legacyCloseMatch[1]);
      return;
    }

    const eventMatch = path.match(/^\/events\/([^/]+)$/);
    if (eventMatch) {
      await renderEventDetailsPage(eventMatch[1]);
      return;
    }

    setView('<div class="empty">Tela não encontrada.</div>');
  } catch (error) {
    console.error(error);
    setView(`<div class="empty">Não foi possível carregar esta tela.<br /><small>${escapeHtml(error.message)}</small></div>`);
  }
}
