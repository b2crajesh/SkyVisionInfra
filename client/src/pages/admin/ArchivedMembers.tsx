import { useEffect, useState } from "react";
import axios from "axios";
import { Link, useNavigate, useParams } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import DataTable, { type Column } from "../../components/DataTable";
import { adminNavItems } from "./adminNav";
import { api } from "../../lib/api";
import type { ArchivedMember } from "../../lib/types";
import { formatDate } from "../../lib/format";
import AnimatedSearchInput from "../../components/AnimatedSearchInput";

const PAGE_SIZE = 25;

function ArchiveList() {
  const [records, setRecords] = useState<ArchivedMember[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api
      .get<{
        archivedMembers: ArchivedMember[];
        pagination: { total: number };
      }>("/members/archived", {
        params: { search: search || undefined, page, pageSize: PAGE_SIZE },
      })
      .then(({ data }) => {
        if (!active) return;
        setRecords(data.archivedMembers);
        setTotal(data.pagination.total);
      })
      .catch(() => {
        if (active) setError("Unable to load archived associates. Please try again.");
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [page, search]);

  const columns: Column<ArchivedMember>[] = [
    {
      key: "associate",
      header: "Associate",
      render: (record) => (
        <div>
          <p className="font-semibold text-navy">{record.name}</p>
          <p className="mt-1 text-xs text-charcoal/60">{record.memberCode}</p>
        </div>
      ),
    },
    { key: "deletedAt", header: "Archived", render: (record) => formatDate(record.deletedAt) },
    {
      key: "deletionReason",
      header: "Reason",
      render: (record) => (
        <span className="block max-w-sm whitespace-normal text-charcoal/75">
          {record.deletionReason}
        </span>
      ),
    },
    { key: "deletedByLogin", header: "Archived by", render: (record) => record.deletedByLogin },
    {
      key: "photoCleanup",
      header: "Photo cleanup",
      render: (record) =>
        !record.profilePhotoWasPresent ? (
          <span className="text-charcoal/60">No photo</span>
        ) : record.profilePhotoCleanupPending ? (
          <span className="font-semibold text-amber-700">Pending</span>
        ) : (
          <span className="text-charcoal/60">Removed</span>
        ),
    },
    {
      key: "view",
      header: "Details",
      render: (record) => (
        <Link
          to={`/admin/archived/${record.id}`}
          className="font-semibold text-navy underline decoration-gold underline-offset-4 hover:text-gold"
        >
          View archive
        </Link>
      ),
    },
  ];

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <DashboardLayout title="Admin Panel" navItems={adminNavItems}>
      <div className="mb-6">
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-gold">
          Record retention
        </p>
        <h1 className="text-2xl font-bold text-navy sm:text-3xl">Archived associates</h1>
        <p className="mt-1 text-sm text-charcoal/60">
          Search deleted associate snapshots, linked history, and recorded deletion reasons.
        </p>
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <div className="w-full max-w-md">
            <label htmlFor="archived-associate-search" className="mb-1.5 block text-xs font-semibold text-charcoal/70">
              Search by name or associate code
            </label>
            <AnimatedSearchInput
              id="archived-associate-search"
              value={search}
              onChange={(value) => {
                setPage(1);
                setSearch(value);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-navy shadow-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
              placeholder="Name or code"
            />
          </div>
          <p className="text-sm text-charcoal/60">
            {total.toLocaleString("en-IN")} {total === 1 ? "archive" : "archives"}
          </p>
        </div>

        {error && (
          <p role="alert" className="mb-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <DataTable
          columns={columns}
          rows={records}
          rowKey={(record) => record.id}
          loading={loading}
          emptyMessage={error || "No archived associates found."}
        />
        <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm text-charcoal/60">
            Page {page} of {totalPages} ({total.toLocaleString("en-IN")} total)
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="px-4 py-2"
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              className="px-4 py-2"
            >
              Next
            </Button>
          </div>
        </div>
      </Card>
    </DashboardLayout>
  );
}

function ArchiveDetail({ id }: { id: string }) {
  const navigate = useNavigate();
  const [record, setRecord] = useState<ArchivedMember | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [photoCleanupError, setPhotoCleanupError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api
      .get<{ archivedMember: ArchivedMember }>(`/members/archived/${id}`)
      .then(({ data }) => {
        if (active) setRecord(data.archivedMember);
      })
      .catch(() => {
        if (active) setError("Unable to load this archived associate.");
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  const retryPhotoCleanup = async () => {
    if (!record || retrying) return;
    setRetrying(true);
    setPhotoCleanupError("");
    try {
      await api.post(`/members/archived/${record.id}/retry-photo-cleanup`);
      setRecord({ ...record, profilePhotoCleanupPending: false });
    } catch (err: unknown) {
      const message = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message
        : undefined;
      setPhotoCleanupError(message ?? "Unable to remove the archived profile photo.");
    } finally {
      setRetrying(false);
    }
  };

  return (
    <DashboardLayout title="Admin Panel" navItems={adminNavItems}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-gold">
            Record retention
          </p>
          <h1 className="text-2xl font-bold text-navy sm:text-3xl">Archived associate</h1>
        </div>
        <Button type="button" variant="outline" onClick={() => navigate("/admin/archived")}>
          Back to archive
        </Button>
      </div>

      {loading && <p className="text-sm text-charcoal/60">Loading archive…</p>}
      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {record && (
        <div className="space-y-5">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-navy">{record.name}</h2>
                <p className="mt-1 text-sm text-charcoal/60">{record.memberCode}</p>
              </div>
              <div className="text-sm text-charcoal/65">
                <p>Archived {formatDate(record.deletedAt)}</p>
                <p className="mt-1">By {record.deletedByLogin}</p>
              </div>
            </div>
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-900">
                Deletion reason
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-amber-950">
                {record.deletionReason}
              </p>
            </div>
            {record.profilePhotoCleanupPending && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4">
                <p className="text-sm font-semibold text-red-800">
                  Profile photo removal is still pending.
                </p>
                {photoCleanupError && (
                  <p role="alert" className="mt-2 text-sm text-red-700">
                    {photoCleanupError}
                  </p>
                )}
                <Button
                  type="button"
                  variant="danger"
                  disabled={retrying}
                  onClick={() => void retryPhotoCleanup()}
                  className="mt-3"
                >
                  {retrying ? "Retrying..." : "Retry photo removal"}
                </Button>
              </div>
            )}
          </Card>

          <Card>
            <h2 className="mb-4 text-lg font-bold text-navy">Archived snapshot</h2>
            <div className="space-y-3">
              {Object.entries(record.snapshot ?? {}).map(([section, value]) => (
                <details key={section} className="rounded-xl border border-slate-200 bg-white">
                  <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-navy">
                    {section.replace(/([A-Z])/g, " $1")}
                  </summary>
                  <pre className="max-h-[32rem] overflow-auto border-t border-slate-100 bg-slate-50 p-4 text-xs leading-5 text-charcoal">
                    {JSON.stringify(value, null, 2)}
                  </pre>
                </details>
              ))}
            </div>
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}

export default function ArchivedMembers() {
  const { id } = useParams<{ id: string }>();
  return id ? <ArchiveDetail id={id} /> : <ArchiveList />;
}
