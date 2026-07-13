import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';

const { Client } = pg;
const rootDir = resolve(process.cwd());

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

function assert(condition, message) {
  if (!condition) throw new Error(message);
  console.log(`OK  ${message}`);
}

async function main() {
  const env = parseEnv();
  assert(Boolean(env.DATABASE_URL), 'DATABASE_URL configurada');

  const client = new Client({ connectionString: env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await client.connect();

  try {
    const officialTables = [
      'consumption_group_members',
      'consumption_groups',
      'event_financial_adjustments',
      'event_participants',
      'events',
      'items_to_bring',
      'profiles',
      'purchase_consumers',
      'purchases',
      'simulated_payments'
    ];
    const tables = await client.query(`
      select tablename, rowsecurity
      from pg_tables
      where schemaname = 'public'
      order by tablename
    `);
    assert(JSON.stringify(tables.rows.map((row) => row.tablename)) === JSON.stringify(officialTables), 'o schema public possui somente as 10 tabelas oficiais');
    assert(tables.rows.every((row) => row.rowsecurity), 'RLS está habilitado em todas as tabelas oficiais');

    const itemContributionColumn = await client.query(`
      select is_nullable, column_default
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'items_to_bring'
        and column_name = 'contribution_value'
    `);
    assert(itemContributionColumn.rowCount === 1, 'itens a levar possuem valor de contribuição no schema oficial');

    const itemContributionConstraint = await client.query(`
      select 1
      from pg_constraint
      where conrelid = 'public.items_to_bring'::regclass
        and conname = 'items_to_bring_contribution_responsible_check'
    `);
    assert(itemContributionConstraint.rowCount === 1, 'valor de contribuição exige responsável no banco');

    const integrity = await client.query(`
      select
        count(*) filter (
          where event.division_method = 'by_consumption'
            and not exists (
              select 1 from public.purchase_consumers consumer
              where consumer.purchase_id = purchase.id
            )
        )::int as purchases_without_consumers,
        count(*) filter (where buyer.event_id <> purchase.event_id)::int as buyers_from_other_events
      from public.purchases purchase
      join public.events event on event.id = purchase.event_id
      join public.event_participants buyer on buyer.id = purchase.participant_id
    `);
    assert(integrity.rows[0].purchases_without_consumers === 0, 'todas as compras por consumo possuem participantes na divisão');
    assert(integrity.rows[0].buyers_from_other_events === 0, 'todos os compradores pertencem ao evento da compra');

    const crossEventLinks = await client.query(`
      select
        (select count(*) from public.purchase_consumers consumer
          join public.purchases purchase on purchase.id = consumer.purchase_id
          join public.event_participants participant on participant.id = consumer.participant_id
          where consumer.event_id <> purchase.event_id or consumer.event_id <> participant.event_id)::int as purchase_links,
        (select count(*) from public.consumption_group_members member
          join public.consumption_groups consumption_group on consumption_group.id = member.group_id
          join public.event_participants participant on participant.id = member.participant_id
          where member.event_id <> consumption_group.event_id or member.event_id <> participant.event_id)::int as group_links
    `);
    assert(crossEventLinks.rows[0].purchase_links === 0, 'divisões não possuem relacionamentos entre eventos diferentes');
    assert(crossEventLinks.rows[0].group_links === 0, 'grupos não possuem relacionamentos entre eventos diferentes');

    const duplicateLinks = await client.query(`
      select
        (select count(*) from (
          select purchase_id, participant_id from public.purchase_consumers
          group by purchase_id, participant_id having count(*) > 1
        ) duplicate_purchase)::int as purchase_links,
        (select count(*) from (
          select group_id, participant_id from public.consumption_group_members
          group by group_id, participant_id having count(*) > 1
        ) duplicate_group)::int as group_links
    `);
    assert(duplicateLinks.rows[0].purchase_links === 0, 'não existem participantes duplicados na mesma divisão');
    assert(duplicateLinks.rows[0].group_links === 0, 'não existem participantes duplicados no mesmo grupo');

    const migrationFiles = readdirSync(resolve(rootDir, 'supabase/migrations')).filter((file) => file.endsWith('.sql')).sort();
    const migrationRows = await client.query('select filename from xiru_internal.migrations order by filename');
    assert(JSON.stringify(migrationRows.rows.map((row) => row.filename)) === JSON.stringify(migrationFiles), 'o banco registra todas as migrations do repositório');

    const requiredFunctions = await client.query(`
      select proname
      from pg_proc
      join pg_namespace on pg_namespace.oid = pg_proc.pronamespace
      where pg_namespace.nspname = 'public'
        and proname = any($1::text[])
    `, [['create_purchase_with_consumers', 'replace_purchase_consumers', 'replace_consumption_group_members', 'prevent_closed_event_reopen']]);
    assert(requiredFunctions.rowCount === 4, 'as operações transacionais e a proteção de fechamento existem');
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(`FALHA  ${error.message}`);
  process.exit(1);
});
