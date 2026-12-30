import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import axios from "axios";
import DashboardLayout from "../../components/DashboardLayout";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import AnimatedIcon from "../../components/AnimatedIcon";
import Badge from "../../components/ui/Badge";
import FormField from "../../components/FormField";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import { memberNavItems } from "./memberNav";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import type { MemberReferral } from "../../lib/types";
import { useToast } from "../../components/ToastProvider";
import {
  validateReferralForm,
  type ReferralFormErrors,
  type ReferralFormValues,
} from "../../lib/validation";

const PAGE_SIZE = 20;
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
const ACCEPTED_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const referralStatusTone = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
  CONVERTED: "gold",
} as const;

const initialValues: ReferralFormValues = {
  name: "",
  phone: "",
  email: "",
  address: "",
  dateOfBirth: "",
  aadhaarNumber: "",
  panNumber: "",
  nomineeName: "",
  relationship: "",
};

const relationshipOptions = [
  "SPOUSE",
  "SON",
  "DAUGHTER",
  "FATHER",
  "MOTHER",
  "BROTHER",
  "SISTER",
  "OTHER",
] as const;

export default function Referrals() {
  const { toast } = useToast();
  const [referrals, setReferrals] = useState<MemberReferral[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [values, setValues] = useState<ReferralFormValues>(initialValues);
  const [errors, setErrors] = useState<ReferralFormErrors>({});
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoError, setPhotoError] = useState("");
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

  useEffect(() => {
    if (!photo) {
      setPhotoPreview("");
      return;
    }
    const previewUrl = URL.createObjectURL(photo);
    setPhotoPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [photo]);

  const update = (field: keyof ReferralFormValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedPhoto = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!selectedPhoto) return;
    if (!ACCEPTED_PHOTO_TYPES.has(selectedPhoto.type)) {
      setPhotoError("Choose a JPEG, PNG, or WebP image.");
      return;
    }
    if (selectedPhoto.size > MAX_PHOTO_SIZE) {
      setPhotoError("Photo must be 5 MB or smaller.");
      return;
    }
    setPhotoError("");
    setPhoto(selectedPhoto);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const validationErrors = validateReferralForm(values);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;
    if (photoError) return;
    if (!consentConfirmed) {
      toast("Confirm the applicant's permission to share their registration information.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post<{ referral: MemberReferral }>("/members/me/referrals", {
        ...values,
        name: values.name.trim(),
        phone: values.phone.trim(),
        email: values.email.trim(),
        panNumber: values.panNumber.trim().toUpperCase(),
        consentConfirmed,
      });

      let photoUploadError: string | undefined;
      if (photo) {
        try {
          await api.post(`/members/me/referrals/${data.referral.id}/photo`, photo, {
            headers: { "Content-Type": photo.type },
          });
        } catch (error) {
          photoUploadError = axios.isAxiosError<{ message?: string }>(error)
            ? error.response?.data?.message
            : undefined;
        }
      }

      if (page === 1) {
        setReferrals((current) => [data.referral, ...current].slice(0, PAGE_SIZE));
      }
      setPage(1);
      setTotal((current) => current + 1);
      setValues(initialValues);
      setErrors({});
      setPhoto(null);
      setPhotoError("");
      setConsentConfirmed(false);
      toast(
        photoUploadError
          ? `Referral submitted, but the photo upload failed: ${photoUploadError}`
          : "Referral submitted for admin review.",
        photoUploadError ? "error" : "success"
      );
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
          Submit the registration details for admin review. On approval, the associate account is
          created and login credentials are sent to the applicant’s email and phone.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <Card>
          <h2 className="text-base font-semibold text-navy">New referral</h2>
          <p className="mt-1 text-sm text-charcoal/60">
            Your account will be set as the sponsor automatically. Admin selects rank and booking
            amount during approval.
          </p>
          <form className="mt-5 space-y-1" noValidate onSubmit={handleSubmit}>
            <div className="grid gap-x-4 sm:grid-cols-2">
              <FormField
                label="Full name"
                value={values.name}
                error={errors.name}
                onChange={(event) => update("name", event.target.value)}
                required
                maxLength={120}
                autoComplete="name"
              />
              <FormField
                label="Date of birth"
                type="date"
                value={values.dateOfBirth}
                error={errors.dateOfBirth}
                onChange={(event) => update("dateOfBirth", event.target.value)}
                required
              />
              <FormField
                label="Phone number"
                type="tel"
                value={values.phone}
                error={errors.phone}
                onChange={(event) => update("phone", event.target.value.replace(/\D/g, "").slice(0, 10))}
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
                value={values.email}
                error={errors.email}
                onChange={(event) => update("email", event.target.value)}
                required
                maxLength={254}
                autoComplete="email"
              />
              <div className="sm:col-span-2">
                <FormField
                  label="Address"
                  value={values.address}
                  error={errors.address}
                  onChange={(event) => update("address", event.target.value)}
                  required
                  maxLength={1000}
                  autoComplete="street-address"
                />
              </div>
              <FormField
                label="Aadhaar number"
                value={values.aadhaarNumber}
                error={errors.aadhaarNumber}
                onChange={(event) =>
                  update("aadhaarNumber", event.target.value.replace(/\D/g, "").slice(0, 12))
                }
                required
                inputMode="numeric"
                maxLength={12}
                hint="12 digits, no spaces"
              />
              <FormField
                label="PAN number"
                value={values.panNumber}
                error={errors.panNumber}
                onChange={(event) => update("panNumber", event.target.value.toUpperCase())}
                required
                maxLength={10}
                hint="Format: ABCDE1234F"
              />
              <FormField
                label="Nominee name"
                value={values.nomineeName}
                error={errors.nomineeName}
                onChange={(event) => update("nomineeName", event.target.value)}
                required
                maxLength={120}
              />
              <div className="mb-4">
                <label htmlFor="referral-relationship" className="mb-1 block text-sm font-medium text-charcoal">
                  Relationship with nominee
                </label>
                <select
                  id="referral-relationship"
                  className={`w-full rounded-xl border bg-white px-3 py-2.5 text-sm text-navy shadow-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20 ${
                    errors.relationship ? "border-red-500" : "border-slate-200"
                  }`}
                  value={values.relationship}
                  onChange={(event) => update("relationship", event.target.value)}
                  required
                >
                  <option value="">Select relationship</option>
                  {relationshipOptions.map((relationship) => (
                    <option key={relationship} value={relationship}>
                      {relationship.charAt(0) + relationship.slice(1).toLowerCase()}
                    </option>
                  ))}
                </select>
                {errors.relationship && (
                  <p className="mt-1 text-xs text-red-600">{errors.relationship}</p>
                )}
              </div>
              <div className="mb-4 sm:col-span-2">
                <label htmlFor="referral-photo" className="mb-1.5 block text-sm font-medium text-charcoal">
                  Profile photo <span className="font-normal text-charcoal/55">(optional)</span>
                </label>
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-navy text-lg font-semibold text-white">
                    {photoPreview ? (
                      <img src={photoPreview} alt="Selected applicant profile" className="h-full w-full object-cover" />
                    ) : (
                      values.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "A"
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="referral-photo"
                      className="inline-flex cursor-pointer items-center rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-navy transition hover:border-gold hover:bg-gold/5"
                    >
                      {photo ? "Choose a different photo" : "Choose photo"}
                    </label>
                    <input
                      id="referral-photo"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      disabled={submitting}
                      onChange={handlePhotoChange}
                    />
                    <p className="mt-1 text-xs text-charcoal/55">JPEG, PNG, or WebP; maximum 5 MB.</p>
                  </div>
                  {photo && (
                    <button
                      type="button"
                      className="text-sm font-medium text-red-600 hover:text-red-700"
                      disabled={submitting}
                      onClick={() => {
                        setPhoto(null);
                        setPhotoError("");
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>
                {photoError && <p role="alert" className="mt-1 text-xs text-red-600">{photoError}</p>}
              </div>
            </div>
            <label className="my-4 flex items-start gap-2 text-sm text-charcoal/75">
              <input
                type="checkbox"
                className="mt-1 accent-gold"
                checked={consentConfirmed}
                onChange={(event) => setConsentConfirmed(event.target.checked)}
              />
              <span>
                I confirm the applicant has agreed to share their contact, address, date of birth,
                Aadhaar, PAN, nominee details, and optional photo with Sky Vision Infra for
                registration and review.
              </span>
            </label>
            <Button type="submit" disabled={submitting || !consentConfirmed || Boolean(photoError)}>
              <span className="inline-flex items-center gap-2">
                <AnimatedIcon name="send" active={submitting} className="h-4 w-4" />
                {submitting ? "Submitting..." : "Submit for review"}
              </span>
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
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{loadError}</p>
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
                      {referral.email && <p className="break-all text-sm text-charcoal/65">{referral.email}</p>}
                    </div>
                    <Badge tone={referralStatusTone[referral.status]}>{referral.status}</Badge>
                  </div>
                  <p className="mt-3 text-xs text-charcoal/50">
                    Submitted {formatDate(referral.createdAt)}
                    {referral.convertedMember && <span> · Associate code {referral.convertedMember.memberCode}</span>}
                  </p>
                  {referral.reviewNote && (
                    <p className="mt-2 text-sm text-charcoal/70">Admin note: {referral.reviewNote}</p>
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
