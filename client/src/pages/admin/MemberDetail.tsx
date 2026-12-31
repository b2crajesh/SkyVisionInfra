import { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate, useParams } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ConfirmDialog";
import MemberLedgerPanel from "../../components/MemberLedgerPanel";
import AssociateMonthlyActivity from "../../components/AssociateMonthlyActivity";
import MemberProfilePhoto from "../../components/MemberProfilePhoto";
import DownloadIdCardButton from "../../components/DownloadIdCardButton";
import DataTable, { type Column } from "../../components/DataTable";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import { adminNavItems } from "./adminNav";
import { api } from "../../lib/api";
import type { Commission, Member, Sale } from "../../lib/types";
import { formatDate } from "../../lib/format";
import {
  closePrintWindow,
  fetchAllPages,
  formatAssociateReportIdentity,
  openPrintWindow,
  printReport,
} from "../../lib/printReport";

function formatINR(amount: number | string): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

function MemberInfoField({
  label,
  value,
  className = "",
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div
      className={`min-w-0 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5 transition-colors hover:border-gold/40 hover:bg-white ${className}`}
    >
      <dt className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-charcoal/55">
        {label}
      </dt>
      <dd className="break-words text-sm font-medium leading-5 text-navy">{value}</dd>
    </div>
  );
}

const saleColumns: Column<Sale>[] = [
  { key: "plotReference", header: "Plot Reference", render: (s) => s.plotReference },
  { key: "area", header: "Area", render: (s) => s.area },
  { key: "rate", header: "Rate / sq. ft.", render: (s) => Number(s.rate).toLocaleString("en-IN") },
  { key: "amount", header: "Amount", render: (s) => Number(s.amount).toLocaleString("en-IN") },
  { key: "saleDate", header: "Sale Date", render: (s) => formatDate(s.saleDate) },
];

const commissionColumns: Column<Commission>[] = [
  {
    key: "sourceMember",
    header: "Source Associate",
    render: (c) => `${c.sourceMember.name} (${c.sourceMember.memberCode})`,
  },
  {
    key: "type",
    header: "Commission Type",
    render: (c) => (c.type === "JOINING" ? "Joining" : "Sale"),
  },
  {
    key: "baseAmount",
    header: "Commission Base Amount",
    render: (c) => formatINR(c.baseAmount),
  },
  { key: "percentage", header: "Commission %", render: (c) => `${c.percentage}%` },
  {
    key: "amount",
    header: "Gross Commission",
    render: (c) => formatINR(c.amount),
  },
  {
    key: "tdsAmount",
    header: "TDS (5%)",
    render: (c) => formatINR(c.tdsAmount),
  },
  {
    key: "netAmount",
    header: "Net Payable",
    render: (c) => formatINR(c.netAmount),
  },
  { key: "createdAt", header: "Date", render: (c) => formatDate(c.createdAt) },
];

