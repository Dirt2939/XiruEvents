import { renderShell, icon } from '../../../app/layout.js';
import { listEvents } from '../infrastructure/events-repository.js';
import { loadEventsFinanceSummary } from '../application/event-finance-summary.js';
import { escapeHtml, setView } from '../../../shared/utils/dom.js';
import { formatDate } from '../../../shared/utils/date.js';
import { formatMoney } from '../../../shared/utils/money.js';

const thumbs = [
  '/src/shared/assets/mockup-derived/history-gala.png',
  '/src/shared/assets/mockup-derived/history-convencao.png',
  '/src/shared/assets/mockup-derived/history-casamento.png'
];

function total(summaries, getter) {
  return summaries.reduce((sum, summary) => sum + getter(summary), 0);
}

function finalBalance(summary) {
  return summary.totalSimulatedPaid - summary.totalPurchased;
}

function monthLabel(date) {
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date(date)).toUpperCase();
}

function groupByMonth(summaries) {
  return summaries.reduce((groups, summary) => {
    const label = monthLabel(summary.event.event_date);
    const current = groups.get(label) || [];
    current.push(summary);
    groups.set(label, current);
    return groups;
  }, new Map());
}

function categoryClass(category) {
  const normalized = String(category || '').toLowerCase();
  if (normalized.includes('casamento')) return 'history-tag-green';
  if (normalized.includes('corporativo') || normalized.includes('convenção')) return 'history-tag-amber';
  if (normalized.includes('show') || normalized.includes('entretenimento')) return 'history-tag-blue';
  return 'history-tag-purple';
}

function categorySummary(summaries) {
  const counts = summaries.reduce((acc, summary) => {
    const category = summary.event.category || 'Outros';
    acc.set(category, (acc.get(category) || 0) + 1);
    return acc;
  }, new Map());

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([category, count]) => ({ category, count, percent: summaries.length ? Math.round((count / summaries.length) * 100) : 0 }));
}

function historyRows(summaries) {
  const groups = groupByMonth(summaries);
  let thumbIndex = 0;

  return [...groups.entries()]
    .map(
      ([month, items]) => `
        <div class="history-month">
          <div class="history-month-label">${month}</div>
          <div class="history-month-items">
            ${items
              .map((summary) => {
                const balance = finalBalance(summary);
                const thumb = thumbs[thumbIndex++ % thumbs.length];
                return `
                  <article class="history-card">
                    <div class="history-event-cell">
                      <img class="history-thumb" src="${thumb}" alt="Ambientação do evento ${escapeHtml(summary.event.name)}" />
                      <div class="stack-sm">
                        <h2 class="title-sm">${escapeHtml(summary.event.name)}</h2>
                        <span class="history-tag ${categoryClass(summary.event.category)}">${escapeHtml(summary.event.category || 'Evento')}</span>
                        <p class="history-meta">
                          <span>${icon('events')}${formatDate(summary.event.event_date)}</span>
                          <span>${escapeHtml(summary.event.location || 'Local não informado')}</span>
                        </p>
                      </div>
                    </div>
                    <div class="history-stat">${icon('user')}<strong>${summary.participants.length}</strong><span>participantes</span></div>
                    <div class="history-stat"><strong>${formatMoney(summary.totalPurchased)}</strong><span>despesas</span></div>
                    <div class="history-stat"><strong class="${balance < 0 ? 'status-negative' : 'status-positive'}">${formatMoney(balance)}</strong><span>${balance < 0 ? 'saldo negativo' : 'saldo positivo'}</span></div>
                    <div class="history-pdf"><span class="pdf-icon">PDF</span><small>Disponível</small></div>
                    <a class="btn btn-secondary btn-sm history-open" href="/events/${summary.event.id}" data-route>Abrir histórico &rsaquo;</a>
                  </article>
                `;
              })
              .join('')}
          </div>
        </div>
      `
    )
    .join('');
}

