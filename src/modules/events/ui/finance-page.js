import { renderShell, icon } from '../../../app/layout.js';
import { listEvents } from '../infrastructure/events-repository.js';
import { loadEventsFinanceSummary } from '../application/event-finance-summary.js';
import { escapeHtml, qs, qsa, setView } from '../../../shared/utils/dom.js';
import { formatDate } from '../../../shared/utils/date.js';
import { formatMoney } from '../../../shared/utils/money.js';

function totals(summaries) {
  return summaries.reduce(
    (acc, item) => {
      acc.purchased += item.totalPurchased;
      acc.consumed += item.totalConsumed;
      acc.simulated += item.totalSimulatedPaid;
      acc.itemCredits += item.totalItemCredits;
      acc.pending += item.pending;
      acc.result += item.result.currentResult;
      acc.participants += item.participants.length;
      acc.closed += item.pending <= 0 ? 1 : 0;
      return acc;
    },
    { purchased: 0, consumed: 0, simulated: 0, itemCredits: 0, pending: 0, result: 0, participants: 0, closed: 0 }
  );
}

function paymentStatus(summary) {
  if (summary.pending <= 0) return ['Quitado', 'badge-green'];
  if (summary.totalSimulatedPaid > 0 || summary.totalItemCredits > 0) return ['Parcial', 'badge-amber'];
  return ['Em aberto', 'badge-red'];
}

