import { useEffect, useState, type FormEvent } from "react";
import axios from "axios";
import Button from "./ui/Button";
import Card from "./ui/Card";
import LoadingSpinner from "./ui/LoadingSpinner";
import ConfirmDialog from "./ConfirmDialog";
import { api } from "../lib/api";
import { formatDate } from "../lib/format";
import {
  closePrintWindow,
  fetchAllPages,
  formatAssociateReportIdentity,
  openPrintWindow,
  printReport,
} from "../lib/printReport";

type LedgerDirection = "CREDIT" | "DEBIT";
type LedgerSource = "OPENING_BALANCE" | "ADMIN_ADJUSTMENT" | "COMMISSION";

interface LedgerEntry {
  id: string;
  direction: LedgerDirection;
  source: LedgerSource;
  amount: string;
  description: string;
  createdAt: string;
  createdBy: string;
}

interface LedgerResponse {
  entries: LedgerEntry[];
  totalCredits: string;
  totalDebits: string;
  balance: string;
  currentBalance: string;
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

interface MemberLedgerPanelProps {
  endpoint: string;
  allowAdjust?: boolean;
  associateName?: string | null;
  associateId?: string | null;
}

const PAGE_SIZE = 20;

function startOfLocalDay(value: string, daysOffset = 0): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day + daysOffset).toISOString();
}

function formatINR(value: string): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

