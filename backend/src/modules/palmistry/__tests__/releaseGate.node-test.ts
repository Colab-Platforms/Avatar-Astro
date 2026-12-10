import { test } from "node:test";
import assert from "node:assert/strict";
import { palmPreviewAllowed } from "../../../routes/palmReadingRoutes.js";

/**
 * ASTRO-CP6A §5 — Palmistry release gate is FAIL-CLOSED.
 *
 * Palmistry is publicly disabled. The platform feature system fails OPEN (a missing admin key defaults to
 * enabled; a DB error is swallowed), so the decisive gate is `palmPreviewAllowed`, which is independent of that
 * config. These tests assert that ANY config state other than the one explicit dev-preview combination DENIES,
 * and that production is always denied — a missing or failed config can never silently enable public Palmistry.
 */

const dev = (extra: Record<string, string | undefined> = {}): NodeJS.ProcessEnv =>
  ({ NODE_ENV: "development", PALMISTRY_LOCAL_PREVIEW: "1", ...extra }) as NodeJS.ProcessEnv;

test("ALLOWS only the explicit dev + preview-flag + loopback combination", () => {
  assert.equal(palmPreviewAllowed(dev(), "127.0.0.1"), true);
  assert.equal(palmPreviewAllowed(dev(), "::1"), true);
  assert.equal(palmPreviewAllowed(dev(), "::ffff:127.0.0.1"), true);
});

test("DENIES in production regardless of the admin feature flag (enabled/disabled/missing/failed)", () => {
  // Production: the gate ignores the fail-open feature switch entirely. Whatever state the admin key is in —
  // explicitly enabled, disabled, missing (defaults enabled), or unreadable (DB error → fail open) — the route
  // is closed because NODE_ENV is not development.
  for (const flag of ["1", undefined, "", "0"]) {
    assert.equal(palmPreviewAllowed({ NODE_ENV: "production", PALMISTRY_LOCAL_PREVIEW: flag } as NodeJS.ProcessEnv, "127.0.0.1"), false);
    assert.equal(palmPreviewAllowed({ NODE_ENV: "test", PALMISTRY_LOCAL_PREVIEW: flag } as NodeJS.ProcessEnv, "127.0.0.1"), false);
    assert.equal(palmPreviewAllowed({ PALMISTRY_LOCAL_PREVIEW: flag } as NodeJS.ProcessEnv, "127.0.0.1"), false); // NODE_ENV missing
  }
});

test("DENIES in development when the explicit preview flag is missing or not exactly '1'", () => {
  assert.equal(palmPreviewAllowed(dev({ PALMISTRY_LOCAL_PREVIEW: undefined }), "127.0.0.1"), false);
  assert.equal(palmPreviewAllowed(dev({ PALMISTRY_LOCAL_PREVIEW: "" }), "127.0.0.1"), false);
  assert.equal(palmPreviewAllowed(dev({ PALMISTRY_LOCAL_PREVIEW: "true" }), "127.0.0.1"), false);
  assert.equal(palmPreviewAllowed(dev({ PALMISTRY_LOCAL_PREVIEW: "0" }), "127.0.0.1"), false);
});

test("DENIES non-loopback callers even in a fully-enabled dev preview", () => {
  for (const addr of ["10.0.0.5", "203.0.113.9", "192.168.1.2", "::ffff:8.8.8.8", undefined]) {
    assert.equal(palmPreviewAllowed(dev(), addr), false);
  }
});