export async function renderFinancePage() {
  const events = await listEvents();
  const summaries = await loadEventsFinanceSummary(events);
  const total = totals(summaries);
  const collectionPercent = total.consumed > 0 ? Math.round(((total.simulated + total.itemCredits) / total.consumed) * 100) : 0;
  const selected = [...summaries].sort((a, b) => b.pending - a.pending).find((summary) => summary.pending > 0) ?? summaries[0];

  setView(
    renderShell({
      title: 'Financeiro',
      subtitle: 'Controle cobranças, baixas e eventos que pedem acerto.',
      actions: '<span class="badge">Financeiro</span>',
      content: `
        <div class="finance-screen">
          <section class="panel panel-pad finance-overview">
            <div class="finance-overview__heading">
              <div><span class="panel-kicker">Visão consolidada</span><h2 class="title-sm">Saldo em cobrança</h2></div>
              <strong class="${total.pending > 0 ? 'status-negative' : 'status-positive'}">${formatMoney(total.pending)}</strong>
            </div>
            <div class="finance-ledger" aria-label="Composição do saldo financeiro">
              <div><span>Total devido</span><strong>${formatMoney(total.consumed)}</strong></div><i>−</i>
              <div><span>Pagamentos</span><strong class="status-positive">${formatMoney(total.simulated)}</strong></div><i>−</i>
              <div><span>Abatimentos</span><strong class="status-positive">${formatMoney(total.itemCredits)}</strong></div><i>=</i>
              <div class="finance-ledger__open"><span>Em aberto</span><strong class="${total.pending > 0 ? 'status-negative' : 'status-positive'}">${formatMoney(total.pending)}</strong></div>
            </div>
            <div class="finance-overview__insights">
              <div><span>Arrecadação</span><strong>${collectionPercent}%</strong><div class="progress-line"><span class="${collectionPercent >= 100 ? 'percentage-100' : collectionPercent >= 70 ? 'percentage-70' : collectionPercent >= 40 ? 'percentage-40' : 'percentage-10'}"></span></div></div>
              <div><span>Eventos quitados</span><strong>${total.closed} de ${summaries.length}</strong></div>
              <div><span>Participantes</span><strong>${total.participants}</strong></div>
            </div>
          </section>

          <section class="finance-page-grid">
          <div class="panel finance-table-card">
            <div class="panel-header finance-table-card__header">
              <div><span class="panel-kicker">Eventos</span><h2 class="title-sm">Cobranças por evento</h2></div>
              <div class="table-toolbar">
                <label class="search-field">
                  ${icon('search')}
                  <input class="input" id="finance-search" type="search" placeholder="Buscar evento ou categoria" />
                </label>
                <span class="badge">${summaries.length} eventos</span>
              </div>
            </div>

            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Evento</th>
                    <th>Valor devido</th>
                    <th>Valor pago</th>
                    <th>Abatimento por itens</th>
                    <th>Em aberto</th>
                    <th>Status</th>
                    <th>Ação</th>
                  </tr>
                </thead>
                <tbody>
                  ${summaries
                    .map((summary) => {
                      const [label, klass] = paymentStatus(summary);
                      return `
                        <tr data-finance-row data-search="${escapeHtml(`${summary.event.name} ${summary.event.category}`.toLowerCase())}">
                          <td>
                            <span class="user-chip">
                              <span class="avatar">${escapeHtml(summary.event.name.slice(0, 2).toUpperCase())}</span>
                              <span>${escapeHtml(summary.event.name)}<br /><small class="muted">${escapeHtml(summary.event.category)}</small></span>
                            </span>
                          </td>
                          <td>${formatMoney(summary.totalConsumed)}</td>
                          <td class="status-positive">${formatMoney(summary.totalSimulatedPaid)}</td>
                          <td class="status-positive">${formatMoney(summary.totalItemCredits)}</td>
                          <td class="${summary.pending > 0 ? 'status-negative' : 'status-positive'}">${formatMoney(summary.pending)}</td>
                          <td><span class="badge ${klass}">${label}</span></td>
                          <td><a class="btn btn-ghost btn-sm" href="/events/${summary.event.id}?tab=acerto" data-route>Abrir</a></td>
                        </tr>
                      `;
                    })
                    .join('') || '<tr><td colspan="7"><div class="empty">Nenhum evento cadastrado.</div></td></tr>'}
                </tbody>
              </table>
            </div>

            <div class="table-footer">
              <span data-finance-count>${summaries.length} eventos exibidos</span>
            </div>
          </div>

          <aside class="panel panel-pad stack finance-drawer">
            <span class="panel-kicker">Prioridade de acerto</span>
            <h2 class="title-sm">${selected ? escapeHtml(selected.event.name) : 'Nenhum evento pendente'}</h2>
            <p class="muted">${selected ? `${escapeHtml(selected.event.category)} · ${formatDate(selected.event.event_date)}` : 'Cadastre um evento para acompanhar pagamentos.'}</p>
            <strong class="finance-priority-amount ${selected?.pending > 0 ? 'status-negative' : 'status-positive'}">${selected ? formatMoney(selected.pending) : formatMoney(0)}</strong>
            <span class="muted">valor em aberto</span>
            <div class="finance-priority-facts">
              <span><small>Arrecadado</small><strong>${selected ? (selected.totalConsumed > 0 ? Math.round(((selected.totalSimulatedPaid + selected.totalItemCredits) / selected.totalConsumed) * 100) : 0) : 0}%</strong></span>
              <span><small>Participantes</small><strong>${selected?.participants.length || 0}</strong></span>
              <span><small>Compras</small><strong>${selected?.purchases.length || 0}</strong></span>
            </div>
            <a class="btn btn-primary" href="${selected ? `/events/${selected.event.id}?tab=acerto` : '/events'}" data-route>Abrir acerto do evento</a>
            <p class="muted">Os pagamentos são registrados dentro do evento selecionado.</p>
          </aside>
          </section>
        </div>
      `
    })
  );

  const search = qs('#finance-search');
  const rows = qsa('[data-finance-row]');
  const count = qs('[data-finance-count]');
  search?.addEventListener('input', () => {
    const term = search.value.trim().toLowerCase();
    let visible = 0;
    rows.forEach((row) => {
      const matches = !term || row.dataset.search.includes(term);
      row.hidden = !matches;
      if (matches) visible += 1;
    });
    if (count) count.textContent = `${visible} eventos exibidos`;
  });
}