export default function MemberLedgerPanel({
  endpoint,
  allowAdjust = false,
  associateName,
  associateId,
}: MemberLedgerPanelProps) {
  const [ledger, setLedger] = useState<LedgerResponse | null>(null);
  const [page, setPage] = useState(1);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [direction, setDirection] = useState<LedgerDirection>("CREDIT");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [editingEntry, setEditingEntry] = useState<LedgerEntry | null>(null);
  const [editDirection, setEditDirection] = useState<LedgerDirection>("CREDIT");
  const [editAmount, setEditAmount] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [entryToDelete, setEntryToDelete] = useState<LedgerEntry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [printing, setPrinting] = useState(false);
  const invalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  useEffect(() => {
    if (invalidDateRange) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError("");
    api
      .get<LedgerResponse>(endpoint, {
        params: {
          page,
          pageSize: PAGE_SIZE,
          dateFrom: dateFrom ? startOfLocalDay(dateFrom) : undefined,
          dateBefore: dateTo ? startOfLocalDay(dateTo, 1) : undefined,
        },
      })
      .then(({ data }) => {
        if (active) setLedger(data);
      })
      .catch(() => {
        if (active) setError("Unable to load this ledger.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [endpoint, page, refreshKey, dateFrom, dateTo, invalidDateRange]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await api.post(endpoint, {
        direction,
        amount,
        description: description.trim(),
      });
      setAmount("");
      setDescription("");
      setPage(1);
      setRefreshKey((current) => current + 1);
    } catch (submitError) {
      const message = axios.isAxiosError<{ message?: string }>(submitError)
        ? submitError.response?.data?.message
        : undefined;
      setError(message ?? "Unable to save the ledger entry.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingEntry) return;
    setError("");
    setSubmitting(true);
    try {
      await api.put(`${endpoint}/${editingEntry.id}`, {
        direction: editDirection,
        amount: editAmount,
        description: editDescription.trim(),
      });
      setEditingEntry(null);
      setRefreshKey((current) => current + 1);
    } catch (updateError) {
      const message = axios.isAxiosError<{ message?: string }>(updateError)
        ? updateError.response?.data?.message
        : undefined;
      setError(message ?? "Unable to update the ledger entry.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!entryToDelete || deleting) return;
    setError("");
    setDeleting(true);
    try {
      await api.delete(`${endpoint}/${entryToDelete.id}`);
      setEntryToDelete(null);
      if (ledger?.entries.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        setRefreshKey((current) => current + 1);
      }
    } catch (deleteError) {
      const message = axios.isAxiosError<{ message?: string }>(deleteError)
        ? deleteError.response?.data?.message
        : undefined;
      setError(message ?? "Unable to delete the ledger entry.");
    } finally {
      setDeleting(false);
    }
  };

  const startEditing = (entry: LedgerEntry) => {
    setError("");
    setEditingEntry(entry);
    setEditDirection(entry.direction);
    setEditAmount(entry.amount);
    setEditDescription(entry.description);
  };

  const handlePrint = async () => {
    const printWindow = openPrintWindow("Associate ledger");
    if (!printWindow) {
      setError("Allow pop-ups for this site to print reports.");
      return;
    }

    setError("");
    setPrinting(true);
    try {
      const entries = await fetchAllPages(async (currentPage, pageSize) => {
        const { data } = await api.get<LedgerResponse>(endpoint, {
          params: {
            page: currentPage,
            pageSize,
            dateFrom: dateFrom ? startOfLocalDay(dateFrom) : undefined,
            dateBefore: dateTo ? startOfLocalDay(dateTo, 1) : undefined,
          },
        });
        return { rows: data.entries, totalPages: data.pagination.totalPages };
      });

      printReport(
        {
          title: allowAdjust ? "Associate ledger" : "My ledger",
          subtitle: [
            formatAssociateReportIdentity(associateName, associateId),
            dateFrom || dateTo
              ? `Date range: ${dateFrom || "Beginning"} to ${dateTo || "Present"}`
              : "All ledger transactions",
          ].join(" · "),
          columns: [
            { header: "Date" },
            { header: "Entry" },
            { header: "Description" },
            { header: "Amount", align: "right" },
            { header: "Recorded by" },
          ],
          rows: entries.map((entry) => [
            formatDate(entry.createdAt),
            entry.source === "OPENING_BALANCE"
              ? "Opening credit"
              : entry.source === "COMMISSION"
                ? "Commission credit"
                : entry.direction === "CREDIT"
                  ? "Credit"
                  : "Debit",
            entry.description,
            `${entry.direction === "CREDIT" ? "+" : "-"}${formatINR(entry.amount)}`,
            entry.createdBy,
          ]),
          summary: ledger
            ? [
                { label: "Credits", value: formatINR(ledger.totalCredits) },
                { label: "Debits", value: formatINR(ledger.totalDebits) },
                {
                  label: dateFrom || dateTo ? "Range balance" : "Ledger balance",
                  value: formatINR(ledger.balance),
                },
                { label: "Current balance", value: formatINR(ledger.currentBalance) },
              ]
            : [],
        },
        printWindow
      );
    } catch (printError) {
      closePrintWindow(printWindow);
      setError(
        printError instanceof Error
          ? printError.message
          : "Unable to prepare the ledger for printing."
      );
    } finally {
      setPrinting(false);
    }
  };

  return (
    <Card>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-navy">Associate ledger</h3>
          <p className="mt-1 text-xs text-charcoal/55">
            INR credits and debits, including commission credits.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => void handlePrint()}
          disabled={loading || printing || !ledger || invalidDateRange}
        >
          {printing ? "Preparing..." : "Print ledger"}
        </Button>
      </div>

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-charcoal/55">
            Current balance
          </p>
          <p className={`mt-1.5 text-lg font-bold ${
            Number(ledger?.currentBalance ?? 0) < 0 ? "text-red-700" : "text-navy"
          }`}>
            {formatINR(ledger?.currentBalance ?? "0")}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800/70">
            {dateFrom || dateTo ? "Range credits" : "Total credits"}
          </p>
          <p className="mt-1.5 text-lg font-bold text-emerald-900">
            {formatINR(ledger?.totalCredits ?? "0")}
          </p>
        </div>
        <div className="rounded-xl border border-rose-100 bg-rose-50/70 p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-800/70">
            {dateFrom || dateTo ? "Range debits" : "Total debits"}
          </p>
          <p className="mt-1.5 text-lg font-bold text-rose-900">
            {formatINR(ledger?.totalDebits ?? "0")}
          </p>
        </div>
      </div>

      {allowAdjust && !editingEntry && (
        <form
          className="mb-5 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2"
          onSubmit={handleSubmit}
        >
          <label className="text-xs font-semibold text-charcoal/70">
            Transaction
            <select
              className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-navy"
              value={direction}
              onChange={(event) => setDirection(event.target.value as LedgerDirection)}
              disabled={submitting}
            >
              <option value="CREDIT">Add funds (credit)</option>
              <option value="DEBIT">Withdraw funds (debit)</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-charcoal/70">
            Amount (INR)
            <input
              className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-navy"
              type="number"
              min="0.01"
              step="0.01"
              max="999999999999.99"
              required
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              disabled={submitting}
            />
          </label>
          <label className="text-xs font-semibold text-charcoal/70 sm:col-span-2">
            Description (required)
            <textarea
              className="mt-1 block min-h-20 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-navy"
              minLength={3}
              maxLength={500}
              required
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              disabled={submitting}
            />
          </label>
          <p className="text-xs text-charcoal/55 sm:col-span-2">
            Withdrawals may make the balance negative. Opening balance and commission entries are
            system-managed; admin adjustments can be edited or deleted.
          </p>
          <div className="sm:col-span-2 sm:justify-self-end">
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving..." : direction === "CREDIT" ? "Add credit" : "Record withdrawal"}
            </Button>
          </div>
        </form>
      )}

      {editingEntry && (
        <form
          className="mb-5 grid grid-cols-1 gap-3 rounded-xl border border-gold/40 bg-gold/5 p-4 sm:grid-cols-2"
          onSubmit={handleUpdate}
        >
          <div className="text-sm font-semibold text-navy sm:col-span-2">
            Edit ledger adjustment
          </div>
          <label className="text-xs font-semibold text-charcoal/70">
            Transaction
            <select
              className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-navy"
              value={editDirection}
              onChange={(event) => setEditDirection(event.target.value as LedgerDirection)}
              disabled={submitting}
            >
              <option value="CREDIT">Credit</option>
              <option value="DEBIT">Debit</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-charcoal/70">
            Amount (INR)
            <input
              className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-navy"
              type="number"
              min="0.01"
              step="0.01"
              max="999999999999.99"
              required
              value={editAmount}
              onChange={(event) => setEditAmount(event.target.value)}
              disabled={submitting}
            />
          </label>
          <label className="text-xs font-semibold text-charcoal/70 sm:col-span-2">
            Description
            <textarea
              className="mt-1 block min-h-20 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-navy"
              minLength={3}
              maxLength={500}
              required
              value={editDescription}
              onChange={(event) => setEditDescription(event.target.value)}
              disabled={submitting}
            />
          </label>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingEntry(null)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </form>
      )}

      <div className="mb-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="text-xs font-semibold text-charcoal/70">
          From date
          <input
            type="date"
            max={dateTo || undefined}
            className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-navy"
            value={dateFrom}
            onChange={(event) => {
              setPage(1);
              setDateFrom(event.target.value);
            }}
          />
        </label>
        <label className="text-xs font-semibold text-charcoal/70">
          To date
          <input
            type="date"
            min={dateFrom || undefined}
            className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-navy"
            value={dateTo}
            onChange={(event) => {
              setPage(1);
              setDateTo(event.target.value);
            }}
          />
        </label>
        <Button
          type="button"
          variant="outline"
          className="px-3 py-2.5"
          disabled={!dateFrom && !dateTo}
          onClick={() => {
            setPage(1);
            setDateFrom("");
            setDateTo("");
          }}
        >
          Clear dates
        </Button>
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

      <div className="w-full overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-charcoal/60">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Entry</th>
              <th className="px-4 py-3">Description</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-4 py-3">Recorded by</th>
              {allowAdjust && <th className="px-4 py-3">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={allowAdjust ? 6 : 5} className="px-4 py-8 text-center text-charcoal/55">
                  <LoadingSpinner label="Loading ledger..." />
                </td>
              </tr>
            ) : ledger?.entries.length ? (
              ledger.entries.map((entry) => (
                <tr key={entry.id} className="border-t border-slate-100">
                  <td className="whitespace-nowrap px-4 py-3 text-charcoal/70">
                    {formatDate(entry.createdAt)}
                  </td>
                  <td className={`whitespace-nowrap px-4 py-3 font-semibold ${
                    entry.direction === "CREDIT" ? "text-emerald-700" : "text-rose-700"
                  }`}>
                    {entry.source === "OPENING_BALANCE"
                      ? "Opening credit"
                      : entry.source === "COMMISSION"
                        ? "Commission credit"
                        : entry.direction === "CREDIT"
                          ? "Credit"
                          : "Debit"}
                  </td>
                  <td className="max-w-sm whitespace-pre-wrap px-4 py-3 text-charcoal/80">
                    {entry.description}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-charcoal">
                    {entry.direction === "CREDIT" ? "+" : "-"}{formatINR(entry.amount)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-charcoal/70">
                    {entry.createdBy}
                  </td>
                  {allowAdjust && (
                    <td className="whitespace-nowrap px-4 py-3">
                      {entry.source === "ADMIN_ADJUSTMENT" ? (
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            className="px-2.5 py-1.5 text-xs"
                            onClick={() => startEditing(entry)}
                            disabled={submitting || deleting}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="danger"
                            className="px-2.5 py-1.5 text-xs"
                            onClick={() => setEntryToDelete(entry)}
                            disabled={submitting || deleting}
                          >
                            Delete
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-charcoal/45">Protected</span>
                      )}
                    </td>
                  )}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={allowAdjust ? 6 : 5} className="px-4 py-8 text-center text-charcoal/55">
                  {dateFrom || dateTo
                    ? "No ledger entries in this date range."
                    : "No ledger entries yet."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {ledger && (
        <div className="mt-3 flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-navy">
              {dateFrom || dateTo ? "Range balance" : "Ledger balance"}
            </p>
            <p className="text-xs text-charcoal/55">
              {dateFrom || dateTo
                ? "Credits minus debits for matching transactions"
                : "Total credits minus total debits"}
            </p>
          </div>
          <p className={`text-base font-bold ${
            Number(ledger.balance) < 0 ? "text-red-700" : "text-navy"
          }`}>
            {formatINR(ledger.balance)}
          </p>
        </div>
      )}

      {ledger && ledger.pagination.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-xs text-charcoal/55">
            Page {ledger.pagination.page} of {ledger.pagination.totalPages} ·{" "}
            {ledger.pagination.total} entries
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="px-3 py-2"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => current - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              className="px-3 py-2"
              disabled={page >= ledger.pagination.totalPages || loading}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={entryToDelete !== null}
        title="Delete ledger entry"
        confirmLabel={deleting ? "Deleting..." : "Delete"}
        onConfirm={handleDelete}
        onClose={() => {
          if (!deleting) setEntryToDelete(null);
        }}
      >
        {entryToDelete && (
          <>
            Delete this {entryToDelete.direction.toLowerCase()} adjustment of{" "}
            {formatINR(entryToDelete.amount)}? This cannot be undone.
          </>
        )}
      </ConfirmDialog>
    </Card>
  );
}
