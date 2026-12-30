import { useEffect, useState } from "react";
import DashboardLayout, { type DashboardNavItem } from "../components/DashboardLayout";
import DataTable, { type Column } from "../components/DataTable";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import { useAuth } from "../lib/auth-context";
import { api } from "../lib/api";
import AnimatedSearchInput from "../components/AnimatedSearchInput";

interface AuditLogEntry {
  id: string;
  actorUserId: string | null;
  actorRole: "ADMIN" | "MEMBER" | null;
  actorLogin: string | null;
  actorName: string | null;
  actorMemberId: string | null;
  actorMemberCode: string | null;
  eventType: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  httpMethod: string;
  requestPath: string;
  statusCode: number;
  outcome: "SUCCESS" | "FAILURE";
  changedFields: string[];
  ipAddress: string | null;
  location: string | null;
  userAgent: string | null;
  deviceType: string | null;
  createdAt: string;
}

interface AuditLogResponse {
  logs: AuditLogEntry[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

const PAGE_SIZE = 25;

function formatTimestamp(value: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(new Date(value));
}

function formatAction(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function startOfLocalDay(value: string, daysOffset = 0): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day + daysOffset).toISOString();
}

const baseColumns: Column<AuditLogEntry>[] = [
  {
    key: "createdAt",
    header: "Date and time",
    render: (entry) => formatTimestamp(entry.createdAt),
  },
  {
    key: "actor",
    header: "User",
    render: (entry) => (
      <div>
        <p className="font-semibold text-navy">{entry.actorName ?? entry.actorLogin ?? "Unknown"}</p>
        <p className="mt-0.5 text-xs text-charcoal/55">
          {[
            entry.actorRole ? `Role: ${entry.actorRole}` : "",
            entry.actorLogin ? `Login ID: ${entry.actorLogin}` : "",
            entry.actorMemberCode ? `Associate ID: ${entry.actorMemberCode}` : "",
          ]
            .filter(Boolean)
            .join(" · ") || "Unauthenticated"}
        </p>
      </div>
    ),
  },
  {
    key: "action",
    header: "Action",
    render: (entry) => (
      <div>
        <p className="font-medium text-navy">{formatAction(entry.action)}</p>
        <p className="mt-0.5 text-xs text-charcoal/55">
          {entry.eventType} · {entry.httpMethod} {entry.requestPath}
        </p>
      </div>
    ),
  },
  {
    key: "resource",
    header: "Record",
    render: (entry) => (
      <div>
        <p>{entry.resourceType.replace(/_/g, " ")}</p>
        <p className="mt-0.5 break-all text-xs text-charcoal/55">{entry.resourceId ?? "—"}</p>
      </div>
    ),
  },
  {
    key: "result",
    header: "Result",
    render: (entry) => (
      <span
        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
          entry.outcome === "SUCCESS"
            ? "bg-emerald-50 text-emerald-800"
            : "bg-red-50 text-red-700"
        }`}
      >
        {entry.outcome} · {entry.statusCode}
      </span>
    ),
  },
  {
    key: "changedFields",
    header: "Changed fields",
    render: (entry) => entry.changedFields.join(", ") || "—",
  },
  {
    key: "machine",
    header: "Machine details",
    render: (entry) => (
      <div className="max-w-64">
        <p>{entry.ipAddress ?? "IP unavailable"}</p>
        <p className="mt-0.5 text-xs text-charcoal/55">Approx. location: {entry.location ?? "Unavailable"}</p>
        <p className="mt-0.5 text-xs text-charcoal/55">{entry.deviceType ?? "Unknown device"}</p>
        <p
          className="mt-0.5 truncate text-xs text-charcoal/55"
          title={entry.userAgent ?? "User-agent unavailable"}
        >
          {entry.userAgent ?? "User-agent unavailable"}
        </p>
      </div>
    ),
  },
];

export default function AuditLogPage({ navItems }: { navItems: DashboardNavItem[] }) {
  const { user } = useAuth();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const invalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  useEffect(() => {
    if (invalidDateRange) {
      setLogs([]);
      setTotal(0);
      setError("");
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError("");
    api
      .get<AuditLogResponse>("/audit-logs", {
        params: {
          page,
          pageSize: PAGE_SIZE,
          search: search.trim() || undefined,
          dateFrom: dateFrom ? startOfLocalDay(dateFrom) : undefined,
          dateBefore: dateTo ? startOfLocalDay(dateTo, 1) : undefined,
        },
      })
      .then(({ data }) => {
        if (!active) return;
        setLogs(data.logs);
        setTotal(data.pagination.total);
      })
      .catch(() => {
        if (active) {
          setLogs([]);
          setTotal(0);
          setError("Unable to load audit history. Please try again.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dateFrom, dateTo, invalidDateRange, page, search]);

  const isAdmin = user?.role === "admin";

  return (
    <DashboardLayout
      title={isAdmin ? "Admin Panel" : "Associate Portal"}
      navItems={navItems}
    >
      <div className="mb-6">
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-gold">
          Account activity
        </p>
        <h1 className="text-2xl font-bold text-navy sm:text-3xl">
          {isAdmin ? "Audit Log" : "My Audit Log"}
        </h1>
        <p className="mt-1 text-sm text-charcoal/60">
          Review recorded account changes and sign-in activity with date, user, and device context.
        </p>
      </div>

      <Card>
        <div className="mb-4 grid gap-3 md:grid-cols-[minmax(14rem,1fr)_auto_auto]">
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-charcoal/70">
              Search user, action, record, IP, or location
            </span>
            <AnimatedSearchInput
              value={search}
              onChange={(value) => {
                setPage(1);
                setSearch(value);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none focus:border-gold focus:ring-2 focus:ring-gold/15"
            />
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-charcoal/70">From date</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(event) => {
                setPage(1);
                setDateFrom(event.target.value);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none focus:border-gold focus:ring-2 focus:ring-gold/15"
            />
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-charcoal/70">To date</span>
            <input
              type="date"
              value={dateTo}
              onChange={(event) => {
                setPage(1);
                setDateTo(event.target.value);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none focus:border-gold focus:ring-2 focus:ring-gold/15"
            />
          </label>
        </div>

        {invalidDateRange && (
          <p role="alert" className="mb-4 text-sm text-red-600">
            The start date must be on or before the end date.
          </p>
        )}
        {error && (
          <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <DataTable
          columns={baseColumns}
          rows={logs}
          rowKey={(entry) => entry.id}
          loading={loading}
          emptyMessage={
            isAdmin
              ? "No audit entries match these filters."
              : "No activity has been recorded for your account."
          }
        />
        <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm text-charcoal/60">
            {total.toLocaleString("en-IN")} {total === 1 ? "entry" : "entries"} · Page {page} of{" "}
            {totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>
    </DashboardLayout>
  );
}
