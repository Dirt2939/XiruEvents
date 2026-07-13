import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';

const { Client } = pg;
const rootDir = resolve(process.cwd());
const migrationsDir = resolve(rootDir, 'supabase/migrations');

function parseEnv() {
  const envPath = resolve(rootDir, '.env');
  const file = readFileSync(envPath, 'utf8');
  return file
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .reduce((env, line) => {
      const index = line.indexOf('=');
      if (index === -1) return env;
      env[line.slice(0, index).trim()] = line.slice(index + 1).trim().replace(/^["']|["']$/g, '');
      return env;
    }, {});
}

async function main() {
  const env = parseEnv();
  if (!env.DATABASE_URL) {
    throw new Error('Adicione DATABASE_URL ao .env para aplicar migrações pelo terminal.');
  }

  const client = new Client({
    connectionString: env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });

  await client.connect();
  await client.query('create schema if not exists xiru_internal');
  await client.query(`
    create table if not exists xiru_internal.migrations (
      filename text primary key,
      applied_at timestamptz not null default now()
    )
  `);

  const files = readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  const appliedRows = await client.query('select filename from xiru_internal.migrations');
  const applied = new Set(appliedRows.rows.map((row) => row.filename));

  if (!applied.size) {
    const canonicalState = await client.query(`
      select
        to_regclass('public.purchase_consumers') is not null
        and to_regclass('public.items_to_bring') is not null
        and to_regclass('public.consumptions') is null
        and exists (
          select 1
          from information_schema.columns
          where table_schema = 'public'
            and table_name = 'events'
            and column_name = 'division_method'
        ) as ready
    `);

    if (canonicalState.rows[0]?.ready) {
      const baseline = files.filter((file) => file <= '20260712220000_remove_legacy_duplicate_model.sql');
      for (const file of baseline) {
        await client.query('insert into xiru_internal.migrations (filename) values ($1) on conflict do nothing', [file]);
        applied.add(file);
      }
      console.log(`Histórico inicializado a partir do schema canônico existente (${baseline.length} migrations).`);
    }
  }

  for (const file of files) {
    if (applied.has(file)) {
      console.log(`Ignorando ${file}: já aplicada.`);
      continue;
    }
    const sql = readFileSync(resolve(migrationsDir, file), 'utf8');
    console.log(`Aplicando ${file}...`);
    await client.query('begin');
    try {
      await client.query(sql);
      await client.query('insert into xiru_internal.migrations (filename) values ($1)', [file]);
      await client.query('commit');
    } catch (error) {
      await client.query('rollback');
      throw error;
    }
  }

  await client.end();
  console.log('Migrações aplicadas.');
}

main().catch((error) => {
  console.error('Falha ao aplicar migrações.');
  console.error(error.message);
  process.exit(1);
});