export default function MemberDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [member, setMember] = useState<Member | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeActivity, setActiveActivity] = useState<
    "sales" | "commissions" | "ledger" | "referrals" | null
  >(null);
  const [activityReload, setActivityReload] = useState(0);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState("");
  const [sales, setSales] = useState<Sale[]>([]);
  const [salesPage, setSalesPage] = useState(1);
  const [salesTotal, setSalesTotal] = useState(0);
  const [salesTotalPages, setSalesTotalPages] = useState(1);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [commissionTotals, setCommissionTotals] = useState({ gross: 0, tds: 0, net: 0 });
  const [commissionPage, setCommissionPage] = useState(1);
  const [commissionTotal, setCommissionTotal] = useState(0);
  const [commissionTotalPages, setCommissionTotalPages] = useState(1);
  const [printingActivity, setPrintingActivity] = useState<"sales" | "commissions" | null>(null);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleteReason, setDeleteReason] = useState("");
  const [deleting, setDeleting] = useState(false);

  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetCredentials, setResetCredentials] = useState<{
    userId: string;
    tempPassword: string;
    delivery: {
      email: "sent" | "failed" | "skipped";
      whatsapp: "sent" | "failed" | "skipped";
    };
  } | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError("");
    setMember(null);
    setActiveActivity(null);
    setSales([]);
    setSalesPage(1);
    setSalesTotal(0);
    setSalesTotalPages(1);
    setCommissions([]);
    setCommissionPage(1);
    setCommissionTotal(0);
    setCommissionTotalPages(1);
    api
      .get<{ member: Member }>(`/members/${id}`)
      .then(({ data }) => active && setMember(data.member))
      .catch(() => active && setError("Unable to load associate details."))
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!id || !activeActivity || activeActivity === "ledger" || activeActivity === "referrals") return;
    let active = true;
    setActivityLoading(true);
    setActivityError("");

    const request =
      activeActivity === "sales"
        ? api.get<{
            sales: Sale[];
            pagination: { total: number; totalPages: number };
          }>("/sales", {
            params: { memberId: id, page: salesPage, pageSize: 100 },
          }).then(({ data }) => {
            if (!active) return;
            setSales(data.sales);
            setSalesTotal(data.pagination.total);
            setSalesTotalPages(data.pagination.totalPages);
          })
        : api.get<{
            commissions: Commission[];
            totalGrossAmount: string;
            totalTdsAmount: string;
            totalNetAmount: string;
            pagination: { total: number; totalPages: number };
          }>("/commissions", {
            params: { memberId: id, page: commissionPage, pageSize: 100 },
          }).then(({ data }) => {
            if (!active) return;
            setCommissions(data.commissions);
            setCommissionTotals({
              gross: Number(data.totalGrossAmount),
              tds: Number(data.totalTdsAmount),
              net: Number(data.totalNetAmount),
            });
            setCommissionTotal(data.pagination.total);
            setCommissionTotalPages(data.pagination.totalPages);
          });

    request
      .catch(() => active && setActivityError(`Unable to load ${activeActivity} details.`))
      .finally(() => active && setActivityLoading(false));

    return () => {
      active = false;
    };
  }, [id, activeActivity, activityReload, salesPage, commissionPage]);

  const handlePrintSales = async () => {
    if (!id) return;
    const printWindow = openPrintWindow("Associate sales report");
    if (!printWindow) {
      setActivityError("Allow pop-ups for this site to print reports.");
      return;
    }

    setPrintingActivity("sales");
    try {
      const allSales = await fetchAllPages(async (page, pageSize) => {
        const { data } = await api.get<{
          sales: Sale[];
          pagination: { totalPages: number };
        }>("/sales", { params: { memberId: id, page, pageSize } });
        return { rows: data.sales, totalPages: data.pagination.totalPages };
      });

      printReport(
        {
          title: "Associate sales report",
          subtitle: formatAssociateReportIdentity(member?.name, member?.memberCode),
          columns: [
            { header: "Plot reference" },
            { header: "Area (sq. ft.)", align: "right" },
            { header: "Rate / sq. ft.", align: "right" },
            { header: "Sale amount", align: "right" },
            { header: "Sale date" },
          ],
          rows: allSales.map((sale) => [
            sale.plotReference,
            Number(sale.area).toLocaleString("en-IN"),
            Number(sale.rate).toLocaleString("en-IN"),
            formatINR(sale.amount),
            formatDate(sale.saleDate),
          ]),
          summary: [
            { label: "Sales records", value: String(allSales.length) },
            {
              label: "Total sales amount",
              value: formatINR(
                allSales.reduce((sum, sale) => sum + Number(sale.amount), 0)
              ),
            },
          ],
        },
        printWindow
      );
    } catch (printError) {
      closePrintWindow(printWindow);
      setActivityError(
        printError instanceof Error
          ? printError.message
          : "Unable to prepare the sales report for printing."
      );
    } finally {
      setPrintingActivity(null);
    }
  };

  const handlePrintCommissions = async () => {
    if (!id) return;
    const printWindow = openPrintWindow("Associate commission report");
    if (!printWindow) {
      setActivityError("Allow pop-ups for this site to print reports.");
      return;
    }

    setPrintingActivity("commissions");
    try {
      const allCommissions = await fetchAllPages(async (page, pageSize) => {
        const { data } = await api.get<{
          commissions: Commission[];
          pagination: { totalPages: number };
        }>("/commissions", { params: { memberId: id, page, pageSize } });
        return { rows: data.commissions, totalPages: data.pagination.totalPages };
      });

      printReport(
        {
          title: "Associate commission report",
          subtitle: formatAssociateReportIdentity(member?.name, member?.memberCode),
          columns: [
            { header: "Source associate name" },
            { header: "Source associate ID" },
            { header: "Type" },
            { header: "Base amount", align: "right" },
            { header: "Rate", align: "right" },
            { header: "Gross commission", align: "right" },
            { header: "TDS", align: "right" },
            { header: "Net payable", align: "right" },
            { header: "Date" },
          ],
          rows: allCommissions.map((commission) => [
            commission.sourceMember.name,
            commission.sourceMember.memberCode,
            commission.type === "JOINING" ? "Joining" : "Sale",
            formatINR(commission.baseAmount),
            `${commission.percentage}%`,
            formatINR(commission.amount),
            formatINR(commission.tdsAmount),
            formatINR(commission.netAmount),
            formatDate(commission.createdAt),
          ]),
          summary: [
            { label: "Commission records", value: String(allCommissions.length) },
            { label: "Gross commission", value: formatINR(allCommissions.reduce((sum, commission) => sum + Number(commission.amount), 0)) },
            { label: "TDS", value: formatINR(allCommissions.reduce((sum, commission) => sum + Number(commission.tdsAmount), 0)) },
            { label: "Net payable", value: formatINR(allCommissions.reduce((sum, commission) => sum + Number(commission.netAmount), 0)) },
          ],
        },
        printWindow
      );
    } catch (printError) {
      closePrintWindow(printWindow);
      setActivityError(
        printError instanceof Error
          ? printError.message
          : "Unable to prepare the commission report for printing."
      );
    } finally {
      setPrintingActivity(null);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    const reason = deleteReason.trim();
    if (reason.length < 10) return;
    setDeleteError("");
    setDeleting(true);
    try {
      const { data } = await api.delete<{
        archiveId: string;
        profilePhotoCleanupPending: boolean;
      }>(`/members/${id}`, { data: { reason } });
      setShowDeleteConfirm(false);
      navigate(`/admin/archived/${data.archiveId}`);
    } catch (err: unknown) {
      const message = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message
        : undefined;
      setDeleteError(message ?? "Failed to archive and delete associate.");
    } finally {
      setDeleting(false);
    }
  };

  const handleResetPassword = async () => {
    if (!id) return;
    try {
      const { data } = await api.post<{
        credentials: { userId: string; tempPassword: string };
        delivery: {
          email: "sent" | "failed" | "skipped";
          whatsapp: "sent" | "failed" | "skipped";
        };
      }>(`/members/${id}/reset-password`);
      setShowResetConfirm(false);
      setResetCredentials({ ...data.credentials, delivery: data.delivery });
    } catch {
      setShowResetConfirm(false);
    }
  };

  const memberInitials = member
    ? member.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase() || "M"
    : "";

  return (
    <DashboardLayout title="Admin Panel" navItems={adminNavItems}>
      <div className="mb-6">
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-gold">
          Associates / Profile
        </p>
        <h1 className="text-2xl font-bold text-navy">Associate details</h1>
        <p className="mt-1 text-sm text-charcoal/60">
          Associate information with sales, commissions, and ledger activity loaded when requested.
        </p>
      </div>
      {loading && <LoadingSpinner label="Loading associate details..." className="my-4" />}
      {error && <p role="alert" className="text-red-600">{error}</p>}
      {deleteError && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {deleteError}
        </p>
      )}
      {member && (
        <div className="space-y-6">
          <Card className="!overflow-hidden !p-0 sm:!p-0">
            <div className="relative overflow-hidden bg-gradient-to-br from-navy via-charcoal to-gold px-5 py-6 text-white sm:px-7 sm:py-7">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full border border-white/10"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-4 -top-16 h-48 w-48 rounded-full border border-white/10"
              />
              <div className="relative flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
                <div className="flex min-w-0 items-center gap-4">
                  <MemberProfilePhoto
                    endpoint={`/members/${id}`}
                    hasPhoto={member.hasProfilePhoto}
                    initials={memberInitials}
                    onUploaded={() =>
                      setMember((current) =>
                        current ? { ...current, hasProfilePhoto: true } : current
                      )
                    }
                  />
                  <div className="min-w-0">
                    <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-light">
                      Associate profile
                    </p>
                    <h2 className="truncate text-xl font-semibold sm:text-2xl">{member.name}</h2>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-xs text-white/85">
                        {member.memberCode}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-medium text-white">
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full ${
                            member.status.toUpperCase() === "ACTIVE"
                              ? "bg-emerald-400"
                              : "bg-amber-300"
                          }`}
                        />
                        {member.status}
                      </span>
                      <span className="rounded-full border border-gold-light/30 bg-gold-light/15 px-2.5 py-1 text-xs font-medium text-white">
                        {member.rank?.name ?? "Associate"}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <DownloadIdCardButton
                    endpoint={`/members/${id}/id-card`}
                    filename={`associate-${member.memberCode}-id-card.pdf`}
                    className="!border-white/40 !text-white hover:!bg-white hover:!text-navy"
                  />
                  <Button
                    variant="outline"
                    className="!border-white/40 !text-white hover:!bg-white hover:!text-navy"
                    onClick={() => navigate(`/admin/members/${id}/edit`)}
                  >
                    Edit
                  </Button>
                  <Button variant="secondary" onClick={() => setShowResetConfirm(true)}>
                    Reset Password
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => {
                      setDeleteError("");
                      setDeleteReason("");
                      setShowDeleteConfirm(true);
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </div>
            <div className="p-5 sm:p-7">
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-navy">Membership details</h3>
                <p className="mt-0.5 text-xs text-charcoal/55">
                  Contact, booking, and nominee information
                </p>
              </div>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                <MemberInfoField label="Email" value={member.email ?? "-"} />
                <MemberInfoField label="Phone" value={member.phone ?? "-"} />
                <MemberInfoField label="Sponsor" value={member.sponsor
                  ? `${member.sponsor.name} (${member.sponsor.memberCode})`
                  : "-"} />
                <MemberInfoField
                  label="Booking amount"
                  value={formatINR(member.bookingAmount)}
                />
                <MemberInfoField label="Aadhaar" value={member.aadhaarNumber} />
                <MemberInfoField label="PAN" value={member.panNumber} />
                <MemberInfoField label="Date of birth" value={formatDate(member.dateOfBirth)} />
                <MemberInfoField label="Nominee" value={member.nomineeName ?? "-"} />
                <MemberInfoField label="Relationship" value={member.relationship ?? "-"} />
                <MemberInfoField label="Joined" value={formatDate(member.createdAt)} />
                <MemberInfoField
                  label="Address"
                  value={member.address ?? "-"}
                  className="sm:col-span-2 xl:col-span-3 2xl:col-span-4"
                />
              </dl>
            </div>
          </Card>

          <section aria-label="Associate activity">
            <div role="tablist" aria-label="Associate activity details" className="mb-4 flex flex-wrap gap-2">
              {([
                ["sales", "Sales history"],
                ["referrals", "Referrals"],
                ["commissions", "Commissions"],
                ["ledger", "Ledger"],
              ] as const).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  id={`associate-${tab}-tab`}
                  aria-selected={activeActivity === tab}
                  aria-controls={`associate-${tab}-panel`}
                  onClick={() => setActiveActivity(tab)}
                  className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                    activeActivity === tab
                      ? "border-gold bg-gold/10 text-navy"
                      : "border-slate-200 bg-white text-charcoal/70 hover:border-gold/50"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {activeActivity === null && (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white/70 px-4 py-6 text-center text-sm text-charcoal/60">
                Select a section to load its activity.
              </p>
            )}

            {activeActivity === "sales" && (
              <>
              <Card id="associate-sales-panel" role="tabpanel" aria-labelledby="associate-sales-tab">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-navy">Sales history</h3>
                    <p className="mt-1 text-xs text-charcoal/55">Sales attributed to this associate</p>
                  </div>
                  {!activityLoading && !activityError && (
                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-charcoal/65">
                        {salesTotal} records
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => void handlePrintSales()}
                        disabled={printingActivity !== null || salesTotal === 0}
                      >
                        {printingActivity === "sales" ? "Preparing..." : "Print sales"}
                      </Button>
                    </div>
                  )}
                </div>
                {activityLoading ? (
                  <LoadingSpinner label="Loading sales..." className="my-6" />
                ) : activityError ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p role="alert" className="text-sm text-red-600">{activityError}</p>
                    <Button variant="outline" onClick={() => setActivityReload((count) => count + 1)}>
                      Retry
                    </Button>
                  </div>
                ) : (
                  <>
                    <DataTable
                      columns={saleColumns}
                      rows={sales}
                      rowKey={(sale) => sale.id}
                      emptyMessage="No sales recorded for this associate."
                    />
                    {salesTotalPages > 1 && (
                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                        <span className="text-sm text-charcoal/60">
                          Page {salesPage} of {salesTotalPages}
                        </span>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            className="px-3 py-2"
                            disabled={salesPage <= 1 || activityLoading}
                            onClick={() => setSalesPage((current) => current - 1)}
                          >
                            Previous
                          </Button>
                          <Button
                            variant="outline"
                            className="px-3 py-2"
                            disabled={salesPage >= salesTotalPages || activityLoading}
                            onClick={() => setSalesPage((current) => current + 1)}
                          >
                            Next
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </Card>
              {id && <AssociateMonthlyActivity memberId={id} adminView view="sales" />}
              </>
            )}

            {activeActivity === "referrals" && (
              <div id="associate-referrals-panel" role="tabpanel" aria-labelledby="associate-referrals-tab">
                {id && <AssociateMonthlyActivity memberId={id} adminView view="referrals" />}
              </div>
            )}

            {activeActivity === "commissions" && (
              <Card
                id="associate-commissions-panel"
                role="tabpanel"
                aria-labelledby="associate-commissions-tab"
              >
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-base font-semibold text-navy">Sponsor commissions</h3>
                    <p className="mt-1 text-xs text-charcoal/55">
                      Earnings generated from sponsored associates
                    </p>
                  </div>
                  {!activityLoading && !activityError && (
                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-gold/10 px-2.5 py-1 text-xs font-medium text-navy">
                        {commissionTotal} records
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => void handlePrintCommissions()}
                        disabled={printingActivity !== null || commissionTotal === 0}
                      >
                        {printingActivity === "commissions" ? "Preparing..." : "Print commissions"}
                      </Button>
                    </div>
                  )}
                </div>
                {activityLoading ? (
                  <LoadingSpinner label="Loading commissions..." className="my-6" />
                ) : activityError ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p role="alert" className="text-sm text-red-600">{activityError}</p>
                    <Button variant="outline" onClick={() => setActivityReload((count) => count + 1)}>
                      Retry
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-charcoal/55">
                          Gross commission
                        </p>
                        <p className="mt-1.5 text-lg font-bold text-navy">
                          {formatINR(commissionTotals.gross)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-3.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800/70">
                          TDS deducted
                        </p>
                        <p className="mt-1.5 text-lg font-bold text-amber-900">
                          {formatINR(commissionTotals.tds)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800/70">
                          Net payable
                        </p>
                        <p className="mt-1.5 text-lg font-bold text-emerald-900">
                          {formatINR(commissionTotals.net)}
                        </p>
                      </div>
                    </div>
                    <DataTable
                      columns={commissionColumns}
                      rows={commissions}
                      rowKey={(commission) => commission.id}
                      emptyMessage="No commissions earned by this associate."
                    />
                    {commissionTotalPages > 1 && (
                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                        <span className="text-sm text-charcoal/60">
                          Page {commissionPage} of {commissionTotalPages}
                        </span>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            className="px-3 py-2"
                            disabled={commissionPage <= 1 || activityLoading}
                            onClick={() => setCommissionPage((current) => current - 1)}
                          >
                            Previous
                          </Button>
                          <Button
                            variant="outline"
                            className="px-3 py-2"
                            disabled={commissionPage >= commissionTotalPages || activityLoading}
                            onClick={() => setCommissionPage((current) => current + 1)}
                          >
                            Next
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </Card>
            )}

            {activeActivity === "ledger" && (
              <div id="associate-ledger-panel" role="tabpanel" aria-labelledby="associate-ledger-tab">
                <MemberLedgerPanel
                  endpoint={`/members/${id}/ledger`}
                  allowAdjust
                  associateName={member.name}
                  associateId={member.memberCode}
                />
              </div>
            )}
          </section>
        </div>
      )}

      <ConfirmDialog
        open={showDeleteConfirm}
        title="Archive and Delete Associate"
        confirmLabel={deleting ? "Deleting..." : "Archive & Delete"}
        confirmDisabled={deleting || deleteReason.trim().length < 10}
        onConfirm={handleDelete}
        onClose={() => {
          if (!deleting) setShowDeleteConfirm(false);
        }}
      >
        <div className="space-y-3">
          <p>
            This permanently removes {member?.name} and linked live records after saving an
            admin-only archive snapshot. Sponsored associates will be unlinked.
          </p>
          <div>
            <label htmlFor="associate-deletion-reason" className="mb-1.5 block font-semibold text-navy">
              Deletion reason (required)
            </label>
            <textarea
              id="associate-deletion-reason"
              rows={3}
              required
              minLength={10}
              maxLength={1000}
              value={deleteReason}
              onChange={(event) => setDeleteReason(event.target.value)}
              aria-describedby="associate-deletion-reason-hint"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-navy outline-none focus:border-gold focus:ring-2 focus:ring-gold/20"
              placeholder="Explain why this associate is being removed"
            />
            <p id="associate-deletion-reason-hint" className="mt-1 text-xs text-charcoal/55">
              Enter at least 10 characters.
            </p>
          </div>
          {deleteError && (
            <p role="alert" className="text-sm text-red-700">
              {deleteError}
            </p>
          )}
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={showResetConfirm}
        title="Reset Password"
        confirmLabel="Reset"
        onConfirm={handleResetPassword}
        onClose={() => setShowResetConfirm(false)}
      >
        This will generate a new temporary password for {member?.name} and require them to change it
        on next login. Continue?
      </ConfirmDialog>

      <ConfirmDialog
        open={resetCredentials !== null}
        title="Password Reset Successfully"
        confirmLabel="Done"
        hideCancel
        onConfirm={() => setResetCredentials(null)}
      >
        {resetCredentials && (
          <div className="space-y-2">
            <p>New login credentials and delivery results:</p>
            <p>
              <strong>User ID:</strong> {resetCredentials.userId}
            </p>
            <p>
              <strong>Temporary Password:</strong> {resetCredentials.tempPassword}
            </p>
            <p>Email delivery: {resetCredentials.delivery.email}</p>
            <p>WhatsApp delivery: {resetCredentials.delivery.whatsapp}</p>
            {(resetCredentials.delivery.email !== "sent" ||
              resetCredentials.delivery.whatsapp !== "sent") && (
              <p className="mt-2 text-amber-700">
                One or more messages could not be delivered. Share the temporary credentials
                securely with the associate.
              </p>
            )}
          </div>
        )}
      </ConfirmDialog>
    </DashboardLayout>
  );
}
