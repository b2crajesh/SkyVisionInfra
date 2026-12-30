import express, { Application } from "express";
import { existsSync } from "node:fs";
import path from "node:path";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import { env } from "./utils/env";
import { accessLogStream } from "./utils/logger";
import { csrfProtection } from "./middleware/csrf";
import { auditMutationRequests } from "./middleware/audit";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";

import auditRoutes from "./routes/audit.routes";
import authRoutes from "./routes/auth.routes";
import memberRoutes from "./routes/member.routes";
import saleRoutes from "./routes/sale.routes";
import rankRoutes from "./routes/rank.routes";
import dashboardRoutes from "./routes/dashboard.routes";
import contactRoutes from "./routes/contact.routes";
import commissionRoutes from "./routes/commission.routes";
import propertyRoutes from "./routes/property.routes";

export function createApp(): Application {
  const app = express();
  const r2ImageOrigin =
    env.R2_ACCOUNT_ID && env.R2_BUCKET
      ? `https://${env.R2_BUCKET}.${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
      : undefined;
  const r2ApiOrigin = env.R2_ACCOUNT_ID
    ? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
    : undefined;

  morgan.token("safe-url", (req) => (req.url ?? "/").split("?", 1)[0]);
  const safeAccessLogFormat =
    ':remote-addr - :remote-user [:date[clf]] ":method :safe-url HTTP/:http-version" :status :res[content-length] ":user-agent"';
  app.use(morgan(safeAccessLogFormat));
  app.use(morgan(safeAccessLogFormat, { stream: accessLogStream }));
  app.use(
    helmet({
      referrerPolicy: { policy: "no-referrer" },
      contentSecurityPolicy: {
        directives: {
          frameSrc: ["'self'", "https://www.facebook.com"],
          scriptSrc: ["'self'", "https://connect.facebook.net"],
          imgSrc: ["'self'", "data:", ...new Set([r2ImageOrigin, r2ApiOrigin].filter((origin): origin is string => Boolean(origin)))],
        connectSrc: ["'self'", "https://api.open-meteo.com", "https://photon.komoot.io"],
        },
      },
      strictTransportSecurity: {
        maxAge: 31_536_000,
        includeSubDomains: true,
      },
    })
  );
  app.use(
    cors({
      origin: (origin, callback) => {
        if (origin === env.CLIENT_ORIGIN) {
          callback(null, true);
          return;
        }

        if (!env.isProduction && origin) {
          try {
            const url = new URL(origin);
            const isLocalDevelopmentOrigin =
              url.protocol === "http:" &&
              ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
            callback(null, isLocalDevelopmentOrigin);
            return;
          } catch {
            callback(null, false);
            return;
          }
        }

        callback(null, false);
      },
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json());
  app.use(csrfProtection);
  app.use(auditMutationRequests);

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/audit-logs", auditRoutes);
  app.use("/api/auth", authRoutes);
  app.use("/api/members", memberRoutes);
  app.use("/api/sales", saleRoutes);
  app.use("/api/ranks", rankRoutes);
  app.use("/api/dashboard", dashboardRoutes);
  app.use("/api/contact", contactRoutes);
  app.use("/api/commissions", commissionRoutes);
  app.use("/api/properties", propertyRoutes);

  const clientBuildPath = path.resolve(__dirname, "../../client/dist");
  if (existsSync(clientBuildPath)) {
    app.use(express.static(clientBuildPath));
    app.get("*", (req, res, next) => {
      if (req.path === "/api" || req.path.startsWith("/api/")) {
        next();
        return;
      }
      res.sendFile(path.join(clientBuildPath, "index.html"), (error) => {
        if (error) next(error);
      });
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
