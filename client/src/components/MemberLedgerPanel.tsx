import { useEffect, useState, type FormEvent } from "react";
import axios from "axios";
import Button from "./ui/Button";
import Card from "./ui/Card";
import LoadingSpinner from "./ui/LoadingSpinner";
import { api } from "../lib/api";
import { formatDate } from "../lib/format";

type LedgerDirection = "CREDIT" | "DEBIT";
type LedgerSource = "OPENING_BALANCE" | "ADMIN_ADJUSTMENT";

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
}

const PAGE_SIZE = 20;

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
}: MemberLedgerPanelProps) {
  const [ledger, setLedger] = useState<LedgerResponse | null>(null);
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [direction, setDirection] = useState<LedgerDirection>("CREDIT");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api
      .get<LedgerResponse>(endpoint, { params: { page, pageSize: PAGE_SIZE } })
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
  }, [endpoint, page, refreshKey]);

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

  return (
    <Card>
      <div className="mb-5">
        <h3 className="text-base font-semibold text-navy">Associate ledger</h3>
        <p className="mt-1 text-xs text-charcoal/55">
          INR credits and debits. Opening credit is based on booking amount; later booking amount
          edits do not change this ledger.
        </p>
      </div>

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-charcoal/55">
            Current balance
          </p>
          <p className={`mt-1.5 text-lg font-bold ${
            Number(ledger?.balance ?? 0) < 0 ? "text-red-700" : "text-navy"
          }`}>
            {formatINR(ledger?.balance ?? "0")}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800/70">
            Total credits
          </p>
          <p className="mt-1.5 text-lg font-bold text-emerald-900">
            {formatINR(ledger?.totalCredits ?? "0")}
          </p>
        </div>
        <div className="rounded-xl border border-rose-100 bg-rose-50/70 p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-800/70">
            Total debits
          </p>
          <p className="mt-1.5 text-lg font-bold text-rose-900">
            {formatINR(ledger?.totalDebits ?? "0")}
          </p>
        </div>
      </div>

      {allowAdjust && (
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
            Withdrawals may make the balance negative. Entries are permanent; correct mistakes with
            an opposite entry and a clear description.
          </p>
          <div className="sm:col-span-2 sm:justify-self-end">
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving..." : direction === "CREDIT" ? "Add credit" : "Record withdrawal"}
            </Button>
          </div>
        </form>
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
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-charcoal/55">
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
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-charcoal/55">
                  No ledger entries yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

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
    </Card>
  );
}
