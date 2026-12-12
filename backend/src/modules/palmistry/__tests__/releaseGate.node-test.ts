import { test } from "node:test";
import assert from "node:assert/strict";
import { palmPreviewAllowed } from "../../../routes/palmReadingRoutes.js";

/**
 * ASTRO-CP6A §5 — Palmistry release gate is FAIL-CLOSED.
 *
 * Access is granted in exactly two ways: (1) the explicit production opt-in `PALMISTRY_PUBLIC_ENABLED=1`, or
 * (2) the local dev-preview combination (dev + PALMISTRY_LOCAL_PREVIEW=1 + loopback). The platform feature
 * system fails OPEN (a missing admin key defaults to enabled; a DB error is swallowed), so the decisive gate is
 * `palmPreviewAllowed`, which is independent of that config. These tests assert that WITHOUT the explicit
 * production opt-in, any config state other than the one dev-preview combination DENIES — a missing or failed
 * config can never silently enable public Palmistry.
 */

const dev = (extra: Record<string, string | undefined> = {}): NodeJS.ProcessEnv =>
  ({ NODE_ENV: "development", PALMISTRY_LOCAL_PREVIEW: "1", ...extra }) as NodeJS.ProcessEnv;

test("ALLOWS the explicit production opt-in (PALMISTRY_PUBLIC_ENABLED=1) regardless of NODE_ENV / caller", () => {
  assert.equal(palmPreviewAllowed({ NODE_ENV: "production", PALMISTRY_PUBLIC_ENABLED: "1" } as NodeJS.ProcessEnv, "203.0.113.9"), true);
  assert.equal(palmPreviewAllowed({ PALMISTRY_PUBLIC_ENABLED: "1" } as NodeJS.ProcessEnv, undefined), true);
});

test("DENIES the production opt-in when the flag is not exactly '1'", () => {
  for (const flag of [undefined, "", "0", "true"]) {
    assert.equal(palmPreviewAllowed({ NODE_ENV: "production", PALMISTRY_PUBLIC_ENABLED: flag } as NodeJS.ProcessEnv, "203.0.113.9"), false);
  }
});

test("ALLOWS the explicit dev + preview-flag + loopback combination", () => {
  assert.equal(palmPreviewAllowed(dev(), "127.0.0.1"), true);
  assert.equal(palmPreviewAllowed(dev(), "::1"), true);
  assert.equal(palmPreviewAllowed(dev(), "::ffff:127.0.0.1"), true);
});

test("DENIES in production (no public opt-in) regardless of the admin feature flag (enabled/disabled/missing/failed)", () => {
  // Production without PALMISTRY_PUBLIC_ENABLED: the gate ignores the fail-open feature switch entirely. Whatever
  // state the admin key is in — explicitly enabled, disabled, missing (defaults enabled), or unreadable (DB
  // error → fail open) — the route is closed because NODE_ENV is not development.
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
