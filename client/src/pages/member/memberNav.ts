import type { DashboardNavItem } from "../../components/DashboardLayout";

export const memberNavItems: DashboardNavItem[] = [
  { to: "/member", label: "Dashboard", icon: "dashboard" },
  { to: "/member/network", label: "My Network", icon: "network" },
  { to: "/member/referrals", label: "Refer an Associate", icon: "add-associate" },
  { to: "/member/ledger", label: "My Ledger", icon: "ledger" },
  { to: "/member/sales-history", label: "Sales History", icon: "sales-history" },
  { to: "/member/commission-history", label: "Commission History", icon: "commission-history" },
  { to: "/member/audit-log", label: "My Audit Log", icon: "audit" },
  { to: "/member/profile", label: "My Profile", icon: "profile" },
];
