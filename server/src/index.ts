import { createApp } from "./app";
import { env } from "./utils/env";
import { prisma } from "./utils/prisma";
import { logError, logInfo } from "./utils/logger";
import { purgeExpiredAuditLogs } from "./services/auditLog";
import { purgeExpiredRateLimitBuckets } from "./middleware/rateLimit";

async function start(): Promise<void> {
  // eslint-disable-next-line no-console
  console.log('test log');
  try {
    await prisma.$connect();
    logInfo("database.connected");

    let auditRetentionRunning = false;
    const runAuditRetention = async () => {
      if (auditRetentionRunning) return;
      auditRetentionRunning = true;
      try {
        await purgeExpiredAuditLogs();
        await purgeExpiredRateLimitBuckets();
      } catch (error) {
        logError("audit_log.retention.failed", error);
      } finally {
        auditRetentionRunning = false;
      }
    };
    void runAuditRetention();
    const auditRetentionTimer = setInterval(() => void runAuditRetention(), 24 * 60 * 60 * 1000);
    auditRetentionTimer.unref();

    const app = createApp();
    const server = app.listen(env.PORT, () => {
      // eslint-disable-next-line no-console
      console.log(`Sky Vision Infra & Developers API listening on port ${env.PORT} [${env.NODE_ENV}]`);
      logInfo("server.listening", { port: env.PORT, environment: env.NODE_ENV });
    });

    server.on("error", (error) => {
      logError("server.listen.failed", error, { port: env.PORT });
      // eslint-disable-next-line no-console
      console.error("API server failed to start:", error.message);
      process.exitCode = 1;
    });
  } catch (error) {
    logError("database.connection.failed", error);
    // eslint-disable-next-line no-console
    console.error("Database connection failed; see server/logs/application.log for details.");
    process.exitCode = 1;
    try {
      await prisma.$disconnect();
    } catch (disconnectError) {
      logError("database.disconnect.failed", disconnectError);
    }
  }
}

void start();
