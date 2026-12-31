import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import AssociateAvatar from "../../components/AssociateAvatar";
import Card from "../../components/ui/Card";
import { memberNavItems } from "./memberNav";
import { api } from "../../lib/api";
import type { Member, MemberPerformanceSummary } from "../../lib/types";
import { formatDate } from "../../lib/format";
import WeatherPanel from "../../components/WeatherPanel";
import AssociateMonthlyActivity from "../../components/AssociateMonthlyActivity";

function formatINR(amount: number | string): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

function formatMonth(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, monthNumber - 1, 1)));
}

function ProfileField({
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

function DashboardLoadingState() {
  const bar = "animate-pulse rounded bg-slate-200";
  return (
    <div aria-label="Loading dashboard data" aria-busy="true" className="space-y-6">
      <Card className="!overflow-hidden !p-0 sm:!p-0">
        <div className="flex items-center gap-4 bg-gradient-to-br from-navy via-charcoal to-gold px-5 py-7 sm:px-7">
          <div className={`${bar} h-16 w-16 shrink-0 rounded-2xl bg-white/25`} />
          <div className="flex-1 space-y-3">
            <div className={`${bar} h-3 w-32 bg-white/25`} />
            <div className={`${bar} h-6 w-48 max-w-full bg-white/25`} />
            <div className={`${bar} h-3 w-36 bg-white/25`} />
          </div>
          <div className={`${bar} hidden h-7 w-24 rounded-full bg-white/25 sm:block`} />
        </div>
        <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 sm:p-7 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5">
              <div className={`${bar} h-3 w-1/3`} />
              <div className={`${bar} mt-3 h-4 w-2/3`} />
            </div>
          ))}
        </div>
      </Card>
      <Card>
        <div className={`${bar} mb-5 h-5 w-40`} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className={`${bar} h-32 w-full`} />
          ))}
        </div>
      </Card>
    </div>
  );
}

