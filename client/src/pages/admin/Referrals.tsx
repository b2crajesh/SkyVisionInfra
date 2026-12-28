import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import DataTable, { type Column } from "../../components/DataTable";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import AssociateAvatar from "../../components/AssociateAvatar";
import FormField from "../../components/FormField";
import { adminNavItems } from "./adminNav";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import type { MemberReferral, MemberReferralStatus, Rank } from "../../lib/types";
import { useToast } from "../../components/ToastProvider";

const PAGE_SIZE = 25;

const referralStatusTone = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
  CONVERTED: "gold",
} as const;

interface ReviewAction {
  referral: MemberReferral;
  status: "APPROVED" | "REJECTED";
}

interface CredentialsResult {
  memberCode: string;
  userId: string;
  tempPassword: string;
  delivery: { email: "sent" | "failed" | "skipped"; whatsapp: "sent" | "failed" | "skipped" };
}

export default function Referrals() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [referrals, setReferrals] = useState<MemberReferral[]>([]);
  const [ranks, setRanks] = useState<Rank[]>([]);
  const [rankError, setRankError] = useState("");
  const [status, setStatus] = useState<MemberReferralStatus | "">("PENDING");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reviewAction, setReviewAction] = useState<ReviewAction | null>(null);
  const [reviewingId, setReviewingId] = useState("");
  const [rankId, setRankId] = useState("");
  const [bookingAmount, setBookingAmount] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [credentialsResult, setCredentialsResult] = useState<CredentialsResult | null>(null);

  const loadReferrals = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const { data } = await api.get<{
        referrals: MemberReferral[];
        pagination: { total: number };
      }>("/members/referrals", {
        params: { status: status || undefined, page, pageSize: PAGE_SIZE },
      });
      setReferrals(data.referrals);
      setTotal(data.pagination.total);
    } catch {
      setLoadError("Unable to load referral requests. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    void loadReferrals();
  }, [loadReferrals]);

  useEffect(() => {
    api
      .get<{ ranks: Rank[] }>("/ranks")
      .then(({ data }) => setRanks(data.ranks))
      .catch(() => setRankError("Unable to load ranks. Refresh this page before approving."));
  }, []);

  const availableRanks = useMemo(() => {
    if (!reviewAction) return [];
    const maximumCommission = reviewAction.referral.referrer.rank?.commissionPercentage;
    return ranks.filter(
      (rank) => maximumCommission === undefined || rank.commissionPercentage <= maximumCommission
    );
  }, [ranks, reviewAction]);

  useEffect(() => {
    if (reviewAction?.status !== "APPROVED" || rankId || availableRanks.length === 0) return;
    setRankId(availableRanks[0].id);
  }, [availableRanks, rankId, reviewAction]);

  const openReview = (referral: MemberReferral, nextStatus: "APPROVED" | "REJECTED") => {
    const maximumCommission = referral.referrer.rank?.commissionPercentage;
    const firstEligibleRank = ranks.find(
      (rank) => maximumCommission === undefined || rank.commissionPercentage <= maximumCommission
    );
    setReviewAction({ referral, status: nextStatus });
    setRankId(nextStatus === "APPROVED" ? firstEligibleRank?.id ?? "" : "");
    setBookingAmount("");
    setReviewNote("");
  };

  const confirmReview = async () => {
    if (!reviewAction || reviewingId) return;
    const isAutoConversion =
      reviewAction.status === "APPROVED" && Boolean(reviewAction.referral.canAutoConvert);
    if (
      isAutoConversion &&
      (!rankId || bookingAmount.trim() === "" || Number.isNaN(Number(bookingAmount)) || Number(bookingAmount) < 0)
    ) {
      toast("Choose an eligible rank and enter a non-negative booking amount.", "error");
      return;
    }
    setReviewingId(reviewAction.referral.id);
    try {
      const { data } = await api.patch<{
        referral: MemberReferral;
        credentials?: { userId: string; tempPassword: string };
        delivery?: CredentialsResult["delivery"];
        manualRegistrationRequired?: boolean;
      }>(`/members/referrals/${reviewAction.referral.id}/review`, {
        status: reviewAction.status,
        reviewNote: reviewNote.trim() || undefined,
        ...(isAutoConversion
          ? { rankId, bookingAmount: Number(bookingAmount) }
          : {}),
      });
      if (data.credentials && data.delivery && data.referral.convertedMember) {
        setCredentialsResult({
          memberCode: data.referral.convertedMember.memberCode,
          userId: data.credentials.userId,
          tempPassword: data.credentials.tempPassword,
          delivery: data.delivery,
        });
        toast("Referral approved and associate account created.", "success");
      } else if (data.manualRegistrationRequired) {
        toast("Legacy referral approved. Complete its registration from the referral list.", "success");
      } else {
        toast("Referral rejected.", "success");
      }
      setReviewAction(null);
      await loadReferrals();
    } catch (error) {
      const message = axios.isAxiosError<{ message?: string }>(error)
        ? error.response?.data?.message
        : undefined;
      toast(message ?? "Unable to update this referral. Refresh and try again.", "error");
    } finally {
      setReviewingId("");
    }
  };

  const closeReview = () => {
    if (reviewingId) return;
    setReviewAction(null);
  };

  const completeRegistration = (referral: MemberReferral) => {
    navigate("/admin/members/new", {
      state: {
        approvedReferral: {
          id: referral.id,
          name: referral.name,
          phone: referral.phone,
          email: referral.email ?? "",
          referrer: referral.referrer,
        },
      },
    });
  };

  const columns: Column<MemberReferral>[] = [
    {
      key: "prospect",
      header: "Prospective associate",
      render: (referral) => (
        <div className="flex min-w-48 items-center gap-3">
          <AssociateAvatar
            memberId={referral.id}
            name={referral.name}
            hasPhoto={referral.hasProfilePhoto || referral.convertedMember?.hasProfilePhoto}
            photoEndpoint={
              referral.convertedMember
                ? `/members/${referral.convertedMember.id}/photo`
                : `/members/referrals/${referral.id}/photo`
            }
            className="h-10 w-10 rounded-full bg-navy text-xs"
          />
          <div className="min-w-0">
            <p className="font-semibold text-navy">{referral.name}</p>
            <p className="mt-1 text-xs text-charcoal/60">{referral.phone}</p>
            {referral.email && <p className="break-all text-xs text-charcoal/60">{referral.email}</p>}
          </div>
        </div>
      ),
    },
    {
      key: "referrer",
      header: "Referred by",
      render: (referral) => (
        <div>
          <p className="font-medium text-navy">{referral.referrer.name}</p>
          <p className="text-xs text-charcoal/55">{referral.referrer.memberCode}</p>
        </div>
      ),
    },
    {
      key: "submitted",
      header: "Submitted",
      render: (referral) => formatDate(referral.createdAt),
    },
    {
      key: "status",
      header: "Status",
      render: (referral) => <Badge tone={referralStatusTone[referral.status]}>{referral.status}</Badge>,
    },
    {
      key: "actions",
      header: "Actions",
      render: (referral) => {
        if (referral.status === "PENDING") {
          return (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                className="px-3 py-2"
                onClick={() => openReview(referral, "APPROVED")}
              >
                Approve
              </Button>
              <Button
                type="button"
                variant="danger"
                className="px-3 py-2"
                onClick={() => openReview(referral, "REJECTED")}
              >
                Reject
              </Button>
            </div>
          );
        }
        if (referral.status === "APPROVED") {
          return (
            <Button
              type="button"
              variant="outline"
              className="px-3 py-2"
              onClick={() => completeRegistration(referral)}
            >
              Complete registration
            </Button>
          );
        }
        if (referral.convertedMember) {
          return (
            <Link
              to={`/admin/members/${referral.convertedMember.id}`}
              className="text-sm font-medium text-gold underline underline-offset-2"
            >
              {referral.convertedMember.memberCode}
            </Link>
          );
        }
        return <span className="text-sm text-charcoal/45">—</span>;
      },
    },
  ];

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const autoConversion = Boolean(reviewAction?.referral.canAutoConvert);
  const approvalDisabled =
    Boolean(reviewingId) ||
    (reviewAction?.status === "APPROVED" &&
      autoConversion &&
      (!rankId ||
        !bookingAmount.trim() ||
        Number.isNaN(Number(bookingAmount)) ||
        Number(bookingAmount) < 0));

  return (
    <DashboardLayout title="Admin Panel" navItems={adminNavItems}>
      <div className="mb-6">
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-gold">
          Associate network
        </p>
        <h1 className="text-2xl font-bold text-navy sm:text-3xl">Referral requests</h1>
        <p className="mt-1 text-sm text-charcoal/60">
          Review the submitted registration details. Approval creates the associate account and sends login credentials.
        </p>
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <label htmlFor="referral-status" className="mb-1.5 block text-xs font-semibold text-charcoal/70">
              Status
            </label>
            <select
              id="referral-status"
              className="min-w-48 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-navy shadow-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as MemberReferralStatus | "");
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="CONVERTED">Converted</option>
            </select>
          </div>
          <p className="text-sm text-charcoal/60">
            {total.toLocaleString("en-IN")} {total === 1 ? "request" : "requests"}
          </p>
        </div>

        <DataTable
          columns={columns}
          rows={referrals}
          rowKey={(referral) => referral.id}
          loading={loading}
          emptyMessage={loadError || "No referral requests found."}
        />
        {loadError && referrals.length > 0 && <p role="alert" className="mt-3 text-sm text-red-600">{loadError}</p>}
        <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm text-charcoal/60">
            Page {page} of {totalPages}
            <span className="ml-1 text-xs">({total.toLocaleString("en-IN")} total)</span>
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

      {reviewAction && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="referral-review-title"
            className="glass-surface max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-white/70 p-6 shadow-xl"
          >
            <h2 id="referral-review-title" className="mb-4 text-lg font-bold text-navy">
              {reviewAction.status === "APPROVED" ? "Review and approve referral" : "Reject referral"}
            </h2>
            {reviewAction.status === "APPROVED" ? (
              <>
                <div className="mb-5 flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                  <AssociateAvatar
                    memberId={reviewAction.referral.id}
                    name={reviewAction.referral.name}
                    hasPhoto={reviewAction.referral.hasProfilePhoto}
                    photoEndpoint={`/members/referrals/${reviewAction.referral.id}/photo`}
                    className="h-14 w-14 rounded-full bg-navy text-sm"
                  />
                  <div>
                    <p className="font-semibold text-navy">{reviewAction.referral.name}</p>
                    <p className="text-sm text-charcoal/65">
                      Referred by {reviewAction.referral.referrer.name} ({reviewAction.referral.referrer.memberCode})
                    </p>
                  </div>
                </div>
                <dl className="grid gap-x-6 gap-y-3 rounded-xl border border-slate-200/80 p-4 sm:grid-cols-2">
                  <div><dt className="text-xs text-charcoal/55">Phone</dt><dd className="font-medium text-navy">{reviewAction.referral.phone}</dd></div>
                  <div><dt className="text-xs text-charcoal/55">Email</dt><dd className="break-all font-medium text-navy">{reviewAction.referral.email || "—"}</dd></div>
                  <div><dt className="text-xs text-charcoal/55">Date of birth</dt><dd className="font-medium text-navy">{reviewAction.referral.dateOfBirth ? formatDate(reviewAction.referral.dateOfBirth) : "—"}</dd></div>
                  <div><dt className="text-xs text-charcoal/55">Address</dt><dd className="font-medium text-navy">{reviewAction.referral.address || "—"}</dd></div>
                  <div><dt className="text-xs text-charcoal/55">Aadhaar</dt><dd className="font-medium text-navy">{reviewAction.referral.aadhaarNumber || "—"}</dd></div>
                  <div><dt className="text-xs text-charcoal/55">PAN</dt><dd className="font-medium text-navy">{reviewAction.referral.panNumber || "—"}</dd></div>
                  <div><dt className="text-xs text-charcoal/55">Nominee</dt><dd className="font-medium text-navy">{reviewAction.referral.nomineeName || "—"}</dd></div>
                  <div><dt className="text-xs text-charcoal/55">Relationship</dt><dd className="font-medium text-navy">{reviewAction.referral.relationship || "—"}</dd></div>
                </dl>
                {autoConversion ? (
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div className="mb-4">
                      <label htmlFor="referral-rank" className="mb-1 block text-sm font-medium text-charcoal">Rank</label>
                      <select
                        id="referral-rank"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy shadow-sm outline-none focus:border-gold focus:ring-2 focus:ring-gold/20"
                        value={rankId}
                        onChange={(event) => setRankId(event.target.value)}
                        disabled={Boolean(rankError)}
                      >
                        <option value="">Select rank</option>
                        {availableRanks.map((rank) => (
                          <option key={rank.id} value={rank.id}>
                            {rank.name} ({rank.commissionPercentage}%)
                          </option>
                        ))}
                      </select>
                      {rankError && <p role="alert" className="mt-1 text-xs text-red-600">{rankError}</p>}
                    </div>
                    <FormField
                      label="Booking amount"
                      type="number"
                      min="0"
                      step="0.01"
                      value={bookingAmount}
                      onChange={(event) => setBookingAmount(event.target.value)}
                      required
                    />
                  </div>
                ) : (
                  <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
                    This is a legacy referral without full registration details. Approval will keep
                    it in the manual completion flow; no account or credentials are created yet.
                  </p>
                )}
              </>
            ) : (
              <p className="mb-4 text-sm text-charcoal/75">
                Reject {reviewAction.referral.name}’s referral? The associate who submitted it will see the rejected status.
              </p>
            )}
            <div className="mt-4">
              <label htmlFor="referral-review-note" className="mb-1 block text-sm font-medium text-charcoal">
                Admin note <span className="font-normal text-charcoal/55">(optional)</span>
              </label>
              <textarea
                id="referral-review-note"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none focus:border-gold focus:ring-2 focus:ring-gold/20"
                rows={2}
                maxLength={500}
                value={reviewNote}
                onChange={(event) => setReviewNote(event.target.value)}
              />
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <Button variant="ghost" onClick={closeReview} disabled={Boolean(reviewingId)}>Cancel</Button>
              <Button
                variant={reviewAction.status === "APPROVED" ? "primary" : "danger"}
                onClick={() => void confirmReview()}
                disabled={approvalDisabled || Boolean(rankError && autoConversion)}
              >
                {reviewingId
                  ? "Processing..."
                  : reviewAction.status === "APPROVED"
                    ? autoConversion ? "Approve and create associate" : "Approve for completion"
                    : "Reject referral"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {credentialsResult && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="referral-credentials-title"
            className="glass-surface w-full max-w-lg rounded-2xl border border-white/70 p-6 shadow-xl"
          >
            <h2 id="referral-credentials-title" className="text-lg font-bold text-navy">Associate account created</h2>
            <p className="mt-1 text-sm text-charcoal/65">
              Account {credentialsResult.memberCode} was created. Share these credentials securely with the new associate.
            </p>
            <dl className="mt-4 space-y-3 rounded-xl bg-slate-50 p-4">
              <div><dt className="text-xs text-charcoal/55">User ID</dt><dd className="font-semibold text-navy">{credentialsResult.userId}</dd></div>
              <div><dt className="text-xs text-charcoal/55">Temporary password</dt><dd className="font-semibold text-navy">{credentialsResult.tempPassword}</dd></div>
            </dl>
            <p className="mt-3 text-sm text-charcoal/70">
              Email: {credentialsResult.delivery.email} · WhatsApp: {credentialsResult.delivery.whatsapp}
            </p>
            <p className="mt-2 text-xs text-charcoal/55">The associate must change the password after signing in.</p>
            <div className="mt-5 flex justify-end">
              <Button onClick={() => setCredentialsResult(null)}>Done</Button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
