import { neon } from '@neondatabase/serverless';
import fs from 'fs';
import path from 'path';

const args = process.argv.slice(2);
const isDryRun = args.includes('--dry-run');
const envFileArg = args.find((a) => a.startsWith('--env-file='));
const envFileName = envFileArg ? envFileArg.split('=')[1] : '.env.local';
const confirmedProd = args.includes('--confirm-target=.env');

const dataPath = path.join(process.cwd(), 'data', 'colleges', 'colleges.json');
if (!fs.existsSync(dataPath)) {
  console.error(`Colleges dataset not found: ${dataPath}`);
  process.exit(1);
}

const rawColleges = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

function validateColleges(rows) {
  const seenKeys = new Set();
  const errors = [];
  const typeCounts = {};

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!r.name || !r.normalized_name || !r.institution_type || !r.city || !r.state || !r.source || !r.source_url || !r.verified_on) {
      errors.push(`Row ${i}: missing required field (${r.name || 'unnamed'})`);
      continue;
    }
    if (r.normalized_name === 'other college' || r.normalized_name === 'other') {
      errors.push(`Row ${i}: forbidden "Other College" placeholder row`);
    }
    if (typeof r.distance_km_from_aurangabad !== 'number' || r.distance_km_from_aurangabad > 100.0) {
      errors.push(`Row ${i}: distance ${r.distance_km_from_aurangabad} exceeds 100 km`);
    }
    const key = `${r.normalized_name}|${r.city.toLowerCase()}`;
    if (seenKeys.has(key)) {
      errors.push(`Row ${i}: duplicate (normalized_name, city) -> ${key}`);
    }
    seenKeys.add(key);
    typeCounts[r.institution_type] = (typeCounts[r.institution_type] || 0) + 1;
  }

  return { valid: errors.length === 0, errors, total: rows.length, uniqueKeys: seenKeys.size, typeCounts };
}

const validation = validateColleges(rawColleges);
console.log('Colleges dataset validation:', JSON.stringify({
  valid: validation.valid,
  totalRows: validation.total,
  uniqueKeys: validation.uniqueKeys,
  typeCounts: validation.typeCounts,
  errorCount: validation.errors.length,
}));

if (!validation.valid) {
  console.error('Validation errors (first 10):', validation.errors.slice(0, 10));
  process.exit(1);
}

if (isDryRun) {
  console.log('Dry-run check OK. Sample record:', JSON.stringify(rawColleges[0]));
  console.log('Dry-run complete; 0 database writes performed.');
  process.exit(0);
}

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
      const [key, ...vals] = line.split('=');
      return [key.trim(), vals.join('=').trim().replace(/^["']|["']$/g, '')];
    })
);

const url = envVars.NEON_DATABASE_URL || envVars.DATABASE_URL;
if (!url) {
  console.error(`NEON_DATABASE_URL not found or empty in ${envFileName}.`);
  process.exit(1);
}

const sql = neon(url);

async function run() {
  const BATCH_SIZE = 100;
  let upserted = 0;

  for (let i = 0; i < rawColleges.length; i += BATCH_SIZE) {
    const batch = rawColleges.slice(i, i + BATCH_SIZE);
    const names = batch.map((r) => r.name);
    const normNames = batch.map((r) => r.normalized_name);
    const aliasesJson = batch.map((r) => JSON.stringify(r.aliases || []));
    const normAliasesJson = batch.map((r) => JSON.stringify(r.normalized_aliases || []));
    const types = batch.map((r) => r.institution_type);
    const affiliations = batch.map((r) => r.affiliation || null);
    const cities = batch.map((r) => r.city);
    const districts = batch.map((r) => r.district || null);
    const states = batch.map((r) => r.state);
    const lats = batch.map((r) => r.latitude ?? null);
    const lons = batch.map((r) => r.longitude ?? null);
    const dists = batch.map((r) => r.distance_km_from_aurangabad ?? null);
    const sources = batch.map((r) => r.source);
    const sourceUrls = batch.map((r) => r.source_url || null);
    const verifiedOns = batch.map((r) => r.verified_on || null);

    const res = await sql`
      INSERT INTO colleges (
        name,
        normalized_name,
        aliases,
        normalized_aliases,
        institution_type,
        affiliation,
        city,
        district,
        state,
        latitude,
        longitude,
        distance_km_from_aurangabad,
        source,
        source_url,
        verified_on,
        is_active
      )
      SELECT
        t.name,
        t.normalized_name,
        ARRAY(SELECT jsonb_array_elements_text(t.aliases_json::jsonb)),
        ARRAY(SELECT jsonb_array_elements_text(t.norm_aliases_json::jsonb)),
        t.institution_type,
        t.affiliation,
        t.city,
        t.district,
        t.state,
        t.latitude,
        t.longitude,
        t.distance_km_from_aurangabad,
        t.source,
        t.source_url,
        t.verified_on::date,
        TRUE
      FROM UNNEST(
        ${names}::text[],
        ${normNames}::text[],
        ${aliasesJson}::text[],
        ${normAliasesJson}::text[],
        ${types}::text[],
        ${affiliations}::text[],
        ${cities}::text[],
        ${districts}::text[],
        ${states}::text[],
        ${lats}::double precision[],
        ${lons}::double precision[],
        ${dists}::numeric[],
        ${sources}::text[],
        ${sourceUrls}::text[],
        ${verifiedOns}::text[]
      ) AS t(
        name, normalized_name, aliases_json, norm_aliases_json, institution_type,
        affiliation, city, district, state, latitude, longitude,
        distance_km_from_aurangabad, source, source_url, verified_on
      )
      ON CONFLICT (normalized_name, city) DO UPDATE SET
        name = EXCLUDED.name,
        aliases = EXCLUDED.aliases,
        normalized_aliases = EXCLUDED.normalized_aliases,
        institution_type = EXCLUDED.institution_type,
        affiliation = EXCLUDED.affiliation,
        district = EXCLUDED.district,
        state = EXCLUDED.state,
        latitude = EXCLUDED.latitude,
        longitude = EXCLUDED.longitude,
        distance_km_from_aurangabad = EXCLUDED.distance_km_from_aurangabad,
        source = EXCLUDED.source,
        source_url = EXCLUDED.source_url,
        verified_on = EXCLUDED.verified_on,
        is_active = TRUE,
        updated_at = NOW()
      RETURNING id
    `;
    upserted += res.length;
  }

  const totalDb = await sql`SELECT COUNT(*)::int AS count FROM colleges`;
  console.log(`✓ Colleges seed complete: processed=${upserted}, total_in_db=${totalDb[0].count}`);
}

run().catch((err) => {
  console.error('Colleges seed failed:', err.message || err);
  process.exit(1);
});