function emptyHistory() {
  return `
    <div class="history-empty panel panel-pad">
      <span class="metric-icon">${icon('history')}</span>
      <h2 class="title-sm">Nenhum evento encerrado ainda</h2>
      <p class="muted">Quando um evento for fechado, ele aparecerá aqui com documentos, despesas e resultados finais.</p>
      <a class="btn btn-secondary" href="/events" data-route>Ver eventos ativos</a>
    </div>
  `;
}

export async function renderHistoryPage() {
  const closedEvents = (await listEvents())
    .filter((event) => event.status === 'closed')
    .sort((a, b) => new Date(b.event_date) - new Date(a.event_date));
  const summaries = await loadEventsFinanceSummary(closedEvents);
  const largest = [...summaries].sort((a, b) => b.totalPurchased - a.totalPurchased)[0];
  const categories = categorySummary(summaries);
  const totalExpenses = total(summaries, (summary) => summary.totalPurchased);
  const totalBalance = total(summaries, finalBalance);
  const totalParticipants = total(summaries, (summary) => summary.participants.length);

  setView(
    renderShell({
      title: 'Histórico de eventos',
      subtitle: 'Consulte eventos finalizados e acesse seus históricos, documentos e resultados financeiros.',
      actions: `<span class="badge">${icon('history')} Somente eventos encerrados</span>`,
      content: `
        <section class="history-layout">
          <div class="history-main stack">
            <div class="history-table-head">
              <span>Evento</span>
              <span>Participantes</span>
              <span>Despesas totais</span>
              <span>Saldo final</span>
              <span>PDF</span>
              <span>Ações</span>
            </div>

            ${summaries.length ? `<div class="history-timeline">${historyRows(summaries)}</div>` : emptyHistory()}
          </div>

          <aside class="history-aside stack">
            <section class="panel panel-pad stack history-year-card">
              <div class="split-row">
                <h2 class="title-sm">Resumo do histórico</h2>
                <span class="badge">${icon('events')}</span>
              </div>
              <div class="history-year-grid">
                <div class="history-year-stat">${icon('events')}<strong>${summaries.length}</strong><span>Eventos realizados</span></div>
                <div class="history-year-stat">${icon('finance')}<strong>${formatMoney(totalExpenses)}</strong><span>Total de despesas</span></div>
                <div class="history-year-stat">${icon('finance')}<strong>${formatMoney(totalBalance)}</strong><span>Saldo líquido total</span></div>
                <div class="history-year-stat">${icon('user')}<strong>${totalParticipants}</strong><span>Total de participantes</span></div>
              </div>
            </section>

            <section class="panel panel-pad stack">
              <h2 class="title-sm">Maior evento do ano</h2>
              ${
                largest
                  ? `<div class="history-feature">
                      <img class="history-thumb" src="${thumbs[0]}" alt="Ambientação do evento ${escapeHtml(largest.event.name)}" />
                      <div class="stack-sm">
                        <strong>${escapeHtml(largest.event.name)}</strong>
                        <span>${formatMoney(largest.totalPurchased)} em despesas</span>
                        <span>${largest.participants.length} participantes</span>
                        <span>${formatDate(largest.event.event_date)}</span>
                      </div>
                    </div>`
                  : '<p class="muted">Sem eventos encerrados neste período.</p>'
              }
            </section>

            <section class="panel panel-pad stack">
              <h2 class="title-sm">Categorias mais usadas</h2>
              <div class="history-category-panel">
                <div class="history-donut"></div>
                <div class="history-category-list">
                  ${
                    categories.length
                      ? categories.map((item, index) => `<span><i class="history-dot history-dot-${index}"></i>${escapeHtml(item.category)} <strong>${item.percent}%</strong></span>`).join('')
                      : '<span class="muted">Sem categorias registradas.</span>'
                  }
                </div>
              </div>
            </section>

            <section class="panel panel-pad history-archive-note">
              <span class="metric-icon">${icon('history')}</span>
              <p>Todos os eventos arquivados estão disponíveis para consulta, exportação de documentos e relatórios completos.</p>
            </section>
          </aside>
        </section>
      `
    })
  );
}