export default function MemberDashboard() {
  const [member, setMember] = useState<Member | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<MemberPerformanceSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState("");

  useEffect(() => {
    let active = true;
    api
      .get<{ member: Member }>("/members/me")
      .then(({ data }) => {
        if (active) setMember(data.member);
      })
      .catch(() => {
        if (active) setError("Unable to load your associate record.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    api
      .get<MemberPerformanceSummary>("/dashboard/member-summary")
      .then(({ data }) => {
        if (active) setSummary(data);
      })
      .catch(() => {
        if (active) setSummaryError("Unable to load your sales and commission totals.");
      })
      .finally(() => {
        if (active) setSummaryLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <DashboardLayout title="Associate Portal" navItems={memberNavItems}>
      {!member && <h1 className="mb-6 text-2xl font-bold text-navy">My Dashboard</h1>}
      {loading && !member && <DashboardLoadingState />}
      {error && <p className="text-red-600">{error}</p>}
      {member && (
        <div className="dashboard-content-enter space-y-6">
          <div className="w-full">
            <WeatherPanel name={member.name} />
          </div>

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
              <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-4">
                  <AssociateAvatar
                    memberId={member.id}
                    name={member.name}
                    hasPhoto={member.hasProfilePhoto}
                    className="h-16 w-16 rounded-2xl border border-white/20 bg-white/10 text-xl shadow-soft backdrop-blur-sm"
                  />
                  <div className="min-w-0">
                    <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-light">
                      Associate profile
                    </p>
                    <h2 className="truncate text-xl font-semibold sm:text-2xl">{member.name}</h2>
                    <p className="mt-1 text-sm text-white/70">
                      Associate code <span className="font-medium text-white">{member.memberCode}</span>
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 sm:justify-end">
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white">
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 rounded-full ${
                        member.status.toUpperCase() === "ACTIVE" ? "bg-emerald-400" : "bg-amber-300"
                      }`}
                    />
                    {member.status}
                  </span>
                  <span className="inline-flex items-center rounded-full border border-gold-light/30 bg-gold-light/15 px-3 py-1.5 text-xs font-medium text-white">
                    {member.rank?.name ?? "Associate"}
                  </span>
                </div>
              </div>
            </div>
            <div className="p-5 sm:p-7">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-navy">Associate details</h3>
                  <p className="mt-0.5 text-xs text-charcoal/55">
                    Personal and account information
                  </p>
                </div>
              </div>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <ProfileField
                  label="Sponsor"
                  value={
                    member.sponsor
                      ? `${member.sponsor.name} (${member.sponsor.memberCode})`
                      : "-"
                  }
                />
                <ProfileField
                  label="Booking Amount"
                  value={Number(member.bookingAmount).toLocaleString("en-IN")}
                />
                <ProfileField label="Email" value={member.email ?? "-"} />
                <ProfileField label="Phone" value={member.phone ?? "-"} />
                <ProfileField label="Aadhaar" value={member.aadhaarNumber} />
                <ProfileField label="PAN" value={member.panNumber} />
                <ProfileField label="Date of Birth" value={formatDate(member.dateOfBirth)} />
                <ProfileField label="Nominee" value={member.nomineeName ?? "-"} />
                <ProfileField label="Relationship" value={member.relationship ?? "-"} />
                <ProfileField
                  label="Address"
                  value={member.address ?? "-"}
                  className="sm:col-span-2 xl:col-span-4"
                />
              </dl>
            </div>
          </Card>

          <section aria-label="Sales and commission summary">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-navy">Sales &amp; commissions</h2>
                <p className="mt-1 text-sm text-charcoal/60">
                  Your all-time totals and current-month performance
                </p>
              </div>
              {summary && (
                <span className="rounded-full bg-gold/10 px-3 py-1 text-xs font-semibold text-navy">
                  {formatMonth(summary.month)}
                </span>
              )}
              <Link
                to="/member/sales-history"
                className="text-sm font-semibold text-gold transition-colors hover:text-navy"
              >
                View sales history
              </Link>
            </div>
            {summaryError && (
              <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {summaryError}
              </p>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  label: "Total sales",
                  amount: summary?.sales.totalAmount,
                  count: summary?.sales.totalCount,
                  detail: (count: number) => `${count} ${count === 1 ? "sale" : "sales"} recorded`,
                  tone: "border-gold/20 bg-gold/5",
                },
                {
                  label: "This month sales",
                  amount: summary?.sales.monthAmount,
                  count: summary?.sales.monthCount,
                  detail: (count: number) => `${count} ${count === 1 ? "sale" : "sales"} this month`,
                  tone: "border-blue-100 bg-blue-50/50",
                },
                {
                  label: "Total commission",
                  amount: summary?.commissions.totalNetAmount,
                  count: summary?.commissions.totalCount,
                  detail: (count: number) => `${count} ${count === 1 ? "commission" : "commissions"} · net after TDS`,
                  tone: "border-emerald-100 bg-emerald-50/50",
                },
                {
                  label: "This month commission",
                  amount: summary?.commissions.monthNetAmount,
                  count: summary?.commissions.monthCount,
                  detail: (count: number) => `${count} ${count === 1 ? "commission" : "commissions"} · net after TDS`,
                  tone: "border-amber-100 bg-amber-50/50",
                },
              ].map((metric) => (
                <Card key={metric.label} className={`border ${metric.tone}`}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-charcoal/55">
                    {metric.label}
                  </p>
                  {summaryLoading ? (
                    <span
                      aria-hidden="true"
                      className="mt-4 block h-7 w-32 animate-pulse rounded bg-slate-200"
                    />
                  ) : (
                    <p className="mt-3 break-words text-xl font-bold tabular-nums text-navy">
                      {formatINR(metric.amount ?? "0")}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-charcoal/55">
                    {summaryLoading
                      ? "Loading totals..."
                      : metric.detail(metric.count ?? 0)}
                  </p>
                </Card>
              ))}
            </div>
          </section>

          <AssociateMonthlyActivity memberId={member.id} />

        </div>
      )}
    </DashboardLayout>
  );
}
