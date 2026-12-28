import { NextFunction, Request, Response } from "express";
import {
  collectChangedFieldNames,
  recordAuditEventSafely,
} from "../services/auditLog";

const MUTATION_ACTIONS: Record<string, string> = {
  POST: "CREATE",
  PUT: "UPDATE",
  PATCH: "UPDATE",
  DELETE: "DELETE",
};

function getResourceType(path: string): string {
  const parts = path.toLowerCase().split("/").filter(Boolean);
  if (parts.includes("referrals")) return "REFERRAL";
  if (parts.includes("ledger")) return "LEDGER_ENTRY";
  if (parts.includes("photo")) return "PROFILE_PHOTO";
  if (parts.includes("id-card")) return "ID_CARD";

  switch (parts[0]) {
    case "members":
      return "ASSOCIATE";
    case "sales":
      return "SALE";
    case "commissions":
      return "COMMISSION";
    case "ranks":
      return "RANK";
    case "auth":
      return "ACCOUNT";
    default:
      return "RECORD";
  }
}

function getAction(method: string, path: string, resourceType: string): string {
  const normalizedPath = path.toLowerCase();
  if (normalizedPath.endsWith("/change-password")) return "CHANGE_PASSWORD";
  if (normalizedPath.includes("/reset-password")) return "RESET_PASSWORD";
  if (normalizedPath.endsWith("/review")) return "REVIEW_REFERRAL";
  if (normalizedPath.includes("/retry-photo-cleanup")) return "RETRY_PHOTO_CLEANUP";
  if (normalizedPath.includes("/referrals/") && normalizedPath.endsWith("/photo")) {
    return "UPLOAD_REFERRAL_PHOTO";
  }
  if (normalizedPath.includes("/photo")) return "UPLOAD_PROFILE_PHOTO";
  if (normalizedPath.includes("/me/referrals")) return "SUBMIT_REFERRAL";
  if (resourceType === "LEDGER_ENTRY") {
    return `${MUTATION_ACTIONS[method]}_LEDGER_ENTRY`;
  }
  return `${MUTATION_ACTIONS[method]}_${resourceType}`;
}

function getResourceId(req: Request, responseResourceId?: string): string | null {
  if (responseResourceId) return responseResourceId;
  const params = req.params as Record<string, string | undefined>;
  const parameterId = params.entryId ?? params.id;
  if (parameterId) return parameterId;

  const uuid = req.path.match(
    /[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i
  );
  return uuid?.[0] ?? null;
}

function getResponseResourceId(body: unknown): string | undefined {
  if (!body || typeof body !== "object" || Array.isArray(body)) return undefined;
  const response = body as Record<string, unknown>;
  for (const key of ["member", "sale", "referral", "entry", "ledgerEntry", "rank"]) {
    const record = response[key];
    if (
      record &&
      typeof record === "object" &&
      "id" in record &&
      typeof record.id === "string"
    ) {
      return record.id;
    }
  }
  return typeof response.id === "string" ? response.id : undefined;
}

export function auditMutationRequests(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const actionPrefix = MUTATION_ACTIONS[req.method];
  if (!actionPrefix || !req.path.startsWith("/api/")) {
    next();
    return;
  }

  const path = req.path.slice("/api".length);
  if (path === "/auth/login" || path === "/auth/logout") {
    next();
    return;
  }

  let responseResourceId: string | undefined;
  const originalJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    responseResourceId = getResponseResourceId(body);
    if (!req.user) return originalJson(body);

    const resourceType = getResourceType(path);
    void recordAuditEventSafely(req, {
      eventType: "MUTATION",
      action: getAction(req.method, path, resourceType),
      resourceType,
      resourceId: getResourceId(req, responseResourceId),
      statusCode: res.statusCode,
      changedFields: collectChangedFieldNames(req.body),
    }).finally(() => originalJson(body));
    return res;
  }) as Response["json"];

  next();
}
