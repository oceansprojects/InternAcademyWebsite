import { neon } from "@neondatabase/serverless";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const isDryRun = args.includes("--dry-run");
const envFileArg = args.find((a) => a.startsWith("--env-file="));
const envFileName = envFileArg ? envFileArg.split("=")[1] : ".env.local";
const confirmedProd = args.includes("--confirm-target=.env");

if (path.basename(envFileName) === ".env" && !confirmedProd) {
  console.error(
    "Refusing to target .env without explicit --confirm-target=.env flag."
  );
  process.exit(1);
}

const envPath = path.resolve(process.cwd(), envFileName);
if (!fs.existsSync(envPath)) {
  console.error(`Environment file not found: ${envPath}`);
  process.exit(1);
}

const envContent = fs.readFileSync(envPath, "utf8");
const envVars = Object.fromEntries(
  envContent
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const [key, ...vals] = line.split("=");
      return [key.trim(), vals.join("=").trim().replace(/^["']|["']$/g, "")];
    })
);

const url = envVars.NEON_DATABASE_URL || envVars.DATABASE_URL;
if (!url && !isDryRun) {
  console.error(`NEON_DATABASE_URL not found or empty in ${envFileName}.`);
  process.exit(1);
}

const sqlPath = path.join(
  process.cwd(),
  "docs",
  "proposals",
  "seed_program_enquiry_domains.sql"
);
if (!fs.existsSync(sqlPath)) {
  console.error(`SQL file not found: ${sqlPath}`);
  process.exit(1);
}

const statements = fs
  .readFileSync(sqlPath, "utf8")
  .replace(/--[^\n]*/g, "")
  .split(";")
  .map((s) => s.trim())
  .filter((s) => s && !/^(BEGIN|COMMIT)$/i.test(s));

async function run() {
  console.log(
    `--- Applying domain mapping seed (env: ${envFileName}, statements: ${statements.length}) ---`
  );
  if (isDryRun) {
    console.log("Dry run complete; statements:", statements);
    return;
  }

  const sql = neon(url);
  await sql.transaction((txn) => statements.map((stmt) => txn.query(stmt)));

  const rows = await sql`
    SELECT p.slug, d.domain_key
    FROM program_enquiry_domains d
    JOIN programs p ON p.id = d.program_id
    ORDER BY p.slug ASC, d.domain_key ASC
  `;
  console.log("program_enquiry_domains rows:", JSON.stringify(rows, null, 2));
}

run().catch((err) => {
  console.error("Domain mapping seed failed:", err?.message || err);
  process.exit(1);
});
