import { useEffect, useMemo, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { memberNavItems } from "./memberNav";
import { api } from "../../lib/api";
import type { Commission } from "../../lib/types";
import { formatDate } from "../../lib/format";
import { isDateInRange } from "../../lib/dateRange";
import { formatAssociateReportIdentity, printReport } from "../../lib/printReport";
import { useAuth } from "../../lib/auth-context";
import AnimatedSearchInput from "../../components/AnimatedSearchInput";

type CommissionSortKey =
  | "sourceMember"
  | "type"
  | "baseAmount"
  | "percentage"
  | "amount"
  | "tdsAmount"
  | "netAmount"
  | "createdAt";

const commissionHeaders: {
  key: CommissionSortKey;
  label: string;
  alignRight?: boolean;
}[] = [
  { key: "sourceMember", label: "Source associate" },
  { key: "type", label: "Type" },
  { key: "baseAmount", label: "Base amount", alignRight: true },
  { key: "percentage", label: "Rate", alignRight: true },
  { key: "amount", label: "Gross", alignRight: true },
  { key: "tdsAmount", label: "TDS", alignRight: true },
  { key: "netAmount", label: "Net payable", alignRight: true },
  { key: "createdAt", label: "Date" },
];

function formatINR(amount: number | string): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

function getCommissionSortValue(
  commission: Commission,
  key: CommissionSortKey
): string | number {
  switch (key) {
    case "sourceMember":
      return commission.sourceMember.name;
    case "type":
      return commission.type === "JOINING" ? "Joining" : "Sale";
    case "baseAmount":
      return Number(commission.baseAmount);
    case "percentage":
      return Number(commission.percentage);
    case "amount":
      return Number(commission.amount);
    case "tdsAmount":
      return Number(commission.tdsAmount);
    case "netAmount":
      return Number(commission.netAmount);
    case "createdAt":
      return new Date(commission.createdAt).getTime();
  }
}

export default function CommissionHistory() {
  const { user } = useAuth();
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sort, setSort] = useState<{
    key: CommissionSortKey;
    direction: "asc" | "desc";
  }>({ key: "createdAt", direction: "desc" });

  useEffect(() => {
    let active = true;
    api
      .get<{ commissions: Commission[] }>("/commissions/me")
      .then(({ data }) => {
        if (active) setCommissions(data.commissions);
      })
      .catch(() => {
        if (active) setError("Unable to load your commission history.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const hasInvalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const matchingCommissions = useMemo(() => {
    if (hasInvalidDateRange) return [];

    const query = search.trim().toLocaleLowerCase("en-IN");
    const filtered = commissions.filter((commission) => {
      if (!isDateInRange(commission.createdAt, dateFrom, dateTo)) return false;
      if (!query) return true;
      const searchableText = [
        commission.sourceMember.name,
        commission.sourceMember.memberCode,
        commission.type,
        commission.type === "JOINING" ? "Joining" : "Sale",
        commission.baseAmount,
        commission.percentage,
        commission.amount,
        commission.tdsAmount,
        commission.netAmount,
        formatDate(commission.createdAt),
      ]
        .join(" ")
        .toLocaleLowerCase("en-IN");
      return searchableText.includes(query);
    });

    return filtered.sort((left, right) => {
      const leftValue = getCommissionSortValue(left, sort.key);
      const rightValue = getCommissionSortValue(right, sort.key);
      const comparison =
        typeof leftValue === "number" && typeof rightValue === "number"
          ? leftValue - rightValue
          : String(leftValue).localeCompare(String(rightValue), "en", { sensitivity: "base" });
      return sort.direction === "asc" ? comparison : -comparison;
    });
  }, [commissions, dateFrom, dateTo, hasInvalidDateRange, search, sort]);

  const handlePrint = () => {
    try {
      printReport({
        title: "Commission history",
        subtitle: [
          formatAssociateReportIdentity(user?.name, user?.memberCode),
          dateFrom || dateTo
            ? `Date range: ${dateFrom || "Beginning"} to ${dateTo || "Present"}`
            : "All commissions earned by this associate",
          search.trim() ? `Search: ${search.trim()}` : "",
        ]
          .filter(Boolean)
          .join(" · "),
        columns: [
            { header: "Source associate name" },
            { header: "Source associate ID" },
          { header: "Type" },
          { header: "Base amount", align: "right" },
          { header: "Rate", align: "right" },
          { header: "Gross", align: "right" },
          { header: "TDS", align: "right" },
          { header: "Net payable", align: "right" },
          { header: "Date" },
        ],
        rows: matchingCommissions.map((commission) => [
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
          { label: "Commission records", value: String(matchingCommissions.length) },
          {
            label: "Gross",
            value: formatINR(
              matchingCommissions.reduce((total, commission) => total + Number(commission.amount), 0)
            ),
          },
          {
            label: "TDS",
            value: formatINR(
              matchingCommissions.reduce((total, commission) => total + Number(commission.tdsAmount), 0)
            ),
          },
          {
            label: "Net payable",
            value: formatINR(
              matchingCommissions.reduce((total, commission) => total + Number(commission.netAmount), 0)
            ),
          },
        ],
      });
    } catch (printError) {
      setError(
        printError instanceof Error
          ? printError.message
          : "Unable to prepare commission history for printing."
      );
    }
  };

  return (
    <DashboardLayout title="Associate Portal" navItems={memberNavItems}>
      <div className="mb-6">
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-gold">
          Account activity
        </p>
        <h1 className="text-2xl font-bold text-navy sm:text-3xl">Commission History</h1>
        <p className="mt-1 text-sm text-charcoal/60">
          Review gross commission, TDS, and net payable.
        </p>
      </div>

      <Card>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-navy">Commission history</h2>
            <p className="mt-1 text-sm text-charcoal/60">
              Gross commission, TDS, and net payable
            </p>
          </div>
          <div className="flex flex-wrap gap-2 sm:justify-end">
            <label className="relative block w-full sm:max-w-xs">
              <span className="sr-only">Search commission history</span>
              <AnimatedSearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search name, code, type, or date"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none transition placeholder:text-charcoal/40 focus:border-gold focus:ring-2 focus:ring-gold/15"
              />
            </label>
            <Button
              type="button"
              variant="outline"
              onClick={handlePrint}
              disabled={loading || Boolean(error) || hasInvalidDateRange || matchingCommissions.length === 0}
            >
              Print commissions
            </Button>
          </div>
        </div>
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div>
            <label
              htmlFor="commission-history-date-from"
              className="mb-1.5 block text-xs font-semibold text-charcoal/70"
            >
              From date
            </label>
            <input
              id="commission-history-date-from"
              type="date"
              value={dateFrom}
              onChange={(event) => setDateFrom(event.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/15"
            />
          </div>
          <div>
            <label
              htmlFor="commission-history-date-to"
              className="mb-1.5 block text-xs font-semibold text-charcoal/70"
            >
              To date
            </label>
            <input
              id="commission-history-date-to"
              type="date"
              value={dateTo}
              onChange={(event) => setDateTo(event.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/15"
            />
          </div>
          {(dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => {
                setDateFrom("");
                setDateTo("");
              }}
              className="px-1 py-2.5 text-sm font-medium text-navy hover:text-gold"
            >
              Clear dates
            </button>
          )}
        </div>
        {hasInvalidDateRange && (
          <p role="alert" className="mb-4 text-sm text-red-600">
            The start date must be on or before the end date.
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </p>
        )}
        <div className="mb-3 text-xs text-charcoal/55">
          {loading
            ? "Loading commission history..."
            : `${matchingCommissions.length} ${
                matchingCommissions.length === 1 ? "record" : "records"
              }`}
        </div>
        <div className="w-full overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table
            aria-busy={loading}
            className="w-full min-w-[980px] text-left text-sm"
          >
            <caption className="sr-only">Commission history and payment details</caption>
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-charcoal/60">
              <tr>
                {commissionHeaders.map((header) => {
                  const active = sort.key === header.key;
                  return (
                    <th
                      key={header.key}
                      scope="col"
                      aria-sort={
                        active
                          ? sort.direction === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                      className={`whitespace-nowrap px-4 py-3 ${
                        header.alignRight ? "text-right" : "text-left"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setSort((current) => ({
                            key: header.key,
                            direction:
                              current.key === header.key && current.direction === "asc"
                                ? "desc"
                                : "asc",
                          }))
                        }
                        className={`inline-flex items-center gap-1.5 hover:text-navy ${
                          header.alignRight ? "justify-end" : "justify-start"
                        }`}
                      >
                        {header.label}
                        <span
                          aria-hidden="true"
                          className={active ? "text-gold" : "text-charcoal/30"}
                        >
                          {active ? (sort.direction === "asc" ? "↑" : "↓") : "↕"}
                        </span>
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                Array.from({ length: 5 }, (_, rowIndex) => (
                  <tr key={`loading-${rowIndex}`} aria-hidden="true">
                    {commissionHeaders.map((header, columnIndex) => (
                      <td key={header.key} className="px-4 py-4">
                        <span
                          className={`block h-4 animate-pulse rounded bg-slate-200 ${
                            columnIndex % 3 === 0
                              ? "w-2/3"
                              : columnIndex % 3 === 1
                                ? "w-5/6"
                                : "w-1/2"
                          }`}
                        />
                      </td>
                    ))}
                  </tr>
                ))
              ) : commissions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center">
                    <p className="font-medium text-navy">No commissions yet</p>
                    <p className="mt-1 text-sm text-charcoal/55">
                      Commission entries will appear here when they are recorded.
                    </p>
                  </td>
                </tr>
              ) : matchingCommissions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center">
                    <p className="font-medium text-navy">No matching commissions</p>
                    <p className="mt-1 text-sm text-charcoal/55">
                      Try another name, associate code, commission type, or date.
                    </p>
                  </td>
                </tr>
              ) : (
                matchingCommissions.map((commission) => (
                  <tr key={commission.id} className="transition-colors hover:bg-lightbg/70">
                    <td className="px-4 py-3">
                      <p className="font-medium text-navy">{commission.sourceMember.name}</p>
                      <p className="mt-0.5 text-xs text-charcoal/55">
                        {commission.sourceMember.memberCode}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                          commission.type === "JOINING"
                            ? "bg-gold/10 text-navy"
                            : "bg-indigo-50 text-indigo-700"
                        }`}
                      >
                        {commission.type === "JOINING" ? "Joining" : "Sale"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-charcoal/75">
                      {formatINR(commission.baseAmount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold tabular-nums text-charcoal/75">
                        {commission.percentage}%
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-charcoal/75">
                      {formatINR(commission.amount)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-charcoal/75">
                      {formatINR(commission.tdsAmount)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-emerald-800">
                      {formatINR(commission.netAmount)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-charcoal/70">
                      {formatDate(commission.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </DashboardLayout>
  );
}
