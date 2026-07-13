import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';
import { calculateSettlement } from '../src/modules/settlements/domain/settlement-calculator.js';
import { calculateOutstanding, calculatePaymentProgress } from '../src/modules/settlements/domain/payment-progress.js';

const { Client } = pg;
const rootDir = resolve(process.cwd());
const demoEmail = 'xiruevents.demo@gmail.com';

const participantSeeds = [
  ['Mariana Alves', 'mariana.alves'],
  ['Lucas Ferreira', 'lucas.ferreira'],
  ['Patrícia Nunes', 'patricia.nunes'],
  ['Rafael Moreira', 'rafael.moreira'],
  ['Camila Teixeira', 'camila.teixeira'],
  ['João Henrique', 'joao.henrique'],
  ['Isabela Ramos', 'isabela.ramos'],
  ['André Martins', 'andre.martins'],
  ['Beatriz Oliveira', 'beatriz.oliveira'],
  ['Felipe Costa', 'felipe.costa'],
  ['Renata Silva', 'renata.silva'],
  ['Tiago Mendes', 'tiago.mendes'],
  ['Larissa Gomes', 'larissa.gomes'],
  ['Marcelo Vieira', 'marcelo.vieira'],
  ['Nicole Duarte', 'nicole.duarte'],
  ['Vinícius Rocha', 'vinicius.rocha']
];

const genericPurchases = [
  { name: 'Alimentação principal', quantity: 6, unitValue: 54.9, originalValue: 62.9, audience: 'all' },
  { name: 'Bebidas especiais', quantity: 5, unitValue: 39.8, originalValue: 46.5, audience: 'alcohol' },
  { name: 'Água, sucos e refrigerantes', quantity: 4, unitValue: 28.5, originalValue: 32, audience: 'all' },
  { name: 'Decoração e ambientação', quantity: 1, unitValue: 185, originalValue: 230, audience: 'all' },
  { name: 'Som e entretenimento', quantity: 1, unitValue: 480, originalValue: 550, audience: 'all' },
  { name: 'Transporte e entregas', quantity: 3, unitValue: 38, originalValue: 45, audience: 'organizers' }
];

const barbecuePurchases = [
  { name: 'Costela e carnes especiais', quantity: 4.5, unitValue: 78.9, originalValue: 89.9, audience: 'all' },
  { name: 'Cervejas artesanais', quantity: 6, unitValue: 42.5, originalValue: 49.9, audience: 'alcohol' },
  { name: 'Água, sucos e refrigerantes', quantity: 5, unitValue: 24.9, originalValue: 29.9, audience: 'all' },
  { name: 'Opções vegetarianas', quantity: 4, unitValue: 31.5, originalValue: 36, audience: 'vegetarian' },
  { name: 'Decoração rústica', quantity: 1, unitValue: 185, originalValue: 230, audience: 'all' },
  { name: 'Música ao vivo', quantity: 1, unitValue: 480, originalValue: 550, audience: 'all' },
  { name: 'Transporte e entregas', quantity: 3, unitValue: 38, originalValue: 45, audience: 'organizers' }
];

const weddingPurchases = [
  { name: 'Locação do espaço', quantity: 1, unitValue: 2850, originalValue: 3200, audience: 'all' },
  { name: 'Buffet e serviço de mesa', quantity: 14, unitValue: 128, originalValue: 145, audience: 'all' },
  { name: 'Decoração floral', quantity: 1, unitValue: 980, originalValue: 1200, audience: 'all' },
  { name: 'Fotografia e filmagem', quantity: 1, unitValue: 1350, originalValue: 1600, audience: 'organizers' },
  { name: 'Bebidas e espumantes', quantity: 8, unitValue: 96.5, originalValue: 112, audience: 'alcohol' },
  { name: 'Bolo e doces finos', quantity: 1, unitValue: 760, originalValue: 890, audience: 'all' },
  { name: 'DJ e pista de dança', quantity: 1, unitValue: 920, originalValue: 1050, audience: 'all' },
  { name: 'Transporte dos fornecedores', quantity: 4, unitValue: 82, originalValue: 95, audience: 'organizers' }
];

