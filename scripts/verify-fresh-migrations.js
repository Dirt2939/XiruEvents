import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';

const { Client } = pg;
const rootDir = resolve(process.cwd());
const migrationsDir = resolve(rootDir, 'supabase/migrations');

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

async function main() {
  const env = parseEnv();
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL não configurada.');

  const client = new Client({ connectionString: env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await client.connect();
  await client.query('begin');

  try {
    await client.query('drop schema public cascade');
    await client.query('create schema public');
    await client.query('grant usage on schema public to postgres, anon, authenticated, service_role');
    await client.query('grant all on schema public to postgres, service_role');

    const files = readdirSync(migrationsDir).filter((file) => file.endsWith('.sql')).sort();
    for (const file of files) {
      await client.query(readFileSync(resolve(migrationsDir, file), 'utf8'));
      console.log(`OK  ${file}`);
    }

    const expected = [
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
    const result = await client.query("select tablename from pg_tables where schemaname = 'public' order by tablename");
    const actual = result.rows.map((row) => row.tablename);
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(`Schema recriado diverge do oficial: ${actual.join(', ')}`);
    }

    console.log('OK  as migrations recriam as 10 tabelas oficiais em ordem');
  } finally {
    await client.query('rollback');
    await client.end();
  }
}

main().catch((error) => {
  console.error(`FALHA  ${error.message}`);
  process.exit(1);
});
