import { renderShell, icon } from '../../../app/layout.js';
import { closeEvent, getEvent } from '../infrastructure/events-repository.js';
import { addParticipant, listParticipants, updateParticipantStatus } from '../../participants/infrastructure/participants-repository.js';
import { addPurchase, listPurchaseConsumers, listPurchases } from '../../purchases/infrastructure/purchases-repository.js';
import { addItemToBring, listItemsToBring, updateItemToBringStatus } from '../../items-to-bring/infrastructure/items-to-bring-repository.js';
import { addPayment, listPayments } from '../../simulated-payments/infrastructure/simulated-payments-repository.js';
import { listConsumptionGroups, listConsumptionGroupMembers, saveConsumptionGroupMembers, createConsumptionGroup } from '../../consumption-groups/infrastructure/consumption-groups-repository.js';
import { getEventAdjustments, saveEventAdjustments } from '../infrastructure/event-adjustments-repository.js';
import { downloadEventPdf, eventPdfPreview } from '../application/event-pdf-generator.js';
import { calculateFinancialResult, calculateSettlement } from '../../settlements/domain/settlement-calculator.js';
import { calculateAppliedPayment, calculateOutstanding, calculatePaymentProgress, isPaymentSettled } from '../../settlements/domain/payment-progress.js';
import { escapeHtml, formData, percentageClass, qs, qsa, setView } from '../../../shared/utils/dom.js';
import { formatDate } from '../../../shared/utils/date.js';
import { formatMoney, fromCents, toCents } from '../../../shared/utils/money.js';

async function loadContext(eventId) {
  const [event, participants, purchases, purchaseConsumers, itemsToBring, payments, adjustments, groups, groupMembers] = await Promise.all([
    getEvent(eventId),
    listParticipants(eventId),
    listPurchases(eventId),
    listPurchaseConsumers(eventId),
    listItemsToBring(eventId),
    listPayments(eventId),
    getEventAdjustments(eventId),
    listConsumptionGroups(eventId),
    listConsumptionGroupMembers(eventId)
  ]);

  const baseSettlement = calculateSettlement({ participants, purchases, purchaseConsumers, payments, itemsToBring, divisionMethod: event.division_method });
  const settlement = calculateSettlement({ participants, purchases, purchaseConsumers, payments, itemsToBring, adjustments, divisionMethod: event.division_method });
  const progress = calculatePaymentProgress(settlement);
  const totalPurchased = baseSettlement.reduce((sum, row) => sum + row.paid, 0);
  const baseConsumed = baseSettlement.reduce((sum, row) => sum + row.due, 0);
  const totalConsumed = settlement.reduce((sum, row) => sum + row.due, 0);
  const totalPaid = progress.totalPaid;
  const totalRegisteredPaid = settlement.reduce((sum, row) => sum + row.simulatedPaid, 0);
  const pending = progress.pending;
  const result = calculateFinancialResult({ totalDue: baseConsumed, totalPaid, totalPurchased, adjustments });

  return { event, participants, purchases, purchaseConsumers, itemsToBring, payments, groups, groupMembers, adjustments, result, settlement, totalPurchased, baseConsumed, totalConsumed, totalPaid, totalRegisteredPaid, totalItemCredits: progress.totalItemCredits, pending, settledParticipants: progress.settledParticipants };
}

function expectedParticipants(event, participants) {
  const expected = Number(event.expected_participants || 0);
  return expected > 0 ? expected : participants.length;
}

