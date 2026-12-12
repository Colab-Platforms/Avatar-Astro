/**
 * Import this FIRST in any test that is meant to run without a database (before any import that can reach `prisma.ts`).
 *
 * `prisma.ts` starts with `import "dotenv/config"`, so a route or service import silently loads the developer's real `.env` (the
 * production DATABASE_URL and provider keys). Unless a disposable LOCAL database was explicitly provided through TEST_DATABASE_URL,
 * this module makes that impossible: dotenv is pointed at a missing file, DATABASE_URL becomes an unreachable loopback address,
 * provider secrets are blanked, and every non-loopback connection (or one aimed at the database port) is refused and recorded.
 * A test that then needs a database fails fast and loudly instead of reaching one.
 */
import { createRequire } from "node:module";

const TEST_DB = process.env.TEST_DATABASE_URL || "";
const localDatabaseProvided = /@(127\.0\.0\.1|localhost)(:|\/)/.test(TEST_DB);

if (!localDatabaseProvided) {
  createRequire(import.meta.url)("./forbidDatabase.cjs");
}

export const databaseForbidden = !localDatabaseProvided;
