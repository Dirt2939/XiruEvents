import { renderShell, icon } from '../../../app/layout.js';
import { listEvents } from '../infrastructure/events-repository.js';
import { loadEventsFinanceSummary } from '../application/event-finance-summary.js';
import { escapeHtml, percentageClass, setView } from '../../../shared/utils/dom.js';
import { formatDate } from '../../../shared/utils/date.js';
import { formatMoney } from '../../../shared/utils/money.js';
import { getSessionUser } from '../../../app/session.js';

function totals(summaries) {
  return summaries.reduce(
    (acc, item) => {
      acc.due += item.totalConsumed;
      acc.paid += item.totalRegisteredPaid;
      acc.itemCredits += item.totalItemCredits;
      acc.pending += item.pending;
      acc.participants += item.participants.length;
      acc.confirmedParticipants += item.participants.filter((participant) => participant.status !== 'pending').length;
      acc.purchases += item.purchases.length;
      return acc;
    },
    { due: 0, paid: 0, itemCredits: 0, pending: 0, participants: 0, confirmedParticipants: 0, purchases: 0 }
  );
}

function collectionPercent(summary) {
  return summary.totalConsumed > 0
    ? Math.min(100, Math.round(((summary.totalRegisteredPaid + summary.totalItemCredits) / summary.totalConsumed) * 100))
    : 0;
}

export async function renderDashboardPage() {
  const user = getSessionUser();
  const firstName = (user?.user_metadata?.name || user?.name || 'Organizador').split(/\s+/)[0];
  const events = await listEvents();
  const openEvents = events.filter((event) => event.status !== 'closed');
  const summaries = (await loadEventsFinanceSummary(openEvents))
    .sort((a, b) => new Date(a.event.event_date) - new Date(b.event.event_date));
  const total = totals(summaries);
  const overallCollection = total.due > 0 ? Math.round(((total.paid + total.itemCredits) / total.due) * 100) : 0;
  const nextEvent = summaries[0];
  const priorities = [...summaries].sort((a, b) => b.pending - a.pending).slice(0, 3);

  setView(
    renderShell({
      title: 'Dashboard',
      subtitle: `Acompanhe o que pede atenção nos eventos de ${escapeHtml(firstName)}.`,
      actions: '<a class="btn btn-primary" href="/events/new" data-route>+ Novo evento</a>',
      content: `
        <div class="dashboard-screen">
          <section class="dashboard-metrics" aria-label="Indicadores do portfólio">
            <article class="panel dashboard-compact-metric"><span>${icon('events')} Eventos ativos</span><strong>${summaries.length}</strong><small>${events.filter((event) => event.status === 'closed').length} encerrados</small></article>
            <article class="panel dashboard-compact-metric"><span>${icon('events')} Próximo evento</span><strong class="dashboard-date">${nextEvent ? formatDate(nextEvent.event.event_date) : '—'}</strong><small>${nextEvent ? escapeHtml(nextEvent.event.name) : 'Nenhum agendado'}</small></article>
            <article class="panel dashboard-compact-metric"><span>${icon('user')} Confirmados</span><strong>${total.confirmedParticipants}</strong><small>de ${total.participants} participantes</small></article>
            <article class="panel dashboard-compact-metric"><span>${icon('finance')} Compras</span><strong>${total.purchases}</strong><small>lançadas nos eventos ativos</small></article>
            <article class="panel dashboard-compact-metric dashboard-collection"><span>${icon('finance')} Arrecadação</span><strong>${overallCollection}%</strong><div class="progress-line"><span class="${percentageClass(overallCollection)}"></span></div></article>
            <article class="panel dashboard-compact-metric"><span>${icon('finance')} Em aberto</span><strong class="${total.pending > 0 ? 'status-negative' : 'status-positive'}">${formatMoney(total.pending)}</strong><small>${formatMoney(total.paid)} já recebidos</small></article>
          </section>

          <section class="dashboard-operations">
          <section class="panel dashboard-portfolio">
            <div class="panel-header">
              <div>
                <span class="panel-kicker">Portfólio ativo</span>
                <h2 class="title-sm">Eventos e arrecadação</h2>
              </div>
              <a class="btn btn-ghost btn-sm" href="/events" data-route>Gerenciar eventos</a>
            </div>
            <div class="table-wrap">
              <table class="table dashboard-event-table">
                <thead><tr><th>Evento</th><th>Data</th><th>Pessoas</th><th>Arrecadação</th><th>Em aberto</th><th></th></tr></thead>
                <tbody>
                  ${summaries.map((summary) => {
                    const percent = collectionPercent(summary);
                    return `
                      <tr>
                        <td><strong>${escapeHtml(summary.event.name)}</strong><br /><small class="muted">${escapeHtml(summary.event.category)}</small></td>
                        <td>${formatDate(summary.event.event_date)}</td>
                        <td>${summary.participants.length}</td>
                        <td><div class="table-progress"><span>${percent}%</span><div class="progress-line"><i class="${percentageClass(percent)}"></i></div></div></td>
                        <td class="${summary.pending > 0 ? 'status-negative' : 'status-positive'}">${formatMoney(summary.pending)}</td>
                        <td><a class="btn btn-ghost btn-sm" href="/events/${summary.event.id}" data-route>Abrir</a></td>
                      </tr>
                    `;
                  }).join('') || '<tr><td colspan="6"><div class="empty">Nenhum evento ativo.</div></td></tr>'}
                </tbody>
              </table>
            </div>
          </section>

          <aside class="dashboard-side stack">
            <section class="panel panel-pad stack dashboard-next-event">
              <span class="panel-kicker">Próxima ação</span>
              ${nextEvent
                ? `<div><h2 class="title-md">${escapeHtml(nextEvent.event.name)}</h2><p class="muted">${formatDate(nextEvent.event.event_date)} · ${escapeHtml(nextEvent.event.location || 'Local a definir')}</p></div>
                   <div class="dashboard-next-event__facts"><span><small>Participantes</small><strong>${nextEvent.participants.length}</strong></span><span><small>Arrecadação</small><strong>${collectionPercent(nextEvent)}%</strong></span><span><small>Em aberto</small><strong class="status-negative">${formatMoney(nextEvent.pending)}</strong></span></div>
                   <a class="btn btn-secondary" href="/events/${nextEvent.event.id}" data-route>Abrir evento</a>`
                : '<div class="empty">Nenhum evento ativo.</div>'}
            </section>

            <section class="panel panel-pad stack dashboard-priorities">
              <div>
                <span class="panel-kicker">Prioridades financeiras</span>
                <h2 class="title-sm">Pendências que pedem ação</h2>
              </div>
              <div class="priority-list">
                ${priorities.map((summary) => `
                  <a href="/events/${summary.event.id}?tab=acerto" data-route>
                    <span><strong>${escapeHtml(summary.event.name)}</strong><small>${collectionPercent(summary)}% arrecadado</small></span>
                    <strong class="${summary.pending > 0 ? 'status-negative' : 'status-positive'}">${formatMoney(summary.pending)}</strong>
                  </a>
                `).join('') || '<p class="muted">Nenhuma pendência financeira.</p>'}
              </div>
              <a class="btn btn-ghost" href="/finance" data-route>Abrir financeiro</a>
            </section>
          </aside>
          </section>
        </div>
      `
    })
  );
}
