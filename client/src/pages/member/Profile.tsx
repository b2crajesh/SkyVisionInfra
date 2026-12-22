import { useEffect, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import Card from "../../components/ui/Card";
import ChangePasswordCard from "../../components/ChangePasswordCard";
import MemberProfilePhoto from "../../components/MemberProfilePhoto";
import DownloadIdCardButton from "../../components/DownloadIdCardButton";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import { memberNavItems } from "./memberNav";
import { api } from "../../lib/api";
import type { Member } from "../../lib/types";
import { formatDate } from "../../lib/format";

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
      className={`grid min-w-0 grid-cols-1 gap-1 border-b border-slate-200/70 py-3.5 last:border-0 sm:grid-cols-[minmax(7rem,0.75fr)_minmax(0,1.25fr)] sm:gap-4 ${className}`}
    >
      <dt className="text-xs font-medium text-charcoal/55">{label}</dt>
      <dd className="break-words text-sm font-semibold leading-5 text-navy">
        {value || "Not provided"}
      </dd>
    </div>
  );
}

function formatINR(amount: number | string): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "M"
  );
}

export default function Profile() {
  const [member, setMember] = useState<Member | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get<{ member: Member }>("/members/me")
      .then(({ data }) => setMember(data.member))
      .catch(() => setError("Unable to load your profile."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout title="Associate Portal" navItems={memberNavItems}>
      <div className="dashboard-content-enter space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-gold">
              Associate account
            </p>
            <h1 className="text-2xl font-bold text-navy sm:text-3xl">My Profile</h1>
            <p className="mt-1 text-sm text-charcoal/60">
              Review your membership information and account details.
            </p>
          </div>
          {member && (
            <DownloadIdCardButton
              endpoint="/members/me/id-card"
              filename={`associate-${member.memberCode}-id-card.pdf`}
            />
          )}
        </div>

        {loading && <LoadingSpinner label="Loading your profile..." className="my-4" />}
        {error && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        {member && (
          <div className="grid items-stretch gap-5 xl:grid-cols-[minmax(340px,0.95fr)_minmax(0,2fr)]">
              <Card className="order-1 xl:col-start-1 xl:row-start-1">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold">
                  Associate profile
                </p>
                <h2 className="mt-2 break-words text-xl font-bold leading-tight text-navy">
                  {member.name}
                </h2>
                <p className="mt-3 text-xs text-charcoal/55">Associate ID</p>
                <p className="break-all text-sm font-semibold text-navy">{member.memberCode}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <span
                    className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
                      member.status.toUpperCase() === "ACTIVE"
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 rounded-full ${
                        member.status.toUpperCase() === "ACTIVE"
                          ? "bg-emerald-500"
                          : "bg-amber-500"
                      }`}
                    />
                    {member.status}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-gold/10 px-3 py-1.5 text-xs font-semibold text-navy">
                    {member.rank?.name ?? "Unranked"}
                  </span>
                </div>
              </Card>

              <Card className="order-3 xl:order-2 xl:col-start-2 xl:row-start-1">
                <section aria-labelledby="membership-overview-title">
                  <div className="mb-4">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-gold">
                      At a glance
                    </p>
                    <h2
                      id="membership-overview-title"
                      className="mt-1 text-lg font-bold text-navy"
                    >
                      Membership overview
                    </h2>
                  </div>
                  <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-gold/15 bg-gold/5 p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
                      <dt className="text-xs font-medium text-charcoal/55">Booking amount</dt>
                      <dd className="mt-2 break-words text-lg font-bold text-navy">
                        {formatINR(member.bookingAmount)}
                      </dd>
                    </div>
                    <div className="rounded-xl border border-slate-200/70 bg-slate-50/60 p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
                      <dt className="text-xs font-medium text-charcoal/55">Sponsor</dt>
                      <dd className="mt-2 break-words text-sm font-bold text-navy">
                        {member.sponsor?.name ?? "No sponsor recorded"}
                      </dd>
                      {member.sponsor && (
                        <dd className="mt-1 text-xs text-charcoal/55">
                          {member.sponsor.memberCode}
                        </dd>
                      )}
                    </div>
                    <div className="rounded-xl border border-slate-200/70 bg-slate-50/60 p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
                      <dt className="text-xs font-medium text-charcoal/55">Associate since</dt>
                      <dd className="mt-2 text-sm font-bold text-navy">
                        {formatDate(member.createdAt)}
                      </dd>
                    </div>
                  </dl>
                </section>
              </Card>

              <Card className="order-2 !overflow-hidden !p-0 sm:!p-0 xl:col-start-1 xl:row-start-2 xl:h-full">
                <div className="relative h-full min-h-[300px] overflow-hidden bg-navy xl:min-h-0">
                  <p className="pointer-events-none absolute left-4 top-4 z-10 rounded-full border border-white/20 bg-navy/60 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/85 backdrop-blur">
                    Profile photo
                  </p>
                  <MemberProfilePhoto
                    endpoint="/members/me"
                    hasPhoto={member.hasProfilePhoto}
                    initials={getInitials(member.name)}
                    stretchToPanel
                    onUploaded={() =>
                      setMember((current) =>
                        current ? { ...current, hasProfilePhoto: true } : current
                      )
                    }
                  />
                </div>
              </Card>

              <Card className="order-4 xl:col-start-2 xl:row-start-2">
                <section aria-labelledby="personal-details-title">
                  <div className="mb-3">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-gold">
                      Personal information
                    </p>
                    <h2 id="personal-details-title" className="mt-1 text-lg font-bold text-navy">
                      Contact &amp; identity
                    </h2>
                  </div>
                  <dl className="grid gap-x-8 sm:grid-cols-2">
                    <ProfileField label="Email" value={member.email ?? ""} />
                    <ProfileField label="Phone" value={member.phone ?? ""} />
                    <ProfileField label="Date of birth" value={formatDate(member.dateOfBirth)} />
                    <ProfileField label="Aadhaar" value={member.aadhaarNumber} />
                    <ProfileField label="PAN" value={member.panNumber} />
                  </dl>
                </section>

                <section
                  aria-labelledby="nominee-details-title"
                  className="mt-6 border-t border-slate-200/70 pt-6"
                >
                  <div className="mb-3">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-gold">
                      Additional information
                    </p>
                    <h2 id="nominee-details-title" className="mt-1 text-lg font-bold text-navy">
                      Nominee &amp; address
                    </h2>
                  </div>
                  <dl className="grid gap-x-8 sm:grid-cols-2">
                    <ProfileField label="Nominee" value={member.nomineeName ?? ""} />
                    <ProfileField label="Relationship" value={member.relationship ?? ""} />
                    <ProfileField
                      label="Address"
                      value={member.address ?? ""}
                      className="sm:col-span-2"
                    />
                  </dl>
                </section>
              </Card>
          </div>
        )}

        <div className="dashboard-content-enter-item">
          <ChangePasswordCard layout="inline" />
        </div>
      </div>
    </DashboardLayout>
  );
}
