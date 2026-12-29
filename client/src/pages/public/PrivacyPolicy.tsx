import PublicLayout from "../../components/PublicLayout";
import SectionHeading from "../../components/ui/SectionHeading";

export default function PrivacyPolicy() {
  return (
    <PublicLayout>
      <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading eyebrow="Legal" title="Privacy Policy" />
        <div className="space-y-4 text-sm text-charcoal/70">
          <p>
            Sky Vision Infra & Developers collects personal information such
            as name, address, date of birth, government identity numbers
            (Aadhaar and PAN), and contact details solely for the purpose of
            associate verification, plot booking, and account management.
          </p>
          <p>
            Sensitive identity numbers are displayed in full only in an
            associate's own authenticated profile and to authorised
            administrative personnel. They are masked in general views and
            other associates' records.
          </p>
          <p>
            We do not sell or share associate data with third parties for
            marketing purposes. Data may be shared with regulatory or
            government bodies where required by law.
          </p>
          <p>
            For security and accountability, we record authenticated account
            changes and sign-in events, including the event time, account and
            record identifiers, changed field names (not field values), source
            IP address, approximate city/region/country derived from that IP,
            and browser/device user-agent details. The IP is sent to an IP
            geolocation provider to estimate the location; results may be
            inaccurate. Administrators can review all audit records; associates
            can review activity for their own account. Audit records are
            automatically deleted after one year.
          </p>
          <p>
            Associates may choose to share their device location to view local
            weather on the dashboard. Coordinates are rounded before being sent
            to Open-Meteo for current conditions and Photon/OpenStreetMap for
            the location name. They are saved only in that browser.
          </p>
          <p>
            When an associate account is deleted, a restricted administrative
            archive retains a snapshot of the associate record and linked
            sales, commissions, ledger entries, and referral history, along
            with the deletion reason and audit details. Password hashes and
            reset tokens are not retained in the archive. Profile photos are
            removed from storage, and any pending photo cleanup is tracked for
            administrator follow-up.
          </p>
          <p>
            Associates may request a copy of their stored data or request
            corrections by contacting our support team.
          </p>
        </div>
      </section>
    </PublicLayout>
  );
}
