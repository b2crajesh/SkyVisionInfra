import { useEffect, useState, type FormEvent } from "react";
import axios from "axios";
import DashboardLayout from "../../components/DashboardLayout";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import FormField from "../../components/FormField";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import { memberNavItems } from "./memberNav";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import type { MemberReferral } from "../../lib/types";
import { useToast } from "../../components/ToastProvider";

const PAGE_SIZE = 20;

const referralStatusTone = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
  CONVERTED: "gold",
} as const;

export default function Referrals() {
  const { toast } = useToast();
  const [referrals, setReferrals] = useState<MemberReferral[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    api
      .get<{
        referrals: MemberReferral[];
        pagination: { total: number };
      }>("/members/me/referrals", { params: { page, pageSize: PAGE_SIZE } })
      .then(({ data }) => {
        if (!active) return;
        setReferrals(data.referrals);
        setTotal(data.pagination.total);
      })
      .catch(() => active && setLoadError("Unable to load your referrals. Please try again."))
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [page]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!consentConfirmed) {
      toast("Confirm that the prospective associate agreed to share their contact details.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post<{ referral: MemberReferral }>("/members/me/referrals", {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        consentConfirmed,
      });
      if (page === 1) {
        setReferrals((current) => [data.referral, ...current].slice(0, PAGE_SIZE));
      }
      setPage(1);
      setTotal((current) => current + 1);
      setName("");
      setPhone("");
      setEmail("");
      setConsentConfirmed(false);
      toast("Referral submitted for admin review.", "success");
    } catch (error) {
      const message = axios.isAxiosError<{ message?: string }>(error)
        ? error.response?.data?.message
        : undefined;
      toast(message ?? "Unable to submit this referral. Check the details and try again.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <DashboardLayout title="Associate Portal" navItems={memberNavItems}>
      <div className="mb-6">
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-gold">
          Associate network
        </p>
        <h1 className="text-2xl font-bold text-navy sm:text-3xl">Refer an Associate</h1>
        <p className="mt-1 text-sm text-charcoal/60">
          Submit a prospective associate for admin review; an account is created only after the
          referral is approved and registration is completed.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <Card>
          <h2 className="text-base font-semibold text-navy">New referral</h2>
          <p className="mt-1 text-sm text-charcoal/60">
            Share only the person’s name and contact details. Admin will collect remaining
            registration information separately.
          </p>
          <form className="mt-5 space-y-1" onSubmit={handleSubmit}>
            <FormField
              label="Prospective associate name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              minLength={2}
              maxLength={120}
              autoComplete="name"
            />
            <FormField
              label="Phone number"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))}
              required
              inputMode="numeric"
              pattern="[0-9]{10}"
              maxLength={10}
              hint="10 digits, no spaces"
              autoComplete="tel"
            />
            <FormField
              label="Email address"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              maxLength={254}
              autoComplete="email"
            />
            <label className="my-4 flex items-start gap-2 text-sm text-charcoal/75">
              <input
                type="checkbox"
                className="mt-1 accent-gold"
                checked={consentConfirmed}
                onChange={(event) => setConsentConfirmed(event.target.checked)}
              />
              <span>
                I have the prospective associate’s permission to share these contact details with
                Sky Vision Infra.
              </span>
            </label>
            <Button type="submit" disabled={submitting || !consentConfirmed}>
              {submitting ? "Submitting..." : "Submit for review"}
            </Button>
          </form>
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-navy">My referrals</h2>
              <p className="mt-1 text-sm text-charcoal/60">Track review and registration status.</p>
            </div>
            <Badge tone="gold">{total}</Badge>
          </div>
          {loading ? (
            <div className="py-8 text-center">
              <LoadingSpinner label="Loading referrals..." />
            </div>
          ) : loadError ? (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
              {loadError}
            </p>
          ) : referrals.length === 0 ? (
            <p className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-charcoal/60">
              You haven’t submitted any referrals yet.
            </p>
          ) : (
            <ul className="space-y-3">
              {referrals.map((referral) => (
                <li key={referral.id} className="rounded-xl border border-slate-200/80 bg-white/70 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-navy">{referral.name}</p>
                      <p className="mt-1 text-sm text-charcoal/65">{referral.phone}</p>
                      {referral.email && (
                        <p className="break-all text-sm text-charcoal/65">{referral.email}</p>
                      )}
                    </div>
                    <Badge tone={referralStatusTone[referral.status]}>{referral.status}</Badge>
                  </div>
                  <p className="mt-3 text-xs text-charcoal/50">
                    Submitted {formatDate(referral.createdAt)}
                    {referral.convertedMember && (
                      <span> · Associate code {referral.convertedMember.memberCode}</span>
                    )}
                  </p>
                  {referral.reviewNote && (
                    <p className="mt-2 text-sm text-charcoal/70">
                      Admin note: {referral.reviewNote}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!loading && totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
              <span className="text-sm text-charcoal/60">Page {page} of {totalPages}</span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  className="px-3 py-2"
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={page >= totalPages}
                  onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                  className="px-3 py-2"
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}
