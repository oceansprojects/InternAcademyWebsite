import { neon } from '@neondatabase/serverless';
import fs from 'fs';
import path from 'path';

const args = process.argv.slice(2);
const isRollback = args.includes('--rollback');
const isDryRun = args.includes('--dry-run');
const isForce = args.includes('--force');
const envFileArg = args.find((a) => a.startsWith('--env-file='));
const envFileName = envFileArg ? envFileArg.split('=')[1] : '.env.local';
const confirmedProd = args.includes('--confirm-target=.env');

if (path.basename(envFileName) === '.env' && !confirmedProd) {
  console.error(
    'Refusing to target .env without explicit --confirm-target=.env flag. Use .env.local (Neon dev branch) for Phases 1-9.'
  );
  process.exit(1);
}

const envPath = path.resolve(process.cwd(), envFileName);
if (!fs.existsSync(envPath)) {
  console.error(`Environment file not found: ${envPath}`);
  console.error('Create .env.local with your Neon dev branch NEON_DATABASE_URL.');
  process.exit(1);
}

const envContent = fs.readFileSync(envPath, 'utf8');
const envVars = Object.fromEntries(
  envContent
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => {
      const [key, ...vals] = line.split('=');
      return [key.trim(), vals.join('=').trim().replace(/^["']|["']$/g, '')];
    })
);

const url = envVars.NEON_DATABASE_URL || envVars.DATABASE_URL;
if (!url && !isDryRun) {
  console.error(`NEON_DATABASE_URL not found or empty in ${envFileName}.`);
  console.error('Paste your Neon dev branch connection string into .env.local before running.');
  process.exit(1);
}

/**
 * Splits a PostgreSQL script into individual executable statements while preserving
 * single-quoted strings, dollar-quoted blocks (e.g. $$ ... $$), and stripping comments.
 */
function splitSqlStatements(sqlText) {
  const statements = [];
  let current = '';
  let inSingleQuote = false;
  let dollarTag = null;
  let i = 0;

  while (i < sqlText.length) {
    const ch = sqlText[i];
    const next = sqlText[i + 1];

    // Line comment outside quotes/dollar blocks
    if (!inSingleQuote && !dollarTag && ch === '-' && next === '-') {
      while (i < sqlText.length && sqlText[i] !== '\n') {
        i++;
      }
      continue;
    }

    // Block comment outside quotes/dollar blocks
    if (!inSingleQuote && !dollarTag && ch === '/' && next === '*') {
      i += 2;
      while (i < sqlText.length && !(sqlText[i] === '*' && sqlText[i + 1] === '/')) {
        i++;
      }
      i += 2;
      continue;
    }

    // Single-quoted string
    if (!dollarTag && ch === "'") {
      current += ch;
      if (inSingleQuote && next === "'") {
        current += next;
        i += 2;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      i++;
      continue;
    }

    // Dollar-quoted block
    if (!inSingleQuote && ch === '$') {
      const rest = sqlText.slice(i);
      const match = rest.match(/^(\$[A-Za-z0-9_]*\$)/);
      if (match) {
        const tag = match[1];
        current += tag;
        i += tag.length;
        if (!dollarTag) {
          dollarTag = tag;
        } else if (dollarTag === tag) {
          dollarTag = null;
        }
        continue;
      }
    }

    // Statement terminator
    if (!inSingleQuote && !dollarTag && ch === ';') {
      const trimmed = current.trim();
      if (trimmed) {
        const upper = trimmed.toUpperCase();
        if (upper !== 'BEGIN' && upper !== 'COMMIT') {
          statements.push(trimmed);
        }
      }
      current = '';
      i++;
      continue;
    }

    current += ch;
    i++;
  }

  const trailing = current.trim();
  if (trailing) {
    const upper = trailing.toUpperCase();
    if (upper !== 'BEGIN' && upper !== 'COMMIT') {
      statements.push(trailing);
    }
  }

  return statements;
}

const sqlFile = isRollback
  ? path.join(process.cwd(), 'database', 'migrations', '013_enquiries.rollback.sql')
  : path.join(process.cwd(), 'database', 'migrations', '013_enquiries.sql');

const rawSql = fs.readFileSync(sqlFile, 'utf8');
const statements = splitSqlStatements(rawSql);

async function run() {
  const modeLabel = isRollback ? 'Rollback 013_enquiries' : 'Migration 013_enquiries';
  console.log(`--- ${modeLabel} (env: ${envFileName}, statements: ${statements.length}) ---`);

  if (isDryRun) {
    console.log('Dry run complete. Parsed statements:', statements.length);
    process.exit(0);
  }

  const sql = neon(url);

  if (isRollback && !isForce) {
    const existingTables = await sql`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name IN ('enquiries', 'colleges', 'cities')
    `;
    const nonEmpty = [];
    for (const row of existingTables) {
      const name = row.table_name;
      const countRes = await sql.query(`SELECT COUNT(*)::int AS count FROM ${name}`);
      const count = countRes[0]?.count ?? 0;
      if (count > 0) {
        nonEmpty.push(`${name}=${count}`);
      }
    }
    if (nonEmpty.length > 0) {
      console.error(
        `Refusing rollback because table(s) contain rows (${nonEmpty.join(', ')}). Pass --force to override.`
      );
      process.exit(1);
    }
  }

  await sql.transaction((txn) => statements.map((stmt) => txn.query(stmt)));
  console.log(`✓ ${modeLabel} executed atomically (${statements.length} statements).`);

  const tables = await sql`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name IN (
        'colleges',
        'cities',
        'enquiries',
        'program_enquiry_domains',
        'enquiry_rate_limits'
      )
    ORDER BY table_name
  `;
  console.log(
    'Present 013 tables:',
    tables.length ? tables.map((t) => t.table_name).join(', ') : '(none)'
  );

  if (!isRollback) {
    const constraints = await sql`
      SELECT conname
      FROM pg_constraint
      WHERE conrelid = 'enquiries'::regclass
        AND contype = 'c'
      ORDER BY conname
    `;
    console.log(
      'enquiries CHECK constraints:',
      constraints.map((c) => c.conname).join(', ')
    );
  }
}

run().catch((err) => {
  console.error('Migration script failed:', err.message || err);
  process.exit(1);
});
