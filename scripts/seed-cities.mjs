import { neon } from '@neondatabase/serverless';
import fs from 'fs';
import path from 'path';

const args = process.argv.slice(2);
const isDryRun = args.includes('--dry-run');
const envFileArg = args.find((a) => a.startsWith('--env-file='));
const envFileName = envFileArg ? envFileArg.split('=')[1] : '.env.local';
const confirmedProd = args.includes('--confirm-target=.env');

const dataPath = path.join(process.cwd(), 'data', 'cities', 'cities.json');
if (!fs.existsSync(dataPath)) {
  console.error(`Cities dataset not found: ${dataPath}`);
  process.exit(1);
}

const rawCities = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

function validateCities(rows) {
  const seenKeys = new Set();
  const errors = [];
  let aliasCount = 0;

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!r.name || !r.normalized_name || !r.state_name || !r.state_code || !r.source) {
      errors.push(`Row ${i}: missing required field`);
      continue;
    }
    if (!/^[A-Z]{2}$/.test(r.state_code)) {
      errors.push(`Row ${i}: invalid state_code "${r.state_code}"`);
    }
    const key = `${r.normalized_name}|${r.state_code}`;
    if (seenKeys.has(key)) {
      errors.push(`Row ${i}: duplicate (normalized_name, state_code) -> ${key}`);
    }
    seenKeys.add(key);

    if (Array.isArray(r.aliases)) {
      if (r.aliases.length > 5) {
        errors.push(`Row ${i}: ${r.name} has ${r.aliases.length} aliases (max 5)`);
      }
      for (const a of r.aliases) {
        if (typeof a !== 'string' || a.length < 3 || /[()]/.test(a) || !/^[A-Za-z0-9\s.\-']+$/.test(a)) {
          errors.push(`Row ${i}: invalid alias "${a}" on ${r.name}`);
        }
      }
      aliasCount += r.aliases.length;
    }
  }

  return { valid: errors.length === 0, errors, total: rows.length, uniqueKeys: seenKeys.size, aliasCount };
}

function loadDbUrlIfConfigured() {
  if (path.basename(envFileName) === '.env' && !confirmedProd) {
    return null;
  }
  const envPath = path.resolve(process.cwd(), envFileName);
  if (!fs.existsSync(envPath)) return null;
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
  return envVars.NEON_DATABASE_URL || envVars.DATABASE_URL || null;
}

const validation = validateCities(rawCities);
console.log(
  'Cities dataset validation:',
  JSON.stringify({
    valid: validation.valid,
    totalRows: validation.total,
    uniqueKeys: validation.uniqueKeys,
    totalAliases: validation.aliasCount,
    errorCount: validation.errors.length,
  })
);

if (!validation.valid) {
  console.error('Validation errors (first 10):', validation.errors.slice(0, 10));
  process.exit(1);
}

const activeCompositeKeys = rawCities.map((r) => `${r.normalized_name}|${r.state_code}`);
const SOURCE_BATCH_LABEL = 'GeoNames India (CC-BY 4.0)';

if (isDryRun) {
  const csn = rawCities.find((c) => c.normalized_name === 'chhatrapati sambhajinagar' && c.state_code === 'MH');
  console.log('Dry-run check OK. Sample Chhatrapati Sambhajinagar (MH):', JSON.stringify(csn));

  const dbUrl = envFileArg ? loadDbUrlIfConfigured() : null;
  if (dbUrl) {
    const sql = neon(dbUrl);
    const res = await sql`
      SELECT COUNT(*)::int AS would_deactivate
      FROM cities
      WHERE source = ${SOURCE_BATCH_LABEL}
        AND is_active = TRUE
        AND NOT ((normalized_name || '|' || state_code) = ANY(${activeCompositeKeys}::text[]))
    `;
    console.log(`Dry-run DB comparison (${envFileName}): would_upsert=${rawCities.length}, would_deactivate=${res[0].would_deactivate}`);
  } else {
    console.log(`Dry-run offline summary: would_upsert=${rawCities.length}, would_deactivate=N/A (pass --env-file=... to compare against DB)`);
  }
  console.log('Dry-run complete; 0 database writes performed.');
  process.exit(0);
}

if (path.basename(envFileName) === '.env' && !confirmedProd) {
  console.error('Refusing to target .env without explicit --confirm-target=.env flag.');
  process.exit(1);
}

const url = loadDbUrlIfConfigured();
if (!url) {
  console.error(`NEON_DATABASE_URL not found or empty in ${envFileName}.`);
  process.exit(1);
}

const sql = neon(url);

async function run() {
  const BATCH_SIZE = 200;
  let upserted = 0;

  for (let i = 0; i < rawCities.length; i += BATCH_SIZE) {
    const batch = rawCities.slice(i, i + BATCH_SIZE);
    const names = batch.map((r) => r.name);
    const normNames = batch.map((r) => r.normalized_name);
    const stateNames = batch.map((r) => r.state_name);
    const stateCodes = batch.map((r) => r.state_code);
    const aliasesJson = batch.map((r) => JSON.stringify(r.aliases || []));
    const normAliasesJson = batch.map((r) => JSON.stringify(r.normalized_aliases || []));
    const sources = batch.map((r) => r.source);

    const res = await sql`
      INSERT INTO cities (
        name,
        normalized_name,
        state_name,
        state_code,
        aliases,
        normalized_aliases,
        source,
        is_active
      )
      SELECT
        t.name,
        t.normalized_name,
        t.state_name,
        t.state_code,
        ARRAY(SELECT jsonb_array_elements_text(t.aliases_json::jsonb)),
        ARRAY(SELECT jsonb_array_elements_text(t.norm_aliases_json::jsonb)),
        t.source,
        TRUE
      FROM UNNEST(
        ${names}::text[],
        ${normNames}::text[],
        ${stateNames}::text[],
        ${stateCodes}::text[],
        ${aliasesJson}::text[],
        ${normAliasesJson}::text[],
        ${sources}::text[]
      ) AS t(name, normalized_name, state_name, state_code, aliases_json, norm_aliases_json, source)
      ON CONFLICT (normalized_name, state_code) DO UPDATE SET
        name = EXCLUDED.name,
        state_name = EXCLUDED.state_name,
        aliases = EXCLUDED.aliases,
        normalized_aliases = EXCLUDED.normalized_aliases,
        source = EXCLUDED.source,
        is_active = TRUE,
        updated_at = NOW()
      RETURNING id
    `;
    upserted += res.length;
  }

  // Soft-deactivate absent rows from the same official source batch (never hard-delete)
  const deactivated = await sql`
    UPDATE cities
    SET is_active = FALSE, updated_at = NOW()
    WHERE source = ${SOURCE_BATCH_LABEL}
      AND is_active = TRUE
      AND NOT ((normalized_name || '|' || state_code) = ANY(${activeCompositeKeys}::text[]))
    RETURNING id
  `;

  const totalDb = await sql`SELECT COUNT(*)::int AS count, COUNT(*) FILTER (WHERE is_active)::int AS active_count FROM cities`;
  console.log(
    `✓ Cities seed complete: upserted=${upserted}, soft_deactivated=${deactivated.length}, total_in_db=${totalDb[0].count}, active_in_db=${totalDb[0].active_count}`
  );
}

run().catch((err) => {
  console.error('Cities seed failed:', err.message || err);
  process.exit(1);
});
