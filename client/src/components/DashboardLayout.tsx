import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth-context";
import { api } from "../lib/api";
import AssociateAvatar from "./AssociateAvatar";
import Button from "./ui/Button";

export type DashboardNavIcon =
  | "dashboard"
  | "network"
  | "ledger"
  | "sales-history"
  | "commission-history"
  | "profile"
  | "associates"
  | "add-associate"
  | "sales"
  | "add-sale"
  | "reports"
  | "settings"
  | "archive"
  | "audit"
  | "properties";

export interface DashboardNavItem {
  to: string;
  label: string;
  icon: DashboardNavIcon;
}

const navIconPaths: Record<DashboardNavIcon, ReactNode> = {
  dashboard: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </>
  ),
  network: (
    <>
      <circle cx="12" cy="5" r="2.5" />
      <circle cx="5" cy="18" r="2.5" />
      <circle cx="19" cy="18" r="2.5" />
      <path d="m10.8 7.2-4.5 8.6m6.9-8.6 4.5 8.6M7.5 18h9" />
    </>
  ),
  ledger: (
    <>
      <path d="M6 3.5h9l4 4v13H6a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z" />
      <path d="M14.5 3.5v4h4M8 12h8M8 16h8" />
    </>
  ),
  "sales-history": (
    <>
      <path d="M4 19.5h16M5.5 16l4-4 3 2 6-7" />
      <path d="M14.5 7H19v4.5" />
    </>
  ),
  "commission-history": (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 6.5v11m3-8H11a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4H9" />
    </>
  ),
  profile: (
    <>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </>
  ),
  associates: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 5.8m1 2.2a5 5 0 0 1 3.5 4.8" />
    </>
  ),
  "add-associate": (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0m4-12v6m-3-3h6" />
    </>
  ),
  sales: (
    <>
      <path d="M5 4.5h14v16l-3.5-2-3.5 2-3.5-2L5 20.5v-16Z" />
      <path d="M8.5 9h7M8.5 13h7" />
    </>
  ),
  "add-sale": (
    <>
      <path d="M4.5 4.5h11v15l-2.8-1.6L10 19.5l-2.8-1.6L4.5 19.5v-15Z" />
      <path d="M8 9h4m-4 3h4m7-1v6m-3-3h6" />
    </>
  ),
  reports: (
    <>
      <path d="M4 20V11h4v9m4 0V4h4v16m4 0v-6h-4" />
      <path d="M3 20.5h18" />
    </>
  ),
  settings: (
    <>
      <path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" />
      <path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.8 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.8-1l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.8-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.8 1l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z" />
    </>
  ),
  archive: (
    <>
      <path d="M3.5 7h17v13h-17zM2.5 4h19v3h-19z" />
      <path d="M9 11h6m-5 3h4" />
    </>
  ),
  audit: (
    <>
      <path d="M6 4.5h12a2 2 0 0 1 2 2v14H4v-14a2 2 0 0 1 2-2Z" />
      <path d="M9 4.5V3h6v1.5M8 10h8m-8 4h8m-8 4h5" />
    </>
  ),
  properties: (
    <>
      <path d="M3 10.5 12 3l9 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19.5v-9Z" />
      <path d="M9 21v-8h6v8" />
    </>
  ),
};

function NavIcon({ name }: { name: DashboardNavIcon }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5 shrink-0"
    >
      {navIconPaths[name]}
    </svg>
  );
}

