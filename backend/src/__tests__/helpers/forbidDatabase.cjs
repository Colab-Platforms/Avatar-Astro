/**
 * Preload for tests that must never touch a database, a provider or the network (`node --require ./forbidDatabase.cjs`).
 *
 * Why it exists: `prisma.ts` begins with `import "dotenv/config"`, so importing it from ANY module loads the developer's real `.env`
 * (the production DATABASE_URL and every provider key) into the test process. A test that "does not use the database" but reaches
 * billing or a service that does can then query the real database. This guard makes that impossible:
 *
 *   1. DOTENV_CONFIG_PATH points at a file that does not exist, so `dotenv/config` loads nothing.
 *   2. DATABASE_URL is set to an unreachable loopback address and every known provider/secret variable is blanked.
 *   3. net.Socket#connect is wrapped: any connection to a non-loopback host, or to the database port, is refused and recorded; the
 *      process then exits non-zero even if the test swallowed the error.
 *
 * Connections to a loopback port the test itself opened (an in-process HTTP server) are allowed.
 */
"use strict";
const net = require("node:net");
const GUARD_DB_PORT = 1;
process.env.DOTENV_CONFIG_PATH = "__forbid_database_no_such_env_file__";
process.env.DATABASE_URL = `postgresql://forbidden:forbidden@127.0.0.1:${GUARD_DB_PORT}/forbidden`;
for (const k of Object.keys(process.env)) if (/(_API_KEY|_SECRET|_TOKEN|PASSWORD|DIRECT_URL|REDIS_URL|MONGO)/i.test(k) && k !== "DOTENV_CONFIG_PATH") process.env[k] = "";
for (const k of ["GROQ_API_KEY","OPENROUTER_API_KEY","OPENAI_API_KEY","ELEVENLABS_API_KEY","RAZORPAY_KEY_SECRET","JWT_SECRET_PLACEHOLDER"]) if (process.env[k] === undefined) process.env[k] = "";
process.env.NODE_ENV = process.env.NODE_ENV || "test";

const violations = [];
const isLoopback = (h) => !h || h === "localhost" || h === "127.0.0.1" || h === "::1" || h === "0.0.0.0" || h === "::";
const original = net.Socket.prototype.connect;
net.Socket.prototype.connect = function guarded(...args) {
  let host, port;
  // net.connect() hands over normalised arguments: [[options, callback]]; Socket#connect may also be called directly.
  let a = args[0];
  if (Array.isArray(a)) a = a[0];
  if (a && typeof a === "object") { host = a.host; port = a.port; if (a.path) return original.apply(this, args); }
  else if (typeof a === "number" || typeof a === "string") { port = Number(a); host = typeof args[1] === "string" ? args[1] : undefined; }
  if (!isLoopback(host) || Number(port) === GUARD_DB_PORT || Number(port) === 5432) {
    const msg = `[forbidDatabase] BLOCKED connection to ${host ?? "localhost"}:${port}`;
    violations.push(msg);
    process.stderr.write(msg + "\n");
    const err = new Error(msg); err.code = "EFORBIDDEN";
    process.nextTick(() => this.destroy(err));
    return this;
  }
  return original.apply(this, args);
};
process.on("exit", (code) => {
  if (violations.length && code === 0) { process.stderr.write(`[forbidDatabase] ${violations.length} blocked connection attempt(s): this test run tried to reach a database or the network.\n`); process.exitCode = 97; }
});