const corporatePurchases = [
  { name: 'Hospedagem da equipe', quantity: 8, unitValue: 215, originalValue: 245, audience: 'all' },
  { name: 'Sala de treinamento', quantity: 2, unitValue: 640, originalValue: 720, audience: 'all' },
  { name: 'Coffee break executivo', quantity: 14, unitValue: 48.5, originalValue: 56, audience: 'all' },
  { name: 'Equipamentos audiovisuais', quantity: 1, unitValue: 780, originalValue: 950, audience: 'organizers' },
  { name: 'Materiais e kits de boas-vindas', quantity: 14, unitValue: 37.9, originalValue: 44, audience: 'all' },
  { name: 'Facilitador externo', quantity: 1, unitValue: 1250, originalValue: 1450, audience: 'all' },
  { name: 'Transfer e logística', quantity: 4, unitValue: 135, originalValue: 150, audience: 'organizers' }
];

const travelPurchases = [
  { name: 'Hospedagem em cabanas', quantity: 4, unitValue: 390, originalValue: 440, audience: 'all' },
  { name: 'Combustível e pedágios', quantity: 3, unitValue: 185, originalValue: 210, audience: 'organizers' },
  { name: 'Mercado para o grupo', quantity: 1, unitValue: 685, originalValue: 760, audience: 'all' },
  { name: 'Passeio pelos cânions', quantity: 14, unitValue: 72, originalValue: 85, audience: 'all' },
  { name: 'Jantar regional', quantity: 14, unitValue: 64.9, originalValue: 76, audience: 'all' },
  { name: 'Vinhos e cervejas locais', quantity: 6, unitValue: 58, originalValue: 68, audience: 'alcohol' },
  { name: 'Seguro e primeiros socorros', quantity: 14, unitValue: 24.5, originalValue: 29, audience: 'all' }
];

const celebrationPurchases = [
  { name: 'Espaço e estrutura coberta', quantity: 1, unitValue: 1450, originalValue: 1680, audience: 'all' },
  { name: 'Estações gastronômicas', quantity: 14, unitValue: 78, originalValue: 89, audience: 'all' },
  { name: 'Bebidas quentes e especiais', quantity: 7, unitValue: 54, originalValue: 62, audience: 'alcohol' },
  { name: 'Iluminação cênica', quantity: 1, unitValue: 690, originalValue: 820, audience: 'organizers' },
  { name: 'Banda e sonorização', quantity: 1, unitValue: 1380, originalValue: 1550, audience: 'all' },
  { name: 'Brindes personalizados', quantity: 14, unitValue: 32.5, originalValue: 39, audience: 'all' },
  { name: 'Transporte noturno', quantity: 4, unitValue: 118, originalValue: 135, audience: 'organizers' }
];

const itemSeeds = [
  ['Caixa térmica grande', 2, 90, 'delivered'],
  ['Caixa de som Bluetooth', 1, 120, 'confirmed'],
  ['Jogos e baralhos', 3, 45, 'confirmed'],
  ['Cadeiras extras', 8, 80, 'pending'],
  ['Guardanapos e toalhas', 6, 38, 'delivered']
];

