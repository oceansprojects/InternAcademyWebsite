import { neon } from '@neondatabase/serverless';
import fs from 'fs';
import path from 'path';

const args = process.argv.slice(2);
const isDryRun = args.includes('--dry-run');
const envFileArg = args.find((a) => a.startsWith('--env-file='));
const envFileName = envFileArg ? envFileArg.split('=')[1] : '.env.local';
const confirmedProd = args.includes('--confirm-target=.env');

if (path.basename(envFileName) === '.env' && !confirmedProd) {
  console.error(
    'Refusing to target .env without explicit --confirm-target=.env flag.'
  );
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
  const existing = await sql`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name IN ('enquiries', 'colleges', 'cities', 'enquiry_rate_limits')
  `;
  const tableSet = new Set(existing.map((r) => r.table_name));

  const counts = {
    enquiries: 0,
    colleges: 0,
    cities: 0,
    enquiry_rate_limits: 0,
  };

  if (tableSet.has('enquiries')) {
    const r = await sql`
      SELECT COUNT(*)::int AS count
      FROM enquiries
      WHERE LOWER(email) LIKE '%@test.invalid'
         OR full_name LIKE 'ZZ-TEST%'
    `;
    counts.enquiries = r[0].count;
  }

  if (tableSet.has('colleges')) {
    const r = await sql`
      SELECT COUNT(*)::int AS count
      FROM colleges
      WHERE name LIKE 'ZZ-TEST%'
    `;
    counts.colleges = r[0].count;
  }

  if (tableSet.has('cities')) {
    const r = await sql`
      SELECT COUNT(*)::int AS count
      FROM cities
      WHERE name LIKE 'ZZ-TEST%'
    `;
    counts.cities = r[0].count;
  }

  if (tableSet.has('enquiry_rate_limits')) {
    const r = await sql`
      SELECT COUNT(*)::int AS count
      FROM enquiry_rate_limits
      WHERE rate_key LIKE 'zz-test:%'
         OR expires_at <= NOW()
    `;
    counts.enquiry_rate_limits = r[0].count;
  }

  console.log('Tagged test rows found:', JSON.stringify(counts));

  if (isDryRun) {
    console.log('Dry run only; no rows deleted.');
    return;
  }

  let deletedEnquiries = 0;
  let deletedColleges = 0;
  let deletedCities = 0;
  let deletedRateLimits = 0;

  if (counts.enquiries > 0) {
    const r = await sql`
      DELETE FROM enquiries
      WHERE LOWER(email) LIKE '%@test.invalid'
         OR full_name LIKE 'ZZ-TEST%'
      RETURNING id
    `;
    deletedEnquiries = r.length;
  }

  if (counts.colleges > 0) {
    const r = await sql`
      DELETE FROM colleges
      WHERE name LIKE 'ZZ-TEST%'
      RETURNING id
    `;
    deletedColleges = r.length;
  }

  if (counts.cities > 0) {
    const r = await sql`
      DELETE FROM cities
      WHERE name LIKE 'ZZ-TEST%'
      RETURNING id
    `;
    deletedCities = r.length;
  }

  if (counts.enquiry_rate_limits > 0) {
    const r = await sql`
      DELETE FROM enquiry_rate_limits
      WHERE rate_key LIKE 'zz-test:%'
         OR expires_at <= NOW()
      RETURNING rate_key
    `;
    deletedRateLimits = r.length;
  }

  console.log(
    'Deleted tagged test rows:',
    JSON.stringify({
      enquiries: deletedEnquiries,
      colleges: deletedColleges,
      cities: deletedCities,
      enquiry_rate_limits: deletedRateLimits,
    })
  );
}

run().catch((err) => {
  console.error('Cleanup failed:', err.message || err);
  process.exit(1);
});
