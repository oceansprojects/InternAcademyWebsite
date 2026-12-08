import { neon } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

const args = process.argv.slice(2);
const envFileArg = args.find((a) => a.startsWith("--env-file="));
const envFileName = envFileArg ? envFileArg.split("=")[1] : ".env.local";
const confirmedProd = args.includes("--confirm-target=.env");

if (path.basename(envFileName) === ".env" && !confirmedProd) {
  console.error(
    "Refusing to target .env without explicit --confirm-target=.env flag. Use --env-file=.env.local by default."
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

const dbUrl = envVars.NEON_DATABASE_URL || envVars.DATABASE_URL;
if (!dbUrl) {
  console.error(`NEON_DATABASE_URL not found or empty in ${envFileName}.`);
  process.exit(1);
}

function askQuestion(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function askHiddenPassword(promptText) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    stdout.write(promptText);
    if (!stdin.isTTY) {
      const rl = readline.createInterface({ input: stdin, output: stdout });
      rl.question("", (ans) => {
        rl.close();
        resolve(ans);
      });
      return;
    }

    let password = "";
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    const onData = (ch) => {
      if (ch === "\n" || ch === "\r" || ch === "\u0004") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener("data", onData);
        stdout.write("\n");
        resolve(password);
      } else if (ch === "\u0003") {
        stdout.write("\nCancelled.\n");
        process.exit(1);
      } else if (ch === "\u007f" || ch === "\b") {
        if (password.length > 0) {
          password = password.slice(0, -1);
          stdout.write("\b \b");
        }
      } else {
        password += ch;
        stdout.write("*");
      }
    };
    stdin.on("data", onData);
  });
}

async function main() {
  console.log(`--- Local Admin Provisioning (target: ${envFileName}) ---`);
  const name = await askQuestion("Admin full name: ");
  const email = (await askQuestion("Admin email: ")).toLowerCase();
  const password = await askHiddenPassword("Admin password (min 10 chars): ");

  if (!name || !email || !email.includes("@")) {
    console.error("Valid name and email are required.");
    process.exit(1);
  }
  if (!password || password.length < 10) {
    console.error("Password must be at least 10 characters.");
    process.exit(1);
  }

  const sql = neon(dbUrl);
  const existing = await sql`
    SELECT id FROM users WHERE LOWER(email) = ${email} LIMIT 1
  `;
  if (existing.length > 0) {
    console.error(`Account with email "${email}" already exists.`);
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const inserted = await sql`
    INSERT INTO users (name, email, password_hash, oauth_provider, role, is_active)
    VALUES (${name}, ${email}, ${passwordHash}, 'credentials', 'admin', true)
    RETURNING id, name, email, role::text AS role
  `;

  console.log("Created admin user:", JSON.stringify(inserted[0]));
}

main().catch((err) => {
  console.error("Failed to create admin user:", err?.message || err);
  process.exit(1);
});