function parseEnv() {
  return readFileSync(resolve(rootDir, '.env'), 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .reduce((env, line) => {
      const index = line.indexOf('=');
      if (index > 0) env[line.slice(0, index).trim()] = line.slice(index + 1).trim().replace(/^["']|["']$/g, '');
      return env;
    }, {});
}

async function ensureParticipants(client, event) {
  const current = await client.query('select * from public.event_participants where event_id = $1 order by created_at, id', [event.id]);
  const targetCount = Math.max(14, current.rowCount);
  let seedIndex = 0;

  while (current.rows.length < targetCount && seedIndex < participantSeeds.length) {
    const [name, emailPrefix] = participantSeeds[seedIndex];
    seedIndex += 1;
    const email = `${emailPrefix}.${event.id.slice(0, 6)}@demo.local`;
    if (current.rows.some((participant) => participant.email === email || participant.name === name)) continue;
    const inserted = await client.query(`
      insert into public.event_participants (event_id, name, email, phone, status)
      values ($1, $2, $3, $4, $5)
      returning *
    `, [event.id, name, email, `(51) 99${String(seedIndex).padStart(3, '0')}-${String(3100 + seedIndex)}`, seedIndex % 5 === 0 ? 'pending' : 'confirmed']);
    current.rows.push(inserted.rows[0]);
  }

  await client.query('update public.events set expected_participants = greatest(expected_participants, $2) where id = $1', [event.id, current.rows.length + 4]);
  return current.rows;
}

async function ensureGroup(client, eventId, name, description, participants) {
  await client.query(`
    insert into public.consumption_groups (event_id, name, description, kind)
    values ($1, $2, $3, 'custom')
    on conflict do nothing
  `, [eventId, name, description]);
  const group = await client.query('select * from public.consumption_groups where event_id = $1 and lower(name) = lower($2)', [eventId, name]);
  const groupId = group.rows[0].id;

  for (const participant of participants) {
    await client.query(`
      insert into public.consumption_group_members (event_id, group_id, participant_id)
      values ($1, $2, $3)
      on conflict (group_id, participant_id) do nothing
    `, [eventId, groupId, participant.id]);
  }
  return groupId;
}

async function ensurePurchases(client, event, participants, groups) {
  const category = String(event.category).toLowerCase();
  const templates = category.includes('churrasco')
    ? barbecuePurchases
    : category.includes('casamento')
      ? weddingPurchases
      : category.includes('corporativo')
        ? corporatePurchases
        : category.includes('viagem')
          ? travelPurchases
          : category.includes('confraterniza')
            ? celebrationPurchases
            : genericPurchases;
  const existing = await client.query('select * from public.purchases where event_id = $1 order by created_at, id', [event.id]);
  const purchases = [...existing.rows];

  for (let index = 0; index < templates.length; index += 1) {
    const template = templates[index];
    if (purchases.some((purchase) => purchase.name === template.name)) continue;
    const buyer = participants[(index + 1) % participants.length];
    const inserted = await client.query(`
      insert into public.purchases (event_id, participant_id, name, quantity, unit_value, total_value, original_unit_value, purchased_at)
      values ($1, $2, $3, $4, $5, 0, $6, now() - ($7::int * interval '1 day'))
      returning *
    `, [event.id, buyer.id, template.name, template.quantity, template.unitValue, template.originalValue, templates.length - index]);
    const purchase = inserted.rows[0];
    purchases.push(purchase);

    let consumers = participants;
    let sourceGroupId = null;
    if (template.audience === 'alcohol') {
      consumers = participants.filter((_, participantIndex) => participantIndex % 4 !== 2);
      sourceGroupId = groups.alcohol;
    } else if (template.audience === 'vegetarian') {
      consumers = participants.filter((_, participantIndex) => participantIndex % 4 === 2 || participantIndex === 0);
      sourceGroupId = groups.vegetarian;
    } else if (template.audience === 'organizers') {
      consumers = participants.slice(0, 4);
      sourceGroupId = groups.organizers;
    }

    for (const consumer of consumers) {
      await client.query(`
        insert into public.purchase_consumers (event_id, purchase_id, participant_id, source_group_id)
        values ($1, $2, $3, $4)
        on conflict (purchase_id, participant_id) do nothing
      `, [event.id, purchase.id, consumer.id, sourceGroupId]);
    }
  }

  return purchases;
}

async function ensureItems(client, eventId, participants) {
  for (let index = 0; index < itemSeeds.length; index += 1) {
    const [name, quantity, contributionValue, status] = itemSeeds[index];
    const responsible = participants[(index + 2) % participants.length];
    const existing = await client.query(
      'update public.items_to_bring set participant_id = $3, contribution_value = $4, status = $5, updated_at = now() where event_id = $1 and name = $2',
      [eventId, name, responsible.id, contributionValue, status]
    );
    if (existing.rowCount) continue;
    await client.query(`
      insert into public.items_to_bring (event_id, participant_id, name, quantity, contribution_value, status)
      values ($1, $2, $3, $4, $5, $6)
    `, [eventId, responsible.id, name, quantity, contributionValue, status]);
  }
}

async function ensurePayments(client, eventId, participants) {
  const payments = [
    [participants[3], participants[0], 95, 'PIX'],
    [participants[5], participants[1], 72.5, 'Cartão'],
    [participants[8], participants[2], 60, 'Dinheiro'],
    [participants[10], participants[0], 110, 'PIX']
  ].filter(([payer, receiver]) => payer && receiver);

  for (const [payer, receiver, value, method] of payments) {
    await client.query(`
      insert into public.simulated_payments (event_id, payer_id, receiver_id, value, method, status, paid_at)
      select $1, $2, $3, $4, $5, 'paid', now()
      where not exists (
        select 1 from public.simulated_payments
        where event_id = $1 and payer_id = $2 and receiver_id = $3 and value = $4 and method = $5
      )
    `, [eventId, payer.id, receiver.id, value, method]);
  }
}

function adjustmentsFor(event) {
  const category = String(event.category).toLowerCase();
  if (category.includes('corporativo')) return { interest: 2, waste: 3.5 };
  if (category.includes('casamento')) return { interest: 1.5, waste: 5 };
  if (category.includes('viagem')) return { interest: 4, waste: 2.5 };
  if (category.includes('confraterniza')) return { interest: 2.75, waste: 7 };
  return { interest: 3.5, waste: 6 };
}

function shouldBeFullySettled(event) {
  return ['Retiro Corporativo Xiru', 'Festival de Inverno Xiru'].includes(event.name);
}

async function ensureFullySettledEvent(client, event, participants, adjustments) {
  if (!shouldBeFullySettled(event)) return;

  const purchases = await client.query('select * from public.purchases where event_id = $1', [event.id]);
  const purchaseConsumers = await client.query('select * from public.purchase_consumers where event_id = $1', [event.id]);
  const itemsToBring = await client.query('select * from public.items_to_bring where event_id = $1', [event.id]);
  const payments = await client.query('select * from public.simulated_payments where event_id = $1', [event.id]);
  const settlement = calculateSettlement({
    participants,
    purchases: purchases.rows,
    purchaseConsumers: purchaseConsumers.rows,
    payments: payments.rows,
    itemsToBring: itemsToBring.rows,
    adjustments,
    divisionMethod: event.division_method
  });

  for (let index = 0; index < settlement.length; index += 1) {
    const row = settlement[index];
    const remaining = calculateOutstanding(row.due, row.simulatedPaid, row.itemCredit);
    if (remaining <= 0) continue;
    const receiver = participants[(index + 1) % participants.length];
    await client.query(`
      insert into public.simulated_payments (event_id, payer_id, receiver_id, value, method, status, paid_at)
      values ($1, $2, $3, $4, 'PIX', 'paid', now())
    `, [event.id, row.participant.id, receiver.id, remaining]);
  }
}

async function getEventProgress(client, event, participants, adjustments) {
  const purchases = await client.query('select * from public.purchases where event_id = $1', [event.id]);
  const purchaseConsumers = await client.query('select * from public.purchase_consumers where event_id = $1', [event.id]);
  const itemsToBring = await client.query('select * from public.items_to_bring where event_id = $1', [event.id]);
  const payments = await client.query('select * from public.simulated_payments where event_id = $1', [event.id]);
  const settlement = calculateSettlement({
    participants,
    purchases: purchases.rows,
    purchaseConsumers: purchaseConsumers.rows,
    payments: payments.rows,
    itemsToBring: itemsToBring.rows,
    adjustments,
    divisionMethod: event.division_method
  });
  return calculatePaymentProgress(settlement);
}

async function enrichEvent(client, event) {
  await client.query('begin');
  try {
    const participants = await ensureParticipants(client, event);
    const groups = {
      alcohol: await ensureGroup(client, event.id, 'Bebidas alcoólicas', 'Pessoas que participam da divisão de bebidas com álcool.', participants.filter((_, index) => index % 4 !== 2)),
      vegetarian: await ensureGroup(client, event.id, 'Vegetarianos', 'Participantes que preferem opções sem carne.', participants.filter((_, index) => index % 4 === 2 || index === 0)),
      organizers: await ensureGroup(client, event.id, 'Equipe de organização', 'Pessoas responsáveis por logística e entregas.', participants.slice(0, 4))
    };
    await ensurePurchases(client, event, participants, groups);
    await ensureItems(client, event.id, participants);
    await ensurePayments(client, event.id, participants);
    const adjustments = adjustmentsFor(event);
    await client.query(`
      insert into public.event_financial_adjustments (event_id, interest_percent, waste_percent)
      values ($1, $2, $3)
      on conflict (event_id) do update
      set interest_percent = excluded.interest_percent,
          waste_percent = excluded.waste_percent,
          updated_at = now()
    `, [event.id, adjustments.interest, adjustments.waste]);
    const settlementAdjustments = {
      interest_percent: adjustments.interest,
      waste_percent: adjustments.waste
    };
    await ensureFullySettledEvent(client, event, participants, settlementAdjustments);
    const progress = await getEventProgress(client, event, participants, settlementAdjustments);
    await client.query('commit');
    return { ...progress, participantCount: participants.length };
  } catch (error) {
    await client.query('rollback');
    throw error;
  }
}

async function main() {
  const env = parseEnv();
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL não configurada.');
  const client = new Client({ connectionString: env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await client.connect();

  try {
    const user = await client.query('select id from auth.users where lower(email) = lower($1)', [demoEmail]);
    if (!user.rowCount) throw new Error(`Usuário demo não encontrado: ${demoEmail}`);
    const events = await client.query(`
      select * from public.events
      where organizer_id = $1 and status = 'open'
      order by event_date, created_at
    `, [user.rows[0].id]);
    if (!events.rowCount) throw new Error('A conta demo não possui eventos ativos.');

    const financialProgress = [];
    for (const event of events.rows) {
      const progress = await enrichEvent(client, event);
      financialProgress.push({
        evento: event.name,
        abatimentos: Number(progress.totalItemCredits).toFixed(2),
        em_aberto: Number(progress.pending).toFixed(2),
        quitados: `${progress.settledParticipants}/${progress.participantCount}`
      });
    }

    const summary = await client.query(`
      select event.name,
        event.status,
        (select count(*)::int from public.event_participants where event_id = event.id) as participants,
        (select count(*)::int from public.purchases where event_id = event.id) as purchases,
        (select coalesce(sum(total_value), 0)::numeric from public.purchases where event_id = event.id) as expenses,
        (select count(*)::int from public.consumption_groups where event_id = event.id) as groups,
        (select count(*)::int from public.items_to_bring where event_id = event.id) as items_to_bring,
        adjustment.interest_percent,
        adjustment.waste_percent
      from public.events event
      left join public.event_financial_adjustments adjustment on adjustment.event_id = event.id
      where event.organizer_id = $1
      order by event.status desc, event.event_date, event.created_at
    `, [user.rows[0].id]);

    console.table(summary.rows);
    console.table(financialProgress);
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(`Falha ao enriquecer eventos demo: ${error.message}`);
  process.exit(1);
});
