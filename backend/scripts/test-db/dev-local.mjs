// Runs the API on this computer for trying things by hand: local database, pretend payments, no emails, no outside services.
//   npm run dev:local                then, in frontend/: npm run dev
//   npm run dev:local -- --fresh     the same, after deleting everything you made in the local database
// Nothing from backend/.env is used: every name in it is blanked here first, and dotenv never replaces a value that is already set.
// The data lives in its own database (mybhagya_local) in the test container, so running the test suites does not touch it.
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import pg from "pg";
import { BACKEND_DIR, TEST_DATABASE_URL, assertSafeTestDatabase } from "./config.mjs";

const DB = "mybhagya_local";
const adminUrl = assertSafeTestDatabase(TEST_DATABASE_URL, "test database");
const url = adminUrl.replace(/\/[^/]+$/, `/${DB}`);

const env = { ...process.env };
for (const file of [".env", ".env.local"]) {
  const full = path.join(BACKEND_DIR, file);
  if (!fs.existsSync(full)) continue;
  for (const line of fs.readFileSync(full, "utf8").split(/\r?\n/)) {
    const name = line.match(/^\s*(?:export\s+)?([A-Za-z_]\w*)\s*=/)?.[1];
    if (name) env[name] = "";
  }
}
Object.assign(env, {
  DATABASE_URL: url,
  NODE_ENV: "development",
  PORT: "5000",
  JWT_SECRET: "local-only-secret-not-used-anywhere-else",
  JWT_REFRESH_SECRET: "local-only-refresh-secret-not-used-anywhere-else",
  OTP_HMAC_SECRET: "local-only-otp-secret-not-used-anywhere-else",
  FRONTEND_URL: "http://localhost:8081",
  ALLOW_MOCK_PAYMENTS: "true",
  RAZORPAY_KEY_ID: "", RAZORPAY_KEY_SECRET: "", RAZORPAY_WEBHOOK_SECRET: "",
  RESEND_API_KEY: "", SMTP_FROM_EMAIL: "", SUBSCRIPTION_EMAILS_ENABLED: "", SENTRY_DSN: "",
});

const run = (cmd) => {
  if (spawnSync(cmd, { cwd: BACKEND_DIR, shell: true, stdio: "inherit", env }).status !== 0) { console.error(`Stopped: "${cmd}" failed.`); process.exit(1); }
};
async function query(connectionString, work) {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try { return await work(client); } finally { await client.end(); }
}

run("node scripts/test-db/up.mjs");
await query(adminUrl, async (c) => {
  if (process.argv.includes("--fresh")) await c.query(`DROP DATABASE IF EXISTS ${DB} WITH (FORCE)`);
  if (!(await c.query("select 1 from pg_database where datname = $1", [DB])).rowCount) await c.query(`CREATE DATABASE ${DB}`);
});
run("npx prisma generate");
run("npx prisma db push");
await query(url, async (c) => {
  for (const file of ["custom_db_objects.sql", "astrologer_partial_indexes.sql"]) await c.query(fs.readFileSync(path.join(BACKEND_DIR, "prisma", "sql", file), "utf8"));
});
run("npx tsx scripts/test-db/local-data.ts");

const server = spawn("npx tsx watch src/index.ts", { cwd: BACKEND_DIR, shell: true, stdio: "inherit", env });
server.on("exit", (code) => process.exit(code ?? 0));