export default function DashboardLayout({
  children,
  title,
  navItems,
}: {
  children: ReactNode;
  title: string;
  navItems: DashboardNavItem[];
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [pendingReferralCount, setPendingReferralCount] = useState<number | null>(null);
  const [pendingCountUnavailable, setPendingCountUnavailable] = useState(false);
  const isAdminLayout =
    user?.role === "admin" && navItems.some((item) => item.to === "/admin/referrals");

  useEffect(() => {
    if (!isAdminLayout) return;

    let active = true;
    const loadPendingReferralCount = async () => {
      try {
        const { data } = await api.get<{ count: number }>("/members/referrals/pending-count");
        if (active) {
          setPendingReferralCount(data.count);
          setPendingCountUnavailable(false);
        }
      } catch {
        if (active) {
          setPendingReferralCount(null);
          setPendingCountUnavailable(true);
        }
      }
    };

    void loadPendingReferralCount();
    const intervalId = window.setInterval(() => void loadPendingReferralCount(), 60_000);
    window.addEventListener("focus", loadPendingReferralCount);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", loadPendingReferralCount);
    };
  }, [isAdminLayout]);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const navLinks = (
    <nav className="flex-1 space-y-1 px-3 py-4">
      {navItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to.endsWith("admin") || item.to.endsWith("member")}
          onClick={() => setMobileNavOpen(false)}
          className={({ isActive }) =>
            `dashboard-nav-link flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
              isActive ? "is-active text-white" : "text-white/80 hover:bg-white/10"
            }`
          }
        >
          <NavIcon name={item.icon} />
          <span>{item.label}</span>
          {isAdminLayout && item.to === "/admin/referrals" && pendingReferralCount !== null && pendingReferralCount > 0 && (
            <span
              aria-label={`${pendingReferralCount} pending referral${pendingReferralCount === 1 ? "" : "s"}`}
              className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-gold px-1.5 py-0.5 text-[11px] font-bold leading-none text-navy"
            >
              {pendingReferralCount > 99 ? "99+" : pendingReferralCount}
            </span>
          )}
          {isAdminLayout && item.to === "/admin/referrals" && pendingCountUnavailable && (
            <span
              aria-label="Pending referral count unavailable"
              title="Pending referral count unavailable"
              className="ml-auto inline-flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs font-bold leading-none text-white"
            >
              !
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen flex-col bg-lightbg md:flex-row">
      <aside className="hidden w-64 flex-col border-r border-white/10 bg-navy/90 text-white shadow-xl backdrop-blur-2xl md:flex">
        <div className="flex flex-col items-start gap-2 border-b border-white/10 px-6 py-5">
          <img
            src="/sky-vision-logo.png"
            alt="Sky Vision Infra"
            className="h-12 w-12 rounded-md object-cover"
          />
          <span className="text-sm font-bold">{title}</span>
        </div>
        {navLinks}
        <div className="border-t border-white/10 p-4 text-xs text-white/60">
          Signed in as {user?.userId}
        </div>
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-[100] flex md:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative flex h-full w-64 max-w-[85vw] flex-col overflow-y-auto border-r border-white/10 bg-navy/90 text-white shadow-2xl backdrop-blur-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 px-6 py-5">
              <div className="flex flex-col items-start gap-2">
                <img
                  src="/sky-vision-logo.png"
                  alt="Sky Vision Infra"
                  className="h-12 w-12 rounded-md object-cover"
                />
                <span className="text-sm font-bold">{title}</span>
              </div>
              <button
                type="button"
                aria-label="Close menu"
                className="text-white/70 hover:text-white"
                onClick={() => setMobileNavOpen(false)}
              >
                ✕
              </button>
            </div>
            {navLinks}
            <div className="border-t border-white/10 p-4 text-xs text-white/60">
              Signed in as {user?.userId}
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        <header className="glass-surface flex items-center justify-between gap-2 border-x-0 border-t-0 px-4 py-3 shadow-soft md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open menu"
              className="rounded-md border border-black/10 p-2 text-navy md:hidden"
              onClick={() => setMobileNavOpen(true)}
            >
              <span className="block h-0.5 w-5 bg-navy" />
              <span className="mt-1 block h-0.5 w-5 bg-navy" />
              <span className="mt-1 block h-0.5 w-5 bg-navy" />
            </button>
            <Link to="/" className="text-sm font-medium text-navy hover:text-gold">
              &larr; Back to site
            </Link>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            {user?.role === "member" && user.memberId && (
              <AssociateAvatar
                memberId={user.memberId}
                name={user.name ?? user.userId}
                hasPhoto={user.hasProfilePhoto}
                className="h-9 w-9 rounded-full border border-gold/30 bg-navy text-xs"
              />
            )}
            <span className="hidden text-sm font-medium text-charcoal sm:inline">
              {user?.name ?? user?.userId}
              {user?.memberCode && (
                <span className="ml-1 text-charcoal/50">({user.memberCode})</span>
              )}
            </span>
            <Button variant="outline" onClick={handleLogout}>
              Logout
            </Button>
          </div>
        </header>
        <main className="min-w-0 flex-1 overflow-x-hidden p-3 sm:p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
