import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import DataTable, { type Column } from "../../components/DataTable";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import ConfirmDialog from "../../components/ConfirmDialog";
import { adminNavItems } from "./adminNav";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import type { MemberReferral, MemberReferralStatus } from "../../lib/types";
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

export default function Referrals() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [referrals, setReferrals] = useState<MemberReferral[]>([]);
  const [status, setStatus] = useState<MemberReferralStatus | "">("PENDING");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reviewAction, setReviewAction] = useState<ReviewAction | null>(null);
  const [reviewingId, setReviewingId] = useState("");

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

  const confirmReview = async () => {
    if (!reviewAction || reviewingId) return;
    setReviewingId(reviewAction.referral.id);
    try {
      await api.patch(`/members/referrals/${reviewAction.referral.id}/review`, {
        status: reviewAction.status,
      });
      toast(
        reviewAction.status === "APPROVED" ? "Referral approved." : "Referral rejected.",
        "success"
      );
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
        <div className="min-w-40">
          <p className="font-semibold text-navy">{referral.name}</p>
          <p className="mt-1 text-xs text-charcoal/60">{referral.phone}</p>
          {referral.email && <p className="break-all text-xs text-charcoal/60">{referral.email}</p>}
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
      render: (referral) => (
        <Badge tone={referralStatusTone[referral.status]}>{referral.status}</Badge>
      ),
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
                onClick={() => setReviewAction({ referral, status: "APPROVED" })}
              >
                Approve
              </Button>
              <Button
                type="button"
                variant="danger"
                className="px-3 py-2"
                onClick={() => setReviewAction({ referral, status: "REJECTED" })}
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

  return (
    <DashboardLayout title="Admin Panel" navItems={adminNavItems}>
      <div className="mb-6">
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-gold">
          Associate network
        </p>
        <h1 className="text-2xl font-bold text-navy sm:text-3xl">Referral requests</h1>
        <p className="mt-1 text-sm text-charcoal/60">
          Review associate-submitted referrals before starting full registration.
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
        {loadError && referrals.length > 0 && (
          <p role="alert" className="mt-3 text-sm text-red-600">{loadError}</p>
        )}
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

      <ConfirmDialog
        open={Boolean(reviewAction)}
        title={reviewAction?.status === "APPROVED" ? "Approve referral?" : "Reject referral?"}
        confirmLabel={reviewAction?.status === "APPROVED" ? "Approve" : "Reject"}
        onClose={() => setReviewAction(null)}
        onConfirm={() => void confirmReview()}
      >
        {reviewAction?.status === "APPROVED" ? (
          <p>
            Approve {reviewAction.referral.name}’s referral? An account will not be created yet;
            an admin must complete registration separately.
          </p>
        ) : (
          <p>
            Reject {reviewAction?.referral.name}’s referral? The associate who submitted it will
            see the rejected status.
          </p>
        )}
      </ConfirmDialog>
    </DashboardLayout>
  );
}
