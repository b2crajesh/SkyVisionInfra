import DashboardLayout from "../../components/DashboardLayout";
import MemberLedgerPanel from "../../components/MemberLedgerPanel";
import { memberNavItems } from "./memberNav";
import { useAuth } from "../../lib/auth-context";

export default function Ledger() {
  const { user } = useAuth();

  return (
    <DashboardLayout title="Associate Portal" navItems={memberNavItems}>
      <div className="mb-6">
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-gold">
          Account activity
        </p>
        <h1 className="text-2xl font-bold text-navy sm:text-3xl">My Ledger</h1>
        <p className="mt-1 text-sm text-charcoal/60">
          Review your credits, debits, and account balance.
        </p>
      </div>
      <MemberLedgerPanel
        endpoint="/members/me/ledger"
        associateName={user?.name}
        associateId={user?.memberCode}
      />
    </DashboardLayout>
  );
}
