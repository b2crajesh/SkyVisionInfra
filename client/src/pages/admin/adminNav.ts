import type { DashboardNavItem } from "../../components/DashboardLayout";

export const adminNavItems: DashboardNavItem[] = [
  { to: "/admin", label: "Dashboard", icon: "dashboard" },
  { to: "/admin/members", label: "Associates", icon: "associates" },
  { to: "/admin/members/new", label: "Add Associate", icon: "add-associate" },
  { to: "/admin/archived", label: "Archived Associates", icon: "archive" },
  { to: "/admin/referrals", label: "Referral Requests", icon: "associates" },
  { to: "/admin/sales", label: "Sales", icon: "sales" },
  { to: "/admin/sales/new", label: "Add Sale", icon: "add-sale" },
  { to: "/admin/properties", label: "Properties", icon: "properties" },
  { to: "/admin/reports", label: "Reports", icon: "reports" },
  { to: "/admin/audit-log", label: "Audit Log", icon: "audit" },
  { to: "/admin/settings", label: "Settings", icon: "settings" },
];
