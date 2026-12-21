/**
 * Idempotent starter seed for `success_stories` using `public/images/students/*`.
 * Safe by default: runs in dry-run unless `--apply` is passed (and `--confirm-target=.env` for .env).
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(new URL("../package.json", import.meta.url));
const { neon } = require("@neondatabase/serverless");

const args = process.argv.slice(2);
const isApply = args.includes("--apply");
const envFileArg = args.find((a) => a.startsWith("--env-file="));
const envFileName = envFileArg ? envFileArg.split("=")[1] : ".env.local";
const confirmedProd = args.includes("--confirm-target=.env");

if (isApply && path.basename(envFileName) === ".env" && !confirmedProd) {
  console.error("Refusing to write to .env without --confirm-target=.env.");
  process.exit(1);
}

const envPath = path.resolve(process.cwd(), envFileName);
const fallbackEnv = fs.existsSync(envPath)
  ? envPath
  : path.resolve(process.cwd(), ".env");

const envVars = Object.fromEntries(
  fs
    .readFileSync(fallbackEnv, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => {
      const [k, ...v] = l.split("=");
      return [k.trim(), v.join("=").trim().replace(/^["']|["']$/g, "")];
    })
);

const dbUrl = envVars.NEON_DATABASE_URL || envVars.DATABASE_URL;
if (!dbUrl) {
  console.error("Missing NEON_DATABASE_URL.");
  process.exit(1);
}

// Placeholder starter profiles — replace/edit anytime via /admin/success-stories
const STARTER_STORIES = [
  {
    name: "Aarav Sharma",
    role_title: "SDE Intern",
    company: "TechNova Labs",
    program_slug: "full-stack-development",
    quote:
      "During the cohort, our mentor pushed us through real GitHub PR reviews, FastAPI services, and deployment pipelines.",
    image_url: "/images/students/student-aarav.jpg",
    sort_order: 0,
  },
  {
    name: "Ananya Deshmukh",
    role_title: "Associate Data Analyst",
    company: "FinEdge Global",
    program_slug: "data-analyst",
    quote:
      "Having two production-grade analytics dashboards live in my portfolio completely changed how interviewers engaged with me.",
    image_url: "/images/students/student-ananya.jpg",
    sort_order: 1,
  },
  {
    name: "Rohan Nair",
    role_title: "Backend Developer Intern",
    company: "CloudScale",
    program_slug: "full-stack-development",
    quote:
      "Building REST APIs with proper auth and debugging edge cases with mentors felt just like shipping inside a real product team.",
    image_url: "/images/students/student-rohan.jpg",
    sort_order: 2,
  },
  {
    name: "Sneha Kulkarni",
    role_title: "Data Engineering Trainee",
    company: "DataPulse",
    program_slug: "data-engineering",
    quote:
      "Hands-on SQL pipelines, Spark workflows, and weekly code reviews helped me transition smoothly into data engineering.",
    image_url: "/images/students/student-sneha.jpg",
    sort_order: 3,
  },
  {
    name: "Tanvi Malhotra",
    role_title: "Frontend Intern",
    company: "Craftworks Studio",
    program_slug: "full-stack-development",
    quote:
      "Turning real design systems into responsive React components alongside backend teammates was pure gold for interviews.",
    image_url: "/images/students/student-tanvi.jpg",
    sort_order: 4,
  },
  {
    name: "Vikram Goud",
    role_title: "Junior Data Analyst",
    company: "InfraLogic",
    program_slug: "data-analyst",
    quote:
      "Step-by-step lab sessions turned complex reporting and Python notebooks into skills I used on day one of my internship.",
    image_url: "/images/students/student-vikram.jpg",
    sort_order: 5,
  },
  {
    name: "Meera Kulkarni",
    role_title: "Analytics Engineer Intern",
    company: "NeuralPulse",
    program_slug: "data-engineering",
    quote:
      "Every monthly deliverable had clear review feedback so my GitHub actually proved I could build reliable data systems.",
    image_url: "/images/students/student-meera.jpg",
    sort_order: 6,
  },
  {
    name: "Karthik Sundaram",
    role_title: "Software Engineer Intern",
    company: "Vertex Systems",
    program_slug: "full-stack-development",
    quote:
      "Mock technical rounds and practical capstones gave me the clarity and confidence to clear campus placements.",
    image_url: "/images/students/student-karthik.jpg",
    sort_order: 7,
  },
];

async function queryWithRetry(sql, statement, params = []) {
  for (let i = 0; i < 4; i++) {
    try {
      return await sql.query(statement, params);
    } catch (err) {
      if (i === 3) throw err;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
}

async function main() {
  const sql = neon(dbUrl);

  const before = await queryWithRetry(
    sql,
    "SELECT COUNT(*)::int AS c FROM success_stories"
  );
  const progs = await queryWithRetry(sql, "SELECT id, slug FROM programs");
  const progMap = new Map(progs.map((r) => [r.slug, r.id]));

  const inserts = [];
  let alreadyPresent = 0;

  for (const item of STARTER_STORIES) {
    const existing = await queryWithRetry(
      sql,
      "SELECT id FROM success_stories WHERE name = $1 AND role_title = $2 LIMIT 1",
      [item.name, item.role_title]
    );
    if (existing.length > 0) {
      alreadyPresent++;
      continue;
    }
    inserts.push(item);
  }

  if (isApply && inserts.length > 0) {
    await sql.transaction(
      inserts.map((item) => {
        const pid = progMap.get(item.program_slug) || null;
        return sql`
          INSERT INTO success_stories
            (name, role_title, company, program_id, quote, image_url, is_published, sort_order)
          VALUES
            (${item.name}, ${item.role_title}, ${item.company}, ${pid}, ${item.quote}, ${item.image_url}, FALSE, ${item.sort_order})
        `;
      })
    );
  }

  const after = await queryWithRetry(
    sql,
    "SELECT COUNT(*)::int AS c FROM success_stories"
  );
  console.log(
    JSON.stringify({
      mode: isApply ? "apply" : "dry-run",
      beforeCount: before[0].c,
      afterCount: after[0].c,
      toInsert: inserts.length,
      alreadyPresent,
    })
  );
}

main().catch((err) => {
  console.error("SEED_STORIES_FAILED:", err);
  process.exit(1);
});
