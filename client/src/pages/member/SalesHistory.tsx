import { useEffect, useMemo, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import DataTable, { type Column } from "../../components/DataTable";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { memberNavItems } from "./memberNav";
import { api } from "../../lib/api";
import type { Sale } from "../../lib/types";
import { formatDate } from "../../lib/format";
import { isDateInRange } from "../../lib/dateRange";
import { formatAssociateReportIdentity, printReport } from "../../lib/printReport";
import { useAuth } from "../../lib/auth-context";

const saleColumns: Column<Sale>[] = [
  { key: "plotReference", header: "Plot Reference", render: (sale) => sale.plotReference },
  { key: "area", header: "Area", render: (sale) => sale.area },
  {
    key: "rate",
    header: "Rate / sq. ft.",
    render: (sale) => Number(sale.rate).toLocaleString("en-IN"),
  },
  {
    key: "amount",
    header: "Amount",
    render: (sale) => Number(sale.amount).toLocaleString("en-IN"),
  },
  { key: "saleDate", header: "Sale Date", render: (sale) => formatDate(sale.saleDate) },
];

export default function SalesHistory() {
  const { user } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  useEffect(() => {
    let active = true;
    api
      .get<{ sales: Sale[] }>("/sales/me")
      .then(({ data }) => {
        if (active) setSales(data.sales);
      })
      .catch(() => {
        if (active) setError("Unable to load your sales history.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const hasInvalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const filteredSales = useMemo(
    () =>
      hasInvalidDateRange
        ? []
        : sales.filter((sale) => isDateInRange(sale.saleDate, dateFrom, dateTo)),
    [dateFrom, dateTo, hasInvalidDateRange, sales]
  );

  const handlePrint = () => {
    try {
      printReport({
        title: "Sales history",
        subtitle: [
          formatAssociateReportIdentity(user?.name, user?.memberCode),
          dateFrom || dateTo
            ? `Date range: ${dateFrom || "Beginning"} to ${dateTo || "Present"}`
            : "All sales recorded for this associate",
        ].join(" · "),
        columns: [
          { header: "Plot reference" },
          { header: "Area (sq. ft.)", align: "right" },
          { header: "Rate / sq. ft.", align: "right" },
          { header: "Amount", align: "right" },
          { header: "Sale date" },
        ],
        rows: filteredSales.map((sale) => [
          sale.plotReference,
          Number(sale.area).toLocaleString("en-IN"),
          Number(sale.rate).toLocaleString("en-IN"),
          Number(sale.amount).toLocaleString("en-IN"),
          formatDate(sale.saleDate),
        ]),
        summary: [
          { label: "Sales records", value: String(filteredSales.length) },
          {
            label: "Total sales amount",
            value: filteredSales
              .reduce((total, sale) => total + Number(sale.amount), 0)
              .toLocaleString("en-IN", { style: "currency", currency: "INR" }),
          },
        ],
      });
    } catch (printError) {
      setError(
        printError instanceof Error
          ? printError.message
          : "Unable to prepare sales history for printing."
      );
    }
  };

  return (
    <DashboardLayout title="Associate Portal" navItems={memberNavItems}>
      <div className="mb-6">
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-gold">
          Account activity
        </p>
        <h1 className="text-2xl font-bold text-navy sm:text-3xl">Sales History</h1>
        <p className="mt-1 text-sm text-charcoal/60">Sales recorded for your associate account.</p>
      </div>

      <Card>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-navy">Sales history</h2>
            <p className="mt-1 text-sm text-charcoal/60">
              Review your recorded sales and sale dates.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-charcoal/65">
              {loading
                ? "Loading"
                : dateFrom || dateTo
                  ? `${filteredSales.length} of ${sales.length} sales`
                  : `${sales.length} ${sales.length === 1 ? "sale" : "sales"}`}
            </span>
            <Button
              type="button"
              variant="outline"
              onClick={handlePrint}
              disabled={loading || Boolean(error) || hasInvalidDateRange || filteredSales.length === 0}
            >
              Print sales
            </Button>
          </div>
        </div>
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div>
            <label
              htmlFor="sales-history-date-from"
              className="mb-1.5 block text-xs font-semibold text-charcoal/70"
            >
              From date
            </label>
            <input
              id="sales-history-date-from"
              type="date"
              value={dateFrom}
              onChange={(event) => setDateFrom(event.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/15"
            />
          </div>
          <div>
            <label
              htmlFor="sales-history-date-to"
              className="mb-1.5 block text-xs font-semibold text-charcoal/70"
            >
              To date
            </label>
            <input
              id="sales-history-date-to"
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
        <DataTable
          columns={saleColumns}
          rows={filteredSales}
          rowKey={(sale) => sale.id}
          loading={loading}
          emptyMessage={dateFrom || dateTo ? "No sales found for this date range." : "No sales recorded yet."}
        />
      </Card>
    </DashboardLayout>
  );
}
