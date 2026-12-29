import { createServer } from "http";
import { startDarshanRefreshLoop, stopDarshanRefreshLoop } from "./modules/darshan/darshan.refresh.js";
import { resumeAllActiveSessions, stopBillingTimers } from "./modules/chat/billing.js";
import { initSocketServer, clearPresenceTimers } from "./realtime/socketServer.js";
import { createShutdownController, installProcessHandlers } from "./utils/lifecycle.js";
import { startReconciliationJob, stopReconciliationJob } from "./modules/payment/reconciliation.job.js";
import { startSubscriptionWorker, stopSubscriptionWorker } from "./modules/subscriptions/subscription.worker.js";
import prisma from "@root/prisma.js";
import type { Express } from "express";

export function startServer(app: Express) {
  const port = process.env.PORT || 5001;

  // Wrapped (rather than a bare app.listen) so Socket.IO can attach to the same HTTP
  // server/port — Render only exposes one port per service.
  const httpServer = createServer(app);
  const io = initSocketServer(httpServer);

  // Graceful shutdown (SIGTERM/SIGINT) and fatal-error handling (uncaughtException / unhandledRejection).
  // Fatal errors do NOT keep the process serving: it logs, does a short cleanup, and exits non-zero so the
  // host restarts it; in-flight chats are recovered from database state by resumeAllActiveSessions().
  installProcessHandlers(
    process,
    createShutdownController({
      exit: (code) => process.exit(code),
      steps: [
        {
          name: "stop background timers",
          run: () => {
            stopBillingTimers();
            stopDarshanRefreshLoop();
            clearPresenceTimers();
            stopReconciliationJob();
          },
        },
        {
          // Disconnects every socket, then stops accepting HTTP and waits for in-flight requests.
          name: "close socket.io and http server",
          run: () =>
            new Promise<void>((resolve) => {
              httpServer.closeIdleConnections?.();
              const force = setTimeout(() => httpServer.closeAllConnections?.(), 3_000);
              force.unref();
              io.close(() => {
                clearTimeout(force);
                resolve(); // an already-closed server reports an error here; either way it is closed
              });
            }),
        },
        { name: "stop subscription worker", run: () => stopSubscriptionWorker() },
        { name: "disconnect database", run: () => prisma.$disconnect() },
      ],
    }),
  );

  startDarshanRefreshLoop();
  // SINGLE-INSTANCE RULE: chat presence, billing ticks and the expiry sweep assume exactly ONE
  // backend process (see resumeAllActiveSessions in modules/chat/billing.ts). Do not scale this
  // service horizontally without first moving presence to a shared store and electing one scheduler.
  resumeAllActiveSessions().catch((err) => console.error("[chat.billing] failed to resume active sessions:", err));
  startReconciliationJob(); // daily read-only ledger/stale-hold sweep; first run ~5 min after boot
  startSubscriptionWorker(); // offer purchases: saved webhooks and unresolved payments; sleeps until the next one is due

  httpServer.listen(port, () => {
    console.log(`✓ Server running on http://localhost:${port}`);
    console.log(`✓ API available at http://localhost:${port}/api`);
    console.log(`✓ Socket.IO ready on the same port`);
  });
}
