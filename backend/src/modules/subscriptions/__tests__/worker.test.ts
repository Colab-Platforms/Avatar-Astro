import { mock, test } from "node:test";
import assert from "node:assert/strict";
import { createScheduler } from "../scheduler.js";

const tick = async (ms: number) => { mock.timers.tick(ms); for (let i = 0; i < 10; i++) await Promise.resolve(); };

test("35: the worker sleeps until the next job is due, or the idle limit, and never polls", async () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_000_000 });
  try {
    let passes = 0;
    let next: Date | null = null;
    const s = createScheduler({ idleMs: 30 * 60_000, run: async () => { passes++; return { worked: 0, nextDueAt: next }; } });
    s.start();
    await tick(0);
    assert.equal(passes, 1, "one pass at start, to pick up anything left by a restart");
    await tick(29 * 60_000);
    assert.equal(passes, 1);
    next = new Date(Date.now() + 60_000 + 5 * 60_000);
    await tick(60_000);
    assert.equal(passes, 2);
    next = null;
    await tick(4 * 60_000);
    assert.equal(passes, 2);
    await tick(60_000);
    assert.equal(passes, 3, "it wakes exactly when the job is due");
    s.wakeAt(new Date(Date.now() + 2 * 60_000));
    await tick(2 * 60_000);
    assert.equal(passes, 4, "a job created meanwhile brings the next pass forward");
    s.wake();
    await tick(0);
    assert.equal(passes, 5);
    s.stop();
    s.wake();
    await tick(60 * 60_000);
    assert.equal(passes, 5);
  } finally { mock.timers.reset(); }
});

test("a failing pass is tried again after a pause that grows, never in a tight loop", async () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_000_000 });
  const quiet = console.error; console.error = () => {};
  try {
    let passes = 0;
    const s = createScheduler({ idleMs: 30 * 60_000, run: async () => { passes++; throw new Error("database away"); } });
    s.start();
    await tick(0);
    await tick(29_000);
    assert.equal(passes, 1);
    await tick(1_000);
    assert.equal(passes, 2);
    await tick(59_000);
    assert.equal(passes, 2);
    await tick(1_000);
    assert.equal(passes, 3);
    s.stop();
  } finally { console.error = quiet; mock.timers.reset(); }
});
