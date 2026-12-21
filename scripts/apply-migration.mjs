import { Pool } from '@neondatabase/serverless';
import fs from 'fs';
import path from 'path';

const args = process.argv.slice(2);
const fileArg = args.find((a) => a.startsWith('--file='));
const envFileArg = args.find((a) => a.startsWith('--env-file='));
const isDryRun = args.includes('--dry-run');
const confirmedProd = args.includes('--confirm-target=.env');

if (!fileArg) {
  console.error('Usage: node scripts/apply-migration.mjs --file=database/migrations/014_...sql [--env-file=.env --confirm-target=.env]');
  process.exit(1);
}

const envFileName = envFileArg ? envFileArg.split('=')[1] : '.env.local';
if (path.basename(envFileName) === '.env' && !confirmedProd) {
  console.error('Refusing to target .env without explicit --confirm-target=.env flag.');
  process.exit(1);
}

const envPath = path.resolve(process.cwd(), envFileName);
if (!fs.existsSync(envPath)) {
  console.error(`Environment file not found: ${envPath}`);
  process.exit(1);
}

const envContent = fs.readFileSync(envPath, 'utf8');
const envVars = Object.fromEntries(
  envContent
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => {
      const idx = line.indexOf('=');
      if (idx === -1) return [line, ''];
      return [
        line.slice(0, idx).trim(),
        line.slice(idx + 1).trim().replace(/^["']|["']$/g, ''),
      ];
    })
);

const url = envVars.NEON_DATABASE_URL || envVars.DATABASE_URL;
if (!url) {
  console.error(`NEON_DATABASE_URL / DATABASE_URL missing in ${envFileName}`);
  process.exit(1);
}

const sqlPath = path.resolve(process.cwd(), fileArg.split('=')[1]);
if (!fs.existsSync(sqlPath)) {
  console.error(`SQL file not found: ${sqlPath}`);
  process.exit(1);
}

const SNAPSHOT_TABLES = [
  'programs',
  'enrollments',
  'enquiries',
  'internship_opportunities',
  'curriculum_modules',
  'program_projects',
  'blog_posts',
  'global_faqs',
];

async function getSnapshot(client) {
  const counts = {};
  for (const tbl of SNAPSHOT_TABLES) {
    const res = await client.query(`SELECT COUNT(*)::int AS cnt FROM ${tbl}`);
    counts[tbl] = res.rows[0]?.cnt ?? 0;
  }
  return counts;
}

const rawSql = fs.readFileSync(sqlPath, 'utf8');

async function main() {
  const migrationName = path.basename(sqlPath);
  console.log(`=== ${migrationName} (target=${envFileName}, host=${new URL(url).hostname}) ===`);

  if (isDryRun) {
    console.log('Dry run mode enabled. SQL length:', rawSql.length);
    process.exit(0);
  }

  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();

  try {
    const before = await getSnapshot(client);
    console.log('BEFORE_COUNTS:', JSON.stringify(before));

    await client.query('BEGIN');
    // Strip outer BEGIN/COMMIT lines inside file if present so outer transaction controls atomicity cleanly.
    const innerSql = rawSql
      .replace(/^\s*BEGIN\s*;\s*$/gim, '')
      .replace(/^\s*COMMIT\s*;\s*$/gim, '');
    await client.query(innerSql);
    await client.query('COMMIT');

    const after = await getSnapshot(client);
    console.log('AFTER_COUNTS: ', JSON.stringify(after));

    const diffs = {};
    let dropped = false;
    for (const tbl of SNAPSHOT_TABLES) {
      const delta = (after[tbl] ?? 0) - (before[tbl] ?? 0);
      if (delta !== 0) diffs[tbl] = delta;
      if (delta < 0) dropped = true;
    }
    console.log('DIFF:', Object.keys(diffs).length ? JSON.stringify(diffs) : '(no row-count changes)');

    if (dropped) {
      throw new Error('Row count decreased unexpectedly during migration!');
    }
    console.log(`✓ ${migrationName} committed cleanly.`);
  } catch (err) {
    try {
      await client.query('ROLLBACK');
      console.error('Transaction rolled back.');
    } catch {
      // Ignore rollback failure if connection closed
    }
    console.error(`✗ ${migrationName} failed:`, err?.message || err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
