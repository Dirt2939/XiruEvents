import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';

const { Client } = pg;
const rootDir = resolve(process.cwd());
const demoEmail = 'xiruevents.demo@gmail.com';

const activeEventSeeds = [
  {
    name: 'Retiro Corporativo Xiru',
    category: 'Corporativo',
    location: 'Canela, RS',
    eventDate: '2026-08-21',
    expectedParticipants: 24,
    divisionMethod: 'equal',
    colors: ['#B99042', '#19232A', '#E7C76E']
  },
  {
    name: 'Casamento Laura & Miguel',
    category: 'Casamento',
    location: 'Bento Gonçalves, RS',
    eventDate: '2026-09-19',
    expectedParticipants: 32,
    divisionMethod: 'by_consumption',
    colors: ['#D6B968', '#E8E1D4', '#8B6844']
  },
  {
    name: 'Expedição Serra Gaúcha',
    category: 'Viagem',
    location: 'Cambara do Sul, RS',
    eventDate: '2026-10-08',
    expectedParticipants: 18,
    divisionMethod: 'by_consumption',
    colors: ['#B49A55', '#24352E', '#D7C389']
  },
  {
    name: 'Festival de Inverno Xiru',
    category: 'Confraternização',
    location: 'Gramado, RS',
    eventDate: '2026-11-14',
    expectedParticipants: 28,
    divisionMethod: 'by_consumption',
    colors: ['#C9A646', '#391D24', '#E8B95B']
  }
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

function normalizedName(name) {
  return String(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(19|20)\d{2}\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

async function removeDuplicateClosedEvents(client, organizerId) {
  const result = await client.query(`
    select event.id, event.name,
      (select count(*) from public.event_participants where event_id = event.id)::int as participants,
      (select count(*) from public.purchases where event_id = event.id)::int as purchases,
      (select coalesce(sum(total_value), 0) from public.purchases where event_id = event.id)::numeric as expenses
    from public.events event
    where event.organizer_id = $1 and event.status = 'closed'
    order by event.created_at
  `, [organizerId]);

  const groups = new Map();
  result.rows.forEach((event) => {
    const key = normalizedName(event.name);
    groups.set(key, [...(groups.get(key) || []), event]);
  });

  const removed = [];
  for (const events of groups.values()) {
    if (events.length < 2) continue;
    const ranked = [...events].sort((a, b) => {
      const scoreA = Number(a.expenses) + a.purchases * 100 + a.participants * 10;
      const scoreB = Number(b.expenses) + b.purchases * 100 + b.participants * 10;
      return scoreB - scoreA;
    });
    const [, ...duplicates] = ranked;
    for (const duplicate of duplicates) {
      await client.query('alter table public.events disable trigger events_prevent_reopen');
      try {
        await client.query("update public.events set status = 'open', closed_at = null where id = $1", [duplicate.id]);
      } finally {
        await client.query('alter table public.events enable trigger events_prevent_reopen');
      }
      await client.query('delete from public.events where id = $1', [duplicate.id]);
      removed.push(duplicate.name);
    }
  }
  return removed;
}

async function ensureActiveEvents(client, organizerId) {
  const created = [];
  for (const seed of activeEventSeeds) {
    const exists = await client.query('select id from public.events where organizer_id = $1 and name = $2', [organizerId, seed.name]);
    if (exists.rowCount) continue;
    const inserted = await client.query(`
      insert into public.events (
        organizer_id, name, category, location, event_date, expected_participants,
        division_method, theme_color, theme_secondary, theme_accent, status
      ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'open')
      returning name
    `, [
      organizerId,
      seed.name,
      seed.category,
      seed.location,
      seed.eventDate,
      seed.expectedParticipants,
      seed.divisionMethod,
      ...seed.colors
    ]);
    created.push(inserted.rows[0].name);
  }
  return created;
}

async function main() {
  const env = parseEnv();
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL não configurada.');
  const client = new Client({ connectionString: env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await client.connect();
  await client.query('begin');

  try {
    const user = await client.query('select id from auth.users where lower(email) = lower($1)', [demoEmail]);
    if (!user.rowCount) throw new Error(`Usuário demo não encontrado: ${demoEmail}`);
    const removed = await removeDuplicateClosedEvents(client, user.rows[0].id);
    const created = await ensureActiveEvents(client, user.rows[0].id);
    await client.query('commit');
    console.log(`Duplicados removidos: ${removed.length ? removed.join(', ') : 'nenhum'}`);
    console.log(`Eventos ativos criados: ${created.length ? created.join(', ') : 'nenhum'}`);
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(`Falha ao reconciliar catálogo demo: ${error.message}`);
  process.exit(1);
});
