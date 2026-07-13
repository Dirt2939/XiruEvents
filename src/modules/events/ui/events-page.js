import { renderShell, icon } from '../../../app/layout.js';
import { listEvents } from '../infrastructure/events-repository.js';
import { loadEventsFinanceSummary } from '../application/event-finance-summary.js';
import { escapeHtml, qs, qsa, setView } from '../../../shared/utils/dom.js';
import { formatDate } from '../../../shared/utils/date.js';
import { formatMoney } from '../../../shared/utils/money.js';

const thumbs = [
  '/src/shared/assets/mockup-derived/event-churrasco.png',
  '/src/shared/assets/mockup-derived/event-casamento.png',
  '/src/shared/assets/mockup-derived/event-aniversario.png',
  '/src/shared/assets/mockup-derived/history-gala.png'
];

function totals(summaries) {
  return summaries.reduce(
    (acc, summary) => {
      acc.participants += summary.participants.length;
      acc.purchased += summary.totalPurchased;
      acc.consumed += summary.totalConsumed;
      acc.pending += summary.pending;
      return acc;
    },
    { participants: 0, purchased: 0, consumed: 0, pending: 0 }
  );
}

function statusBadge(status) {
  return status === 'closed'
    ? '<span class="badge">Encerrado</span>'
    : '<span class="badge badge-green">Evento ativo</span>';
}

export async function renderEventsPage() {
  const events = await listEvents();
  const summaries = await loadEventsFinanceSummary(events);
  const total = totals(summaries);
  const largest = [...summaries].sort((a, b) => b.totalConsumed - a.totalConsumed)[0];
  const categories = [...new Set(summaries.map((summary) => summary.event.category).filter(Boolean))].sort();

  setView(
    renderShell({
      title: 'Eventos',
      subtitle: 'Acompanhe eventos ativos, históricos e resultados financeiros.',
      actions: '<a class="btn btn-primary" href="/events/new" data-route>+ Novo evento</a>',
      content: `
        <section class="events-page-grid">
          <div class="stack">
            <div class="panel panel-pad">
              <div class="table-toolbar table-toolbar-plain">
                <label class="search-field">
                  ${icon('search')}
                  <input class="input" id="events-search" type="search" placeholder="Buscar evento, categoria ou local" />
                </label>
                <select class="select select-sm" id="events-category" aria-label="Categoria">
                  <option value="">Todas as categorias</option>
                  ${categories.map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join('')}
                </select>
                <select class="select select-sm" id="events-status" aria-label="Status">
                  <option value="">Todos os status</option>
                  <option value="open">Eventos ativos</option>
                  <option value="closed">Encerrados</option>
                </select>
              </div>
            </div>

            <div class="events-list">
              ${
                summaries
                  .map(
                    (summary, index) => `
                      <a class="event-list-card" href="/events/${summary.event.id}" data-route data-event-card data-search="${escapeHtml(`${summary.event.name} ${summary.event.category} ${summary.event.location || ''}`.toLowerCase())}" data-category="${escapeHtml(summary.event.category)}" data-status="${summary.event.status}">
                        <img src="${thumbs[index % thumbs.length]}" alt="Ambientação do evento ${escapeHtml(summary.event.name)}" />
                        <div class="stack-sm">
                          <div class="split-row">
                            <h2 class="event-card-title">${escapeHtml(summary.event.name)}</h2>
                            ${statusBadge(summary.event.status)}
                          </div>
                          <p class="muted">${escapeHtml(summary.event.category)} · ${formatDate(summary.event.event_date)} · ${escapeHtml(summary.event.location || 'Local não informado')}</p>
                        </div>
                        <div class="event-list-card__stats">
                          <div class="event-list-card__stat">
                            <strong>${summary.participants.length}</strong>
                            <span>participantes</span>
                          </div>
                          <div class="event-list-card__stat">
                            <strong>${formatMoney(summary.totalConsumed)}</strong>
                            <span>despesas</span>
                          </div>
                          <div class="event-list-card__stat">
                            <strong class="${summary.pending > 0 ? 'status-negative' : 'status-positive'}">${formatMoney(summary.pending)}</strong>
                            <span>em aberto</span>
                          </div>
                          <div class="event-list-card__stat">
                            <strong>PDF</strong>
                            <span>Disponível</span>
                          </div>
                        </div>
                        <span class="btn btn-secondary btn-sm">Abrir evento</span>
                      </a>
                    `
                  )
                  .join('') || '<div class="empty">Nenhum evento encontrado.</div>'
              }
              <div class="empty" data-events-empty hidden>Nenhum evento corresponde aos filtros.</div>
            </div>
          </div>

          <aside class="stack">
            <section class="panel panel-pad stack">
              <h2 class="title-sm">Visão geral</h2>
              <div class="summary-grid-2">
                <div class="finance-chip"><span>Eventos</span><strong>${summaries.length}</strong></div>
                <div class="finance-chip"><span>Despesas</span><strong>${formatMoney(total.consumed)}</strong></div>
                <div class="finance-chip"><span>Total em aberto</span><strong class="${total.pending > 0 ? 'status-negative' : 'status-positive'}">${formatMoney(total.pending)}</strong></div>
                <div class="finance-chip"><span>Participantes</span><strong>${total.participants}</strong></div>
              </div>
            </section>

            <section class="panel panel-pad stack">
              <h2 class="title-sm">Maior evento</h2>
              ${
                largest
                  ? `<img class="history-thumb" src="${thumbs[0]}" alt="Ambientação do evento ${escapeHtml(largest.event.name)}" />
                    <div>
                      <strong>${escapeHtml(largest.event.name)}</strong>
                      <p class="muted">${formatMoney(largest.totalConsumed)} em despesas</p>
                      <p class="muted">${largest.participants.length} participantes</p>
                    </div>`
                  : '<p class="muted">Sem eventos cadastrados.</p>'
              }
            </section>

            <section class="panel panel-pad stack">
              <h2 class="title-sm">Próximos fechamentos</h2>
              <div class="action-list">
                ${summaries
                  .filter((summary) => summary.event.status !== 'closed')
                  .slice(0, 4)
                  .map(
                    (summary) => `
                      <a class="action-item" href="/events/${summary.event.id}?tab=fechamento" data-route>
                        <span>
                          <strong>${escapeHtml(summary.event.name)}</strong>
                          <small>Fechamento previsto</small>
                        </span>
                        <span>${formatDate(summary.event.event_date)}</span>
                      </a>
                    `
                  )
                  .join('') || '<div class="action-item"><span><strong>Nenhum fechamento</strong><small>Sem eventos ativos.</small></span></div>'}
              </div>
            </section>
          </aside>
        </section>
      `
    })
  );

  const search = qs('#events-search');
  const category = qs('#events-category');
  const status = qs('#events-status');
  const cards = qsa('[data-event-card]');
  const empty = qs('[data-events-empty]');

  function filterEvents() {
    const term = search.value.trim().toLowerCase();
    let visible = 0;
    cards.forEach((card) => {
      const matches = (!term || card.dataset.search.includes(term))
        && (!category.value || card.dataset.category === category.value)
        && (!status.value || card.dataset.status === status.value);
      card.hidden = !matches;
      if (matches) visible += 1;
    });
    if (empty) empty.hidden = visible > 0;
  }

  search?.addEventListener('input', filterEvents);
  category?.addEventListener('change', filterEvents);
  status?.addEventListener('change', filterEvents);
}
