// Runs a pass when there is something to do and sleeps otherwise. The hosted database suspends itself when idle, so nothing here
// may poll: after each pass it sleeps until the next job is due, or the idle limit, whichever comes first.
export interface PassResult { worked: number; nextDueAt: Date | null }

const RETRY_MS = 30_000;

export function createScheduler({ idleMs, run }: { idleMs: number; run: () => Promise<PassResult> }) {
  let timer: NodeJS.Timeout | null = null;
  let plannedFor = Infinity;
  let running: Promise<void> | null = null;
  let askedFor = Infinity;
  let failures = 0;
  let stopped = true;

  const plan = (at: number) => {
    if (stopped) return;
    if (running) { askedFor = Math.min(askedFor, at); return; }
    if (at >= plannedFor) return;
    if (timer) clearTimeout(timer);
    plannedFor = at;
    timer = setTimeout(() => { running = pass(); }, Math.max(0, at - Date.now()));
    timer.unref?.();
  };

  const pass = async () => {
    timer = null;
    plannedFor = askedFor = Infinity;
    let next = Infinity;
    try {
      const { nextDueAt } = await run();
      failures = 0;
      if (nextDueAt) next = nextDueAt.getTime();
    } catch (err) {
      next = Date.now() + Math.min(RETRY_MS * 2 ** failures++, idleMs);
      console.error("[subscriptions] worker pass failed, will retry:", err instanceof Error ? err.message : err);
    }
    running = null;
    plan(Math.min(next, askedFor, Date.now() + idleMs));
  };

  return {
    start() { if (stopped) { stopped = false; plan(Date.now()); } },
    wake() { plan(Date.now()); },
    wakeAt(at: Date) { plan(at.getTime()); },
    /** Resolves when the pass in progress, if any, has finished. */
    async stop() { stopped = true; if (timer) clearTimeout(timer); timer = null; plannedFor = Infinity; await running; },
  };
}

let listener: ((at: Date) => void) | null = null;
/** Set by the worker while it runs. */
export const onJobDue = (fn: ((at: Date) => void) | null) => { listener = fn; };
/** Tells the worker that something needs doing at this time. Without a worker (tests, scripts) the job simply waits in the database. */
export const jobDue = (at: Date) => listener?.(at);