function initials(name) {
  return String(name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

function participantOptions(participants) {
  return participants.map((participant) => `<option value="${participant.id}">${escapeHtml(participant.name)}</option>`).join('');
}

function participantChecks(participants) {
  return participants
    .map(
      (participant) => `
        <label class="notice split-row">
          <span>${escapeHtml(participant.name)}</span>
          <input class="row-check" type="checkbox" name="participantIds" value="${participant.id}" checked />
        </label>
      `
    )
    .join('');
}

function groupOptions(groups) {
  return [
    '<option value="all">Todos os participantes</option>',
    ...groups.map((group) => `<option value="${group.id}">${escapeHtml(group.name)}</option>`),
    '<option value="manual">Seleção manual</option>'
  ].join('');
}

function groupMemberIds(context, groupId) {
  if (groupId === 'all') return context.participants.map((participant) => participant.id);
  return context.groupMembers.filter((member) => member.group_id === groupId).map((member) => member.participant_id);
}

function groupMemberChecks(context, group) {
  const selected = new Set(groupMemberIds(context, group.id));
  return context.participants
    .map(
      (participant) => `
        <label class="group-member-row">
          <span class="user-chip"><span class="avatar">${escapeHtml(initials(participant.name))}</span>${escapeHtml(participant.name)}</span>
          <input class="row-check" type="checkbox" name="participantIds" value="${participant.id}" ${selected.has(participant.id) ? 'checked' : ''} />
        </label>
      `
    )
    .join('');
}

function tabs(eventId, active) {
  const items = [
    ['visao', 'Visão geral'],
    ['pessoas', 'Participantes'],
    ['compras', 'Compras'],
    ['consumos', 'Consumos'],
    ['financeiro', 'Pagamentos']
  ];

  return `
    <div class="tabs">
      ${items.map(([key, label]) => `<a class="tab ${active === key ? 'active' : ''}" href="/events/${eventId}?tab=${key}" data-route>${label}</a>`).join('')}
    </div>
  `;
}

function eventTabs(eventId, active) {
  const items = [
    ['visao', 'Resumo'],
    ['pessoas', 'Pessoas'],
    ['despesas', 'Despesas'],
    ['acerto', 'Acerto'],
    ['fechamento', 'Fechamento']
  ];

  return `
    <div class="tabs event-tabs">
      ${items.map(([key, label]) => `<a class="tab ${active === key ? 'active' : ''}" href="/events/${eventId}?tab=${key}" data-route>${label}</a>`).join('')}
    </div>
  `;
}

function eventHero(context) {
  const confirmedParticipants = context.participants.filter((participant) => participant.status !== 'pending').length;
  return `
    <section class="event-hero">
      <div class="stack">
        <p class="muted">Eventos / ${escapeHtml(context.event.name)}</p>
        <h1 class="title-xl">${escapeHtml(context.event.name)}</h1>
        <div class="meta-grid">
          <span class="badge ${context.event.status === 'closed' ? '' : 'badge-green'}">${context.event.status === 'closed' ? 'Evento encerrado' : 'Evento ativo'}</span>
          <span class="badge">${escapeHtml(context.event.category)}</span>
          <span>${formatDate(context.event.event_date)}</span>
          <span>${escapeHtml(context.event.location || 'Local não informado')}</span>
        </div>
      </div>
    </section>

    <section class="detail-page stack">
      <div class="metrics-grid">
        <article class="panel panel-pad metric"><span class="metric-icon">${icon('user')}</span><strong>${context.participants.length}</strong><span>participantes</span><small>${confirmedParticipants} confirmados · ${expectedParticipants(context.event, context.participants)} esperados</small></article>
        <article class="panel panel-pad metric"><span class="metric-icon">${icon('finance')}</span><strong>${formatMoney(context.totalConsumed)}</strong><span>despesas</span><small>${context.purchases.length} compras registradas</small></article>
        <article class="panel panel-pad metric"><span class="metric-icon">${icon('finance')}</span><strong>${formatMoney(context.totalPaid)}</strong><span>pago</span><small>Baixas registradas</small></article>
        <article class="panel panel-pad metric"><span class="metric-icon">${icon('finance')}</span><strong>${formatMoney(context.pending)}</strong><span>em aberto</span><small>Pendente de baixa</small></article>
      </div>
  `;
}

function closeEventHeroShell() {
  return '</section>';
}

function overview(context) {
  const isClosed = context.event.status === 'closed';
  const confirmedParticipants = context.participants.filter((participant) => participant.status !== 'pending').length;
  const deliveredItems = context.itemsToBring.filter((item) => item.status === 'delivered').length;
  const allocatedPurchases = context.purchases.filter((purchase) =>
    context.purchaseConsumers.some((consumer) => consumer.purchase_id === purchase.id)
  ).length;
  const paymentPercent = context.totalConsumed > 0
    ? Math.min(100, Math.round((context.totalPaid / context.totalConsumed) * 100))
    : 0;
  const closingIssues = Number(!context.participants.length)
    + Number(!context.purchases.length)
    + Number(allocatedPurchases < context.purchases.length)
    + Number(context.pending > 0);

  return `
    <div class="event-overview-grid">
      <section class="panel panel-pad overview-organization">
        <div class="overview-section-heading">
          <div>
            <span class="panel-kicker">Organização</span>
            <h2 class="title-md">Pessoas e contribuições</h2>
          </div>
          <a class="btn btn-ghost btn-sm" href="/events/${context.event.id}?tab=pessoas" data-route>${isClosed ? 'Consultar' : 'Gerenciar'}</a>
        </div>
        <div class="overview-organization-count">
          <strong>${context.participants.length}</strong>
          <span>participantes no evento</span>
        </div>
        <div class="overview-fact-list">
          <div><span class="metric-icon">${icon('user')}</span><span><strong>${confirmedParticipants}</strong><small>confirmados</small></span></div>
          <div><span class="metric-icon">${icon('events')}</span><span><strong>${context.groups.length}</strong><small>grupos</small></span></div>
          <div><span class="metric-icon">${icon('events')}</span><span><strong>${deliveredItems}/${context.itemsToBring.length}</strong><small>itens entregues</small></span></div>
        </div>
      </section>

      <section class="panel panel-pad overview-financial">
        <div class="overview-section-heading">
          <div>
            <span class="panel-kicker">Financeiro</span>
            <h2 class="title-md">Andamento dos pagamentos</h2>
          </div>
          <a class="btn btn-ghost btn-sm" href="/events/${context.event.id}?tab=acerto" data-route>${isClosed ? 'Ver acerto' : 'Abrir acerto'}</a>
        </div>
        <div class="overview-financial-total">
          <span>Total devido</span>
          <strong>${formatMoney(context.totalConsumed)}</strong>
        </div>
        <div class="overview-payment-progress" aria-label="${paymentPercent}% do valor pago">
          <div><span>Pago</span><strong>${paymentPercent}%</strong></div>
          <div class="progress-line"><span class="${percentageClass(paymentPercent)}"></span></div>
        </div>
        <div class="overview-money-pair">
          <div><span>Recebido</span><strong class="status-positive">${formatMoney(context.totalPaid)}</strong></div>
          <div><span>Em aberto</span><strong class="${context.pending > 0 ? 'status-negative' : 'status-positive'}">${formatMoney(context.pending)}</strong></div>
        </div>
      </section>

      <section class="panel panel-pad overview-closing">
        <div class="overview-closing-copy">
          <span class="metric-icon ${isClosed || !closingIssues ? 'status-positive' : ''}">${icon('events')}</span>
          <div>
            <span class="panel-kicker">${isClosed ? 'Histórico preservado' : 'Fechamento'}</span>
            <h2 class="title-sm">${isClosed ? 'Evento encerrado' : closingIssues ? 'Ainda existem etapas pendentes' : 'Evento pronto para encerrar'}</h2>
            <p class="muted">${isClosed ? 'Os dados finais estão disponíveis somente para consulta.' : closingIssues ? 'Revise as divisões e os valores em aberto antes de finalizar.' : 'As informações essenciais estão conferidas.'}</p>
          </div>
        </div>
        <div class="overview-closing-status">
          ${isClosed
            ? '<span class="badge badge-green">Somente consulta</span><span class="badge">Comprovante disponível</span>'
            : `<span class="badge ${allocatedPurchases === context.purchases.length && context.purchases.length ? 'badge-green' : 'badge-amber'}">${allocatedPurchases}/${context.purchases.length} compras divididas</span>
               <span class="badge ${context.pending <= 0 ? 'badge-green' : 'badge-amber'}">${context.pending <= 0 ? 'Pagamentos concluídos' : `${formatMoney(context.pending)} em aberto`}</span>`}
        </div>
        <a class="btn btn-primary" href="/events/${context.event.id}?tab=fechamento" data-route>${isClosed ? 'Ver comprovante' : 'Revisar fechamento'}</a>
      </section>
    </div>
  `;
}

function peopleTab(context) {
  const confirmedCount = context.participants.filter((participant) => participant.status !== 'pending').length;
  const pendingCount = context.participants.length - confirmedCount;
  const statusLabels = {
    confirmed: 'Confirmado',
    pending: 'Pendente'
  };
  return `
    <div class="page-grid">
      <section class="panel">
        <div class="table-toolbar">
          <label class="search-field">
            ${icon('search')}
            <input class="input" type="search" placeholder="Buscar participante" />
          </label>
          <span class="badge badge-green">Confirmados ${confirmedCount}</span>
          <span class="badge badge-amber">Pendentes ${pendingCount}</span>
          <span class="badge">Todos ${context.participants.length}</span>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Nome</th><th>Contato</th><th>Grupos</th><th>Status</th></tr></thead>
            <tbody>
              ${context.participants
                .map(
                  (item) => {
                    const groupNames = context.groupMembers
                      .filter((member) => member.participant_id === item.id)
                      .map((member) => context.groups.find((group) => group.id === member.group_id)?.name)
                      .filter(Boolean);
                    return `
                    <tr>
                      <td><span class="user-chip"><span class="avatar">${escapeHtml(initials(item.name))}</span>${escapeHtml(item.name)}</span></td>
                      <td>${escapeHtml(item.phone || '-')}<br /><small class="muted">${escapeHtml(item.email || '-')}</small></td>
                      <td>${escapeHtml(groupNames.join(', ') || 'Sem grupo')}</td>
                      <td>
                        <select class="select select-sm" data-participant-status="${item.id}" aria-label="Status de ${escapeHtml(item.name)}" ${context.event.status === 'closed' ? 'disabled' : ''}>
                          ${Object.entries(statusLabels).map(([value, label]) => `<option value="${value}" ${item.status === value ? 'selected' : ''}>${label}</option>`).join('')}
                        </select>
                      </td>
                    </tr>
                  `;
                  }
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </section>

      <aside class="panel panel-pad stack">
        <h2 class="title-sm">Resumo</h2>
        <div class="finance-chip"><span>Confirmados</span><strong>${confirmedCount}</strong></div>
        <div class="finance-chip"><span>Grupos</span><strong>${context.groups.length}</strong></div>
        <form class="stack" id="participant-form">
          <h3 class="title-sm">Adicionar participante</h3>
          <div class="field"><label>Nome</label><input class="input" name="name" required /></div>
          <div class="field"><label>E-mail</label><input class="input" name="email" type="email" /></div>
          <div class="field"><label>Telefone</label><input class="input" name="phone" /></div>
          <div class="field"><label>Status</label><select class="select" name="status"><option value="confirmed">Confirmado</option><option value="pending">Pendente</option></select></div>
          <button class="btn btn-primary" type="submit">Adicionar participante</button>
        </form>
      </aside>
    </div>
  `;
}

function itemsToBringSection(context) {
  const statusLabels = {
    pending: 'Pendente',
    confirmed: 'Confirmado',
    delivered: 'Entregue'
  };
  const plannedContribution = context.itemsToBring.reduce((sum, item) => sum + Number(item.contribution_value || 0), 0);

  return `
    <div class="page-grid">
      <section class="panel">
        <div class="panel-header">
          <div>
            <h2 class="title-sm">Itens a levar</h2>
            <p class="muted">Itens entregues podem reduzir a dívida do responsável, sem criar valor a receber.</p>
          </div>
          <span class="badge">${context.itemsToBring.length} itens</span>
        </div>
        <div class="item-credit-summary">
          <div><span>Valor informado</span><strong>${formatMoney(plannedContribution)}</strong></div>
          <div><span>Abatimento aplicado</span><strong>${formatMoney(context.totalItemCredits)}</strong></div>
          <small>O abatimento é considerado somente após marcar o item como entregue e nunca ultrapassa a dívida da pessoa.</small>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Item</th><th>Responsável</th><th>Quantidade</th><th>Valor de contribuição</th><th>Status</th></tr></thead>
            <tbody>
              ${context.itemsToBring.map((item) => {
                const participant = context.participants.find((entry) => entry.id === item.participant_id);
                return `<tr>
                  <td>${escapeHtml(item.name)}</td>
                  <td>${escapeHtml(participant?.name || 'Sem responsável')}</td>
                  <td>${item.quantity}</td>
                  <td>${formatMoney(item.contribution_value || 0)}</td>
                  <td>
                    <select class="select select-sm" data-item-status="${item.id}" aria-label="Status de ${escapeHtml(item.name)}">
                      ${Object.entries(statusLabels).map(([value, label]) => `<option value="${value}" ${item.status === value ? 'selected' : ''}>${label}</option>`).join('')}
                    </select>
                  </td>
                </tr>`;
              }).join('') || '<tr><td colspan="5"><div class="empty">Nenhum item combinado ainda.</div></td></tr>'}
            </tbody>
          </table>
        </div>
      </section>
      <aside class="panel panel-pad stack">
        <h2 class="title-sm">Adicionar item</h2>
        <form class="stack" id="item-to-bring-form">
          <div class="field"><label>Item</label><input class="input" name="name" required /></div>
          <div class="field"><label>Responsável</label><select class="select" name="participant_id"><option value="">Definir depois</option>${participantOptions(context.participants)}</select></div>
          <div class="field"><label>Quantidade</label><input class="input" name="quantity" type="number" min="0.01" step="0.01" value="1" required /></div>
          <div class="field"><label>Valor de contribuição <span class="field-optional">opcional</span></label><input class="input" name="contribution_value" type="number" min="0" step="0.01" value="0" /></div>
          <p class="muted">Ao marcar como entregue, o valor reduz apenas a dívida do responsável. Não gera crédito a receber.</p>
          <button class="btn btn-primary" type="submit">Adicionar item</button>
        </form>
      </aside>
    </div>
  `;
}

function groupsTab(context, eventId) {
  const selectedGroupId = new URLSearchParams(window.location.search).get('group');
  const selectedGroup = context.groups.find((group) => group.id === selectedGroupId) ?? context.groups[0];

  return `
    <div class="groups-layout">
      <section class="stack">
        <div class="alert alert-info">Atalhos de divisão para compras recorrentes. “Todos os participantes” já é uma opção automática ao registrar uma despesa.</div>
        <section class="panel group-shortcuts-panel">
          <div class="panel-header">
            <div><span class="panel-kicker">Atalhos de divisão</span><h2 class="title-sm">Grupos de consumo</h2></div>
            <span class="badge">${context.groups.length} grupos</span>
          </div>
          <div class="group-shortcut-list">
            ${context.groups
            .map((group) => {
              const count = groupMemberIds(context, group.id).length;
              return `
                <a class="group-shortcut ${selectedGroup?.id === group.id ? 'active' : ''}" href="/events/${eventId}?tab=pessoas&group=${group.id}" data-route>
                  <span class="metric-icon">${icon('events')}</span>
                  <div>
                    <strong>${escapeHtml(group.name)}</strong>
                    <small>${escapeHtml(group.description || 'Atalho personalizado de divisão.')}</small>
                  </div>
                  <span class="group-shortcut__count">${count}<small>pessoas</small></span>
                </a>
              `;
            })
            .join('') || '<div class="empty">Nenhum grupo criado. Adicione um atalho quando precisar repetir uma mesma divisão.</div>'}
          </div>
          <details class="group-create-details">
            <summary>Criar atalho de divisão</summary>
            <form class="form-grid" id="group-form">
              <div class="field"><label>Nome do grupo</label><input class="input" name="name" placeholder="Ex.: Bebidas alcoólicas" required /></div>
              <div class="field"><label>Descrição</label><input class="input" name="description" placeholder="Quem entra neste atalho" /></div>
              <button class="btn btn-primary" type="submit">Criar grupo</button>
            </form>
          </details>
        </section>
      </section>

      <aside class="panel panel-pad stack group-editor-panel">
        <div>
          <span class="panel-kicker">Editar atalho</span>
          <h2 class="title-sm">${escapeHtml(selectedGroup?.name || 'Selecione um grupo')}</h2>
          <p class="muted">${selectedGroup ? `${groupMemberIds(context, selectedGroup.id).length} pessoas selecionadas` : 'Crie um grupo para selecionar seus participantes.'}</p>
        </div>
        ${selectedGroup
          ? `<form class="group-members-form group-editor" data-group-id="${selectedGroup.id}">
              <div class="group-member-list">${groupMemberChecks(context, selectedGroup)}</div>
              <button class="btn btn-primary" type="submit">Salvar participantes</button>
            </form>`
          : '<div class="empty">Nenhum grupo disponível.</div>'}
      </aside>
    </div>
  `;
}

function purchasesTab(context) {
  return `
    <div class="purchase-flow">
      <section class="panel panel-pad purchase-entry">
        <div class="purchase-entry__heading">
          <div>
            <span class="panel-kicker">Nova despesa</span>
            <h2 class="title-md">Registrar compra</h2>
            <p class="muted">Informe a compra e defina quem deve dividir essa despesa.</p>
          </div>
          <div class="purchase-total-preview">
            <span>Total da compra</span>
            <strong data-purchase-total>${formatMoney(0)}</strong>
          </div>
        </div>
        <form id="purchase-form">
          <div class="purchase-form-grid">
            <fieldset class="purchase-step">
              <legend><span>1</span> O que foi comprado?</legend>
              <div class="field"><label for="purchase-name">Item</label><input class="input" id="purchase-name" name="name" placeholder="Ex.: Carnes, bebidas ou decoração" required /></div>
              <div class="purchase-value-grid">
                <div class="field"><label for="purchase-quantity">Quantidade</label><input class="input" id="purchase-quantity" name="quantity" type="number" min="0.01" step="0.01" value="1" required /></div>
                <div class="field"><label for="purchase-unit-value">Valor unitário pago</label><input class="input" id="purchase-unit-value" name="unit_value" type="number" min="0" step="0.01" placeholder="0,00" required /></div>
              </div>
              <div class="field"><label for="purchase-original-value">Preço original unitário <span class="field-optional">opcional</span></label><input class="input" id="purchase-original-value" name="original_unit_value" type="number" min="0" step="0.01" placeholder="Use para comparar economia" /></div>
            </fieldset>

            <fieldset class="purchase-step">
              <legend><span>2</span> Quem pagou?</legend>
              <div class="field"><label for="purchase-buyer">Comprador</label><select class="select" id="purchase-buyer" name="participant_id" required>${participantOptions(context.participants)}</select></div>
              <div class="purchase-help"><span class="metric-icon">${icon('user')}</span><p>O comprador recebe crédito pelo valor total pago. Isso será considerado no acerto final.</p></div>
            </fieldset>

            <fieldset class="purchase-step">
              <legend><span>3</span> Quem divide esta despesa?</legend>
              <p class="purchase-help-text">Escolha quem consumiu esta compra e deve pagar uma parte dela.</p>
              <div class="field"><label for="purchase-split-mode">Selecionar participantes</label><select class="select" id="purchase-split-mode" name="split_mode" required>
                <option value="all">Todos os participantes</option>
                <option value="group" ${context.groups.length ? '' : 'disabled'}>Um grupo de consumo</option>
                <option value="manual">Escolher pessoas</option>
              </select></div>
              <div class="field" data-purchase-group hidden><label for="purchase-group">Grupo</label><select class="select" id="purchase-group" name="group_id">${context.groups.map((group) => `<option value="${group.id}">${escapeHtml(group.name)} · ${groupMemberIds(context, group.id).length} pessoas</option>`).join('')}</select></div>
              <div class="purchase-manual" data-purchase-manual hidden>
                <p class="muted">Marque quem deve dividir esta compra.</p>
                <div class="stack-sm">${participantChecks(context.participants)}</div>
              </div>
              <p class="purchase-help-text">A seleção fica registrada nesta compra. Alterar um grupo depois não muda divisões já registradas.</p>
            </fieldset>
          </div>
          <div class="purchase-submit-row">
            <span class="muted">Revise o total e os participantes antes de salvar.</span>
            <button class="btn btn-primary" type="submit">Salvar compra e divisão</button>
          </div>
        </form>
      </section>

      <section class="panel">
        <div class="panel-header">
          <div><h2 class="title-sm">Compras registradas</h2><p class="muted">A compra é a fonte oficial do valor da despesa.</p></div>
          <div class="finance-chip"><span>Total comprado</span><strong>${formatMoney(context.totalPurchased)}</strong></div>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Item</th><th>Comprador</th><th>Quantidade</th><th>Valor pago</th><th>Preço original</th><th>Divisão</th></tr></thead>
            <tbody>
              ${context.purchases
                .map((item) => {
                  const buyer = context.participants.find((participant) => participant.id === item.participant_id);
                  const consumerCount = context.purchaseConsumers.filter((consumer) => consumer.purchase_id === item.id).length;
                  return `<tr><td>${escapeHtml(item.name)}<br /><small class="muted">${formatMoney(item.total_value)} no total</small></td><td>${escapeHtml(buyer?.name || '-')}</td><td>${item.quantity}</td><td>${formatMoney(item.unit_value)}</td><td>${item.original_unit_value == null ? 'Não informado' : formatMoney(item.original_unit_value)}</td><td><span class="badge">${consumerCount} pessoas</span></td></tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function divisionTab(context) {
  return `
      <section class="panel">
        <div class="panel-header">
          <div>
            <h2 class="title-sm">Conferência das divisões</h2>
            <p class="muted">Cada compra mostra exatamente quem participa e quanto cabe a cada pessoa.</p>
          </div>
          <span class="badge">${context.purchases.length} compras · ${formatMoney(context.totalPurchased)}</span>
        </div>
        <div class="division-purchase-list">
          ${context.purchases.map((purchase) => {
            const consumers = context.event.division_method === 'equal'
              ? context.participants
              : context.purchaseConsumers
                .filter((link) => link.purchase_id === purchase.id)
                .map((link) => context.participants.find((participant) => participant.id === link.participant_id))
                .filter(Boolean);
            const buyer = context.participants.find((participant) => participant.id === purchase.participant_id);
            const sourceGroup = context.groups.find((group) => group.id === context.purchaseConsumers.find((link) => link.purchase_id === purchase.id)?.source_group_id);
            const share = consumers.length ? fromCents(Math.round(toCents(purchase.total_value) / consumers.length)) : 0;
            return `
              <article class="division-purchase-card">
                <div class="division-purchase-card__header">
                  <div><strong>${escapeHtml(purchase.name)}</strong><small>${escapeHtml(buyer?.name || 'Responsável não informado')} pagou esta compra</small></div>
                  <strong class="gold">${formatMoney(purchase.total_value)}</strong>
                </div>
                <div class="division-purchase-card__meta">
                  <span>${escapeHtml(sourceGroup?.name || (context.event.division_method === 'equal' ? 'Todos os participantes' : 'Seleção manual'))}</span>
                  <span>${consumers.length} ${consumers.length === 1 ? 'pessoa' : 'pessoas'}</span>
                  <span>${formatMoney(share)} por pessoa</span>
                </div>
                <div class="division-participant-chips">
                  ${consumers.map((participant) => `<span><i>${escapeHtml(initials(participant.name))}</i>${escapeHtml(participant.name)}</span>`).join('') || '<small class="status-negative">Nenhuma pessoa selecionada</small>'}
                </div>
              </article>`;
          }).join('') || '<div class="empty">Registre uma compra para conferir a divisão.</div>'}
        </div>
      </section>
  `;
}

function percentField(name, label, value, max = 30) {
  const safeValue = Number(value || 0);
  return `
    <div class="adjustment-row">
      <span class="metric-icon">${icon('finance')}</span>
      <div class="field">
        <label>${label}</label>
        <input class="adjustment-range" name="${name}_range" type="range" min="0" max="${max}" step="0.5" value="${safeValue}" data-target="${name}" />
      </div>
      <div class="field adjustment-percent"><input class="input" name="${name}" type="number" min="0" max="${max}" step="0.01" value="${safeValue}" /><span>%</span></div>
    </div>
  `;
}

function adjustmentsTab(context) {
  const statusLabel = context.result.currentResult >= 0 ? 'Lucro atual' : 'Prejuízo atual';
  const chartValues = [context.totalPurchased, context.totalConsumed, context.totalPaid];
  const chartMax = Math.max(...chartValues, 1);
  const chartLevel = (value) => Math.max(8, Math.round((value / chartMax) * 100));

  return `
    <div class="adjustments-layout">
      <section class="panel panel-pad stack">
        <div>
          <span class="close-stepper"><i>11</i><span>/ 17</span></span>
          <h2 class="title-md">Ajustes financeiros</h2>
            <p class="muted">Aplique juros e desperdício ao valor final dividido entre os participantes.</p>
        </div>
        <form class="stack" id="adjustments-form">
          ${percentField('interest_percent', 'Juros', context.adjustments.interest_percent, 20)}
          ${percentField('waste_percent', 'Desperdício', context.adjustments.waste_percent, 30)}
          <button class="btn btn-primary" type="submit">Salvar ajustes</button>
        </form>
      </section>

      <section class="panel panel-pad stack">
        <h2 class="title-sm">Comparativo financeiro</h2>
        <div class="financial-charts">
          <article class="financial-chart-card">
            <div class="financial-chart-plot"><span class="${percentageClass(chartLevel(context.totalPurchased))}"></span></div>
            <strong>${formatMoney(context.totalPurchased)}</strong>
            <small>Compras registradas</small>
          </article>
          <article class="financial-chart-card due">
            <div class="financial-chart-plot"><span class="${percentageClass(chartLevel(context.totalConsumed))}"></span></div>
            <strong>${formatMoney(context.totalConsumed)}</strong>
            <small>Total devido</small>
          </article>
          <article class="financial-chart-card paid">
            <div class="financial-chart-plot"><span class="${percentageClass(chartLevel(context.totalPaid))}"></span></div>
            <strong>${formatMoney(context.totalPaid)}</strong>
            <small>Total pago</small>
          </article>
        </div>
        <div class="alert alert-info">O resultado atual compara os pagamentos já registrados com as despesas ajustadas.</div>
      </section>

      <aside class="panel panel-pad stack result-card">
        <h2 class="title-sm">Resultado do evento</h2>
        <span class="badge ${context.result.currentResult >= 0 ? 'badge-green' : 'badge-red'}">${statusLabel}</span>
        <strong class="${context.result.currentResult >= 0 ? 'status-positive' : 'status-negative'}">${formatMoney(context.result.currentResult)}</strong>
        <div class="finance-chip"><span>Resultado projetado</span><strong>${formatMoney(context.result.projectedResult)}</strong></div>
        <div class="finance-chip"><span>Total devido ajustado</span><strong>${formatMoney(context.totalConsumed)}</strong></div>
        <div class="finance-chip"><span>Total pago</span><strong>${formatMoney(context.totalPaid)}</strong></div>
      </aside>
    </div>
  `;
}

function closingTab(context) {
  const allocationsComplete = context.event.division_method === 'equal' || context.purchases.every((purchase) =>
    context.purchaseConsumers.some((consumer) => consumer.purchase_id === purchase.id)
  );
  const isClosed = context.event.status === 'closed';
  const canClose = context.participants.length > 0 && context.purchases.length > 0 && allocationsComplete && context.pending <= 0;
  const allocatedPurchases = context.purchases.filter((purchase) =>
    context.purchaseConsumers.some((consumer) => consumer.purchase_id === purchase.id)
  ).length;
  const adjustmentCost = fromCents(toCents(context.totalConsumed) - toCents(context.totalPurchased));
  const settledLabel = context.settledParticipants === 0
    ? 'Nenhum participante quitado'
    : `${context.settledParticipants} ${context.settledParticipants === 1 ? 'participante quitado' : 'participantes quitados'}`;

  return `
    <div class="hub-stack">
      <section class="panel panel-pad closing-finance-bridge">
        <div class="closing-finance-bridge__heading">
          <div><span class="panel-kicker">Composição do fechamento</span><h2 class="title-sm">Como o saldo foi formado</h2></div>
          <small>${allocatedPurchases} de ${context.purchases.length} compras divididas · ${settledLabel}</small>
        </div>
        <div class="closing-equation" aria-label="Composição financeira do evento">
          <div class="closing-equation__row">
            <div><span>Despesas</span><strong>${formatMoney(context.totalPurchased)}</strong></div><i>+</i>
            <div><span>Ajustes</span><strong>${formatMoney(adjustmentCost)}</strong><small>${Number(context.adjustments.interest_percent || 0).toFixed(2)}% juros + ${Number(context.adjustments.waste_percent || 0).toFixed(2)}% desperdício</small></div><i>=</i>
            <div class="closing-equation__total"><span>Total devido</span><strong>${formatMoney(context.totalConsumed)}</strong></div>
          </div>
          <div class="closing-equation__row">
            <div><span>Total devido</span><strong>${formatMoney(context.totalConsumed)}</strong></div><i>−</i>
            <div><span>Pagamentos</span><strong>${formatMoney(context.totalPaid)}</strong></div><i>−</i>
            <div><span>Abatimentos</span><strong>${formatMoney(context.totalItemCredits)}</strong></div><i>=</i>
            <div class="closing-equation__total ${context.pending > 0 ? 'is-open' : 'is-settled'}"><span>Em aberto</span><strong>${formatMoney(context.pending)}</strong></div>
          </div>
        </div>
      </section>

      <section class="closing-finance-layout">
        <article class="panel closing-settlement-panel">
          <div class="panel-header">
            <div><h2 class="title-sm">Conferência por participante</h2><p class="muted">Valores finais após pagamentos e abatimentos por itens entregues.</p></div>
            <span class="badge">${context.settlement.length} pessoas</span>
          </div>
          <div class="table-wrap closing-settlement-table">
            <table class="table">
              <thead><tr><th>Participante</th><th>Devido</th><th>Pagamentos</th><th>Abatimento</th><th>Em aberto</th></tr></thead>
              <tbody>${context.settlement.map((row) => {
                const rowPending = calculateOutstanding(row.due, row.simulatedPaid, row.itemCredit);
                return `<tr>
                  <td><span class="user-chip"><span class="avatar">${escapeHtml(initials(row.participant.name))}</span>${escapeHtml(row.participant.name)}</span></td>
                  <td>${formatMoney(row.due)}</td>
                  <td class="status-positive">${formatMoney(calculateAppliedPayment(row.due, row.simulatedPaid))}</td>
                  <td class="status-positive">${formatMoney(row.itemCredit)}</td>
                  <td class="${rowPending > 0 ? 'status-negative' : 'status-positive'}">${formatMoney(rowPending)}</td>
                </tr>`;
              }).join('')}</tbody>
            </table>
          </div>
        </article>
        <aside class="panel panel-pad closing-financial-summary stack">
          <div><span class="panel-kicker">Conferência</span><h2 class="title-sm">Situação operacional</h2></div>
          <div class="finance-chip"><span>Compras divididas</span><strong>${allocatedPurchases} de ${context.purchases.length}</strong><small>${allocationsComplete ? 'Todas têm participantes definidos' : 'Existem compras sem participantes'}</small></div>
          <div class="finance-chip"><span>Pagamentos registrados</span><strong>${formatMoney(context.totalPaid)}</strong></div>
          <div class="finance-chip"><span>Abatimento por itens</span><strong>${formatMoney(context.totalItemCredits)}</strong></div>
          <div class="finance-chip"><span>Quitações</span><strong>${context.settledParticipants} de ${context.participants.length}</strong><small>${settledLabel}</small></div>
        </aside>
      </section>

      <section class="panel panel-pad closing-export-card">
        <div><span class="panel-kicker">Comprovante</span><h2 class="title-sm">Exporte somente depois da conferência</h2><p class="muted">A prévia apresenta o mesmo resumo, ajustes, participantes e compras que serão incluídos no PDF.</p></div>
        <div class="closing-export-actions">
          ${isClosed ? '<span class="badge badge-green">Evento encerrado</span>' : `<button class="btn btn-ghost" id="close-event-button" type="button" ${canClose ? '' : 'disabled'}>${canClose ? 'Encerrar evento' : 'Resolva as pendências'}</button>`}
          <button class="btn btn-primary" id="pdf-preview-open" type="button">${icon('finance')} Visualizar e exportar PDF</button>
        </div>
      </section>

      <dialog class="pdf-dialog" id="pdf-preview-dialog" aria-labelledby="pdf-preview-title">
        <div class="pdf-dialog__header"><div><span class="panel-kicker">Prévia do comprovante</span><h2 class="title-sm" id="pdf-preview-title">Revise antes de baixar</h2></div><button class="btn btn-ghost" id="pdf-preview-close" type="button">Fechar</button></div>
        <div class="pdf-dialog__body">${eventPdfPreview(context)}</div>
        <div class="pdf-dialog__actions"><small class="muted">O arquivo terá exatamente as informações desta prévia.</small><button class="btn btn-primary" id="pdf-download" type="button">${icon('finance')} Baixar PDF</button></div>
      </dialog>
    </div>
  `;
}

function financeTab(context) {
  return `
    <div class="event-workspace">
      <section class="panel">
        <div class="panel-header">
          <div>
            <h2 class="title-sm">Pagamentos</h2>
            <p class="muted">Acompanhe baixas, pendências e valores em aberto do evento.</p>
          </div>
          <span class="badge">Financeiro</span>
        </div>
        <div class="metrics-grid panel-body">
          <article class="metric"><span>Total devido</span><strong>${formatMoney(context.totalConsumed)}</strong><small>${context.participants.length} participantes</small></article>
          <article class="metric"><span>Total pago</span><strong>${formatMoney(context.totalPaid)}</strong><small>${formatMoney(context.totalRegisteredPaid)} em baixas registradas</small></article>
          <article class="metric"><span>Abatimento por itens entregues</span><strong>${formatMoney(context.totalItemCredits)}</strong><small>Desconto limitado à dívida</small></article>
          <article class="metric"><span>Em aberto</span><strong class="status-negative">${formatMoney(context.pending)}</strong><small>Pendente de baixa</small></article>
          <article class="metric"><span>Quitados</span><strong>${context.settledParticipants}</strong><small>Participantes sem pendência</small></article>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Participante</th><th>Valor devido</th><th>Pagamentos</th><th>Abatimento por item</th><th>Em aberto</th><th>Status</th></tr></thead>
            <tbody>
              ${context.settlement
                .map((row) => {
                  const rowPending = calculateOutstanding(row.due, row.simulatedPaid, row.itemCredit);
                  const rowPaid = calculateAppliedPayment(row.due, row.simulatedPaid);
                  const settled = isPaymentSettled(row.due, row.simulatedPaid, row.itemCredit);
                  return `
                    <tr>
                      <td><span class="user-chip"><span class="avatar">${escapeHtml(initials(row.participant.name))}</span>${escapeHtml(row.participant.name)}</span></td>
                      <td>${formatMoney(row.due)}</td>
                      <td class="status-positive">${formatMoney(rowPaid)}</td>
                      <td class="status-positive">${formatMoney(row.itemCredit)}</td>
                      <td class="${rowPending > 0 ? 'status-negative' : 'status-positive'}">${formatMoney(rowPending)}</td>
                      <td><span class="badge ${settled ? 'badge-green' : 'badge-red'}">${settled ? 'Quitado' : 'Em aberto'}</span></td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </section>

      <aside class="panel panel-pad stack">
        <h2 class="title-sm">Registrar pagamento</h2>
        <form class="stack payment-form" id="payment-form">
          <div class="field"><label>Pagador</label><select class="select" name="payer_id" required>${participantOptions(context.participants)}</select></div>
          <div class="field"><label>Recebedor</label><select class="select" name="receiver_id">${participantOptions(context.participants)}</select></div>
          <div class="field"><label>Forma</label><select class="select" name="method"><option>PIX</option><option>Cartão</option><option>Dinheiro</option></select></div>
          <div class="field"><label>Valor</label><input class="input" name="value" type="number" min="0" step="0.01" required /></div>
          <button class="btn btn-primary" type="submit">Registrar pagamento</button>
        </form>
        <p class="muted">Revise os dados antes de confirmar a baixa.</p>
      </aside>
    </div>
  `;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function showPaymentFeedback(form) {
  const button = qs('button[type="submit"]', form);
  button.disabled = true;
  button.classList.add('payment-button-success');
  button.textContent = 'Pagamento registrado';
  form.classList.add('payment-form-success');

  const toast = document.createElement('div');
  toast.className = 'payment-toast';
  const title = document.createElement('strong');
  const message = document.createElement('span');
  title.textContent = 'Pagamento registrado';
  message.textContent = 'A lista será atualizada em instantes.';
  toast.append(title, message);
  document.body.appendChild(toast);
}

function tabContent(active, context) {
  const content = {
    visao: overview(context),
    pessoas: `<div class="hub-stack">${peopleTab(context)}${itemsToBringSection(context)}${groupsTab(context, context.event.id)}</div>`,
    despesas: `<div class="hub-stack">${purchasesTab(context)}${divisionTab(context)}</div>`,
    acerto: `<div class="hub-stack">${adjustmentsTab(context)}${financeTab(context)}</div>`,
    fechamento: closingTab(context)
  };
  return content[active] ?? content.visao;
}

function normalizeMoneyForm(data, keys) {
  keys.forEach((key) => {
    data[key] = fromCents(toCents(data[key]));
  });
  return data;
}

export async function renderEventDetailsPage(eventId) {
  const active = new URLSearchParams(window.location.search).get('tab') || 'visao';
  const context = await loadContext(eventId);
  const contextLabels = {
    visao: 'Resumo',
    pessoas: 'Pessoas',
    despesas: 'Despesas',
    acerto: 'Acerto',
    fechamento: 'Fechamento'
  };

  setView(
    renderShell({
      heading: false,
      flush: true,
      sidebarContext: ['Evento', contextLabels[active] || 'Resumo'],
      content: `${eventHero(context)}${eventTabs(eventId, active)}${tabContent(active, context)}${closeEventHeroShell()}`
    })
  );

  qs('#participant-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    await addParticipant(eventId, formData(event.currentTarget));
    window.XiruNavigate(`/events/${eventId}?tab=pessoas`);
  });

  qs('#group-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    await createConsumptionGroup(eventId, formData(event.currentTarget));
    window.XiruNavigate(`/events/${eventId}?tab=pessoas`);
  });

  qsa('.group-members-form').forEach((form) => {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const participantIds = qsa('[name="participantIds"]:checked', event.currentTarget).map((input) => input.value);
      await saveConsumptionGroupMembers(event.currentTarget.dataset.groupId, participantIds);
      window.XiruNavigate(`/events/${eventId}?tab=pessoas`);
    });
  });

  const purchaseForm = qs('#purchase-form');
  const purchaseSplitMode = purchaseForm ? qs('#purchase-split-mode', purchaseForm) : null;
  const purchaseGroupField = purchaseForm ? qs('[data-purchase-group]', purchaseForm) : null;
  const purchaseManualField = purchaseForm ? qs('[data-purchase-manual]', purchaseForm) : null;
  const purchaseQuantity = purchaseForm ? qs('[name="quantity"]', purchaseForm) : null;
  const purchaseUnitValue = purchaseForm ? qs('[name="unit_value"]', purchaseForm) : null;
  const purchaseTotal = qs('[data-purchase-total]');

  function syncPurchaseForm() {
    if (!purchaseForm) return;
    const splitMode = purchaseSplitMode?.value || 'all';
    if (purchaseGroupField) purchaseGroupField.hidden = splitMode !== 'group';
    if (purchaseManualField) purchaseManualField.hidden = splitMode !== 'manual';

    const quantity = Number(purchaseQuantity?.value || 0);
    const unitValue = Number(purchaseUnitValue?.value || 0);
    if (purchaseTotal) purchaseTotal.textContent = formatMoney(quantity * unitValue);
  }

  purchaseSplitMode?.addEventListener('change', syncPurchaseForm);
  purchaseQuantity?.addEventListener('input', syncPurchaseForm);
  purchaseUnitValue?.addEventListener('input', syncPurchaseForm);
  syncPurchaseForm();

  purchaseForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = normalizeMoneyForm(formData(event.currentTarget), ['unit_value', 'original_unit_value']);
    const splitMode = data.split_mode;
    const selectedGroup = splitMode === 'group' ? data.group_id : null;
    delete data.split_mode;
    delete data.group_id;
    const participantIds =
      splitMode === 'manual'
        ? qsa('[name="participantIds"]:checked', event.currentTarget).map((input) => input.value)
        : splitMode === 'group'
          ? groupMemberIds(context, selectedGroup)
          : context.participants.map((participant) => participant.id);
    if (!participantIds.length) {
      purchaseSplitMode.setCustomValidity('Selecione ao menos uma pessoa para dividir a despesa.');
      purchaseSplitMode.reportValidity();
      return;
    }
    purchaseSplitMode.setCustomValidity('');
    await addPurchase(eventId, data, participantIds, selectedGroup);
    window.XiruNavigate(`/events/${eventId}?tab=despesas`);
  });

  qs('#item-to-bring-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = normalizeMoneyForm(formData(event.currentTarget), ['contribution_value']);
    if (Number(data.contribution_value) > 0 && !data.participant_id) {
      const participantField = qs('[name="participant_id"]', event.currentTarget);
      participantField.setCustomValidity('Selecione o responsável para aplicar um valor de contribuição.');
      participantField.reportValidity();
      return;
    }
    await addItemToBring(eventId, data);
    window.XiruNavigate(`/events/${eventId}?tab=pessoas`);
  });

  qsa('[data-item-status]').forEach((select) => {
    select.addEventListener('change', async () => {
      await updateItemToBringStatus(select.dataset.itemStatus, select.value);
      window.XiruNavigate(`/events/${eventId}?tab=pessoas`);
    });
  });

  qsa('[data-participant-status]').forEach((select) => {
    select.addEventListener('change', async () => {
      await updateParticipantStatus(select.dataset.participantStatus, select.value);
      window.XiruNavigate(`/events/${eventId}?tab=pessoas`);
    });
  });

  qsa('.adjustment-range').forEach((range) => {
    range.addEventListener('input', () => {
      const target = qs(`[name="${range.dataset.target}"]`);
      if (target) target.value = range.value;
    });
  });

  qs('#adjustments-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = formData(event.currentTarget);
    await saveEventAdjustments(eventId, {
      interest_percent: data.interest_percent,
      waste_percent: data.waste_percent
    });
    window.XiruNavigate(`/events/${eventId}?tab=acerto`);
  });

  qs('#payment-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = normalizeMoneyForm(formData(event.currentTarget), ['value']);
    await addPayment(eventId, data);
    showPaymentFeedback(event.currentTarget);
    await wait(720);
    window.XiruNavigate(`/events/${eventId}?tab=acerto`);
  });

  qs('#pdf-preview-open')?.addEventListener('click', () => {
    qs('#pdf-preview-dialog')?.showModal();
  });

  qs('#pdf-preview-close')?.addEventListener('click', () => {
    qs('#pdf-preview-dialog')?.close();
  });

  qs('#pdf-download')?.addEventListener('click', () => {
    downloadEventPdf(context);
  });

  qs('#close-event-button')?.addEventListener('click', async () => {
    await closeEvent(eventId);
    window.XiruNavigate(`/events/${eventId}?tab=fechamento`);
  });
}
