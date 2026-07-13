import { env, hasSupabaseConfig } from '../shared/config/env.js';
import { getSessionUser } from './session.js';
import { escapeHtml } from '../shared/utils/dom.js';

function isActive(path, target) {
  if (target === '/events') return path === '/events' || (path.startsWith('/events/') && path !== '/events/new');
  return path === target;
}

export function icon(name) {
  const icons = {
    dashboard: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 11.5 12 4l8 7.5"/><path d="M6.5 10.5V20h11v-9.5"/></svg>',
    events: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/></svg>',
    finance: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="6" width="16" height="12" rx="2"/><path d="M4 10h16M8 15h3"/></svg>',
    plus: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg>',
    history: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v6h6"/><path d="M12 7v5l3 2"/></svg>',
    user: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
    search: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg>',
    bell: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>',
    settings: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.8 1.8 0 0 0 .36 1.98l.05.05a2 2 0 0 1-2.83 2.83l-.05-.05a1.8 1.8 0 0 0-1.98-.36 1.8 1.8 0 0 0-1.1 1.65V21a2 2 0 0 1-4 0v-.08a1.8 1.8 0 0 0-1.1-1.65 1.8 1.8 0 0 0-1.98.36l-.05.05a2 2 0 0 1-2.83-2.83l.05-.05A1.8 1.8 0 0 0 4.6 15a1.8 1.8 0 0 0-1.65-1.1H3a2 2 0 0 1 0-4h.08A1.8 1.8 0 0 0 4.73 8.8a1.8 1.8 0 0 0-.36-1.98l-.05-.05a2 2 0 1 1 2.83-2.83l.05.05a1.8 1.8 0 0 0 1.98.36A1.8 1.8 0 0 0 10.3 2.7V2.6a2 2 0 1 1 4 0v.08a1.8 1.8 0 0 0 1.1 1.65 1.8 1.8 0 0 0 1.98-.36l.05-.05a2 2 0 0 1 2.83 2.83l-.05.05a1.8 1.8 0 0 0-.36 1.98c.28.67.94 1.1 1.65 1.1H21a2 2 0 0 1 0 4h-.08A1.8 1.8 0 0 0 19.4 15Z"/></svg>',
    logout: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M10 5H5v14h5"/><path d="M14 8l4 4-4 4M8 12h10"/></svg>'
  };
  return icons[name] ?? icons.dashboard;
}

function navLink(path, item) {
  const [iconName, label, href, hint] = item;
  const active = isActive(path, href);
  return `
    <a class="nav-link ${active ? 'active' : ''}" href="${href}" data-route ${active ? 'aria-current="page"' : ''}>
      <span class="nav-icon">${icon(iconName)}</span>
      <span>${label}</span>
      <small>${hint}</small>
    </a>
  `;
}

export function renderShell({ title, subtitle, actions = '', content, heading = true, flush = false, sidebarContext = [] }) {
  const path = window.location.pathname;
  const user = getSessionUser();
  const userName = user?.user_metadata?.name || user?.name || user?.email?.split('@')[0] || 'Organizador';
  const userEmail = user?.email || '';
  const userInitials = userName.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');
  const previewNotice = hasSupabaseConfig()
    ? ''
    : '<div class="alert alert-info">Preview visual ativo. Configure o Supabase no .env para persistência real.</div>';

  const groups = [
    {
      label: 'Menu',
      items: [
        ['dashboard', 'Dashboard', '/dashboard', 'Visão geral'],
        ['events', 'Eventos', '/events', 'Todos os eventos'],
        ['finance', 'Financeiro', '/finance', 'Saldos e pagamentos'],
        ['history', 'Histórico', '/history', 'Encerrados']
      ]
    }
  ];

  return `
    <div class="app-shell">
      <aside class="sidebar" aria-label="Navegação principal">
        <a class="brand-mark brand-mark--stacked" href="/dashboard" data-route>
          <span class="brand-logo-crop">
            <img class="brand-logo-source" src="/src/shared/assets/xiru-events-logo.svg" alt="Xiru Events" />
            <img class="brand-logo-symbol-overlay" src="/src/shared/assets/xiru-events-symbol.svg" alt="" aria-hidden="true" />
          </span>
        </a>

        <nav class="nav">
          ${groups
            .map(
              (group) => `
                <div class="nav-group">
                  <div class="nav-label">${group.label}</div>
                  ${group.items.map((item) => navLink(path, item)).join('')}
                </div>
              `
            )
            .join('')}
        </nav>

        ${sidebarContext.length
          ? `<div class="sidebar-context" aria-label="Localização atual">
              <span>Você está em</span>
              <div>${sidebarContext.map((item) => `<strong>${escapeHtml(item)}</strong>`).join('<i>/</i>')}</div>
            </div>`
          : ''}

        <div class="sidebar-footer">
          <div class="sidebar-account">
            <span class="avatar">${escapeHtml(userInitials)}</span>
            <span>
              <strong>${escapeHtml(userName)}</strong>
              <small>${escapeHtml(userEmail)}</small>
            </span>
          </div>
          <button class="sidebar-signout" type="button" data-signout>${icon('logout')}<span>Sair da conta</span></button>
          <div class="sidebar-copy">${env.appName} © ${new Date().getFullYear()}</div>
        </div>
      </aside>

      <main class="main" id="main-content">
        <header class="app-header">
          <label class="app-search">
            ${icon('search')}
            <input class="input" type="search" placeholder="Buscar eventos, clientes..." />
          </label>
          <div class="header-meta">
            <span class="user-chip"><span class="avatar">${escapeHtml(userInitials)}</span><span>${escapeHtml(userName)}</span></span>
          </div>
        </header>

        <div class="workspace ${flush ? 'flush' : ''}">
          ${previewNotice}
          ${
            heading
              ? `<div class="page-heading section-spacing">
                  <div class="page-heading__copy">
                    <h1 class="title-lg">${title}</h1>
                    <p class="muted">${subtitle}</p>
                  </div>
                  <div class="page-heading__actions">${actions}</div>
                </div>`
              : ''
          }
          ${content}
        </div>
      </main>
    </div>
  `;
}
