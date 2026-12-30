import { Routes, Route } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import AuditLogPage from "./pages/AuditLog";

import Home from "./pages/public/Home";
import WhatsNew from "./pages/public/WhatsNew";
import About from "./pages/public/About";
import Services from "./pages/public/Services";
import Properties from "./pages/public/Properties";
import Projects from "./pages/public/Projects";
import HowItWorks from "./pages/public/HowItWorks";
import Membership from "./pages/public/Membership";
import Sponsor from "./pages/public/Sponsor";
import Commission from "./pages/public/Commission";
import FAQ from "./pages/public/FAQ";
import Contact from "./pages/public/Contact";
import Login from "./pages/public/Login";
import ResetAdminPassword from "./pages/public/ResetAdminPassword";
import ForgotAdminPassword from "./pages/public/ForgotAdminPassword";
import PrivacyPolicy from "./pages/public/PrivacyPolicy";
import Terms from "./pages/public/Terms";
import Disclaimer from "./pages/public/Disclaimer";

import AdminDashboard from "./pages/admin/Dashboard";
import AdminMembers from "./pages/admin/Members";
import AdminAddMember from "./pages/admin/AddMember";
import AdminArchivedMembers from "./pages/admin/ArchivedMembers";
import AdminReferrals from "./pages/admin/Referrals";
import AdminMemberDetail from "./pages/admin/MemberDetail";
import AdminEditMember from "./pages/admin/EditMember";
import AdminSales from "./pages/admin/Sales";
import AdminAddSale from "./pages/admin/AddSale";
import AdminReports from "./pages/admin/Reports";
import AdminSettings from "./pages/admin/Settings";
import AdminProperties from "./pages/admin/Properties";
import { adminNavItems } from "./pages/admin/adminNav";

import MemberDashboard from "./pages/member/Dashboard";
import MemberNetwork from "./pages/member/MyNetwork";
import MemberReferrals from "./pages/member/Referrals";
import MemberLedger from "./pages/member/Ledger";
import MemberSalesHistory from "./pages/member/SalesHistory";
import MemberCommissionHistory from "./pages/member/CommissionHistory";
import MemberProfile from "./pages/member/Profile";
import { memberNavItems } from "./pages/member/memberNav";
import Seo from "./components/Seo";

export default function AppRouter() {
  return (
    <>
      <Seo />
      <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/about" element={<About />} />
      <Route path="/services" element={<Services />} />
      <Route path="/properties" element={<Properties />} />
      <Route path="/whats-new" element={<WhatsNew />} />
      <Route path="/projects" element={<Projects />} />
      <Route path="/how-it-works" element={<HowItWorks />} />
      <Route path="/membership" element={<Membership />} />
      <Route path="/sponsor" element={<Sponsor />} />
      <Route path="/commission" element={<Commission />} />
      <Route path="/faq" element={<FAQ />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-admin-password" element={<ForgotAdminPassword />} />
      <Route path="/reset-admin-password" element={<ResetAdminPassword />} />
      <Route path="/privacy-policy" element={<PrivacyPolicy />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/disclaimer" element={<Disclaimer />} />

      <Route
        path="/admin"
        element={
          <ProtectedRoute role="admin">
            <AdminDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/members"
        element={
          <ProtectedRoute role="admin">
            <AdminMembers />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/members/new"
        element={
          <ProtectedRoute role="admin">
            <AdminAddMember />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/archived"
        element={
          <ProtectedRoute role="admin">
            <AdminArchivedMembers />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/archived/:id"
        element={
          <ProtectedRoute role="admin">
            <AdminArchivedMembers />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/referrals"
        element={
          <ProtectedRoute role="admin">
            <AdminReferrals />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/members/:id"
        element={
          <ProtectedRoute role="admin">
            <AdminMemberDetail />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/members/:id/edit"
        element={
          <ProtectedRoute role="admin">
            <AdminEditMember />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/sales"
        element={
          <ProtectedRoute role="admin">
            <AdminSales />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/sales/new"
        element={
          <ProtectedRoute role="admin">
            <AdminAddSale />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/reports"
        element={
          <ProtectedRoute role="admin">
            <AdminReports />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/audit-log"
        element={
          <ProtectedRoute role="admin">
            <AuditLogPage navItems={adminNavItems} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/settings"
        element={
          <ProtectedRoute role="admin">
            <AdminSettings />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/properties"
        element={
          <ProtectedRoute role="admin">
            <AdminProperties />
          </ProtectedRoute>
        }
      />

      <Route
        path="/member"
        element={
          <ProtectedRoute role="member">
            <MemberDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/member/profile"
        element={
          <ProtectedRoute role="member">
            <MemberProfile />
          </ProtectedRoute>
        }
      />
      <Route
        path="/member/network"
        element={
          <ProtectedRoute role="member">
            <MemberNetwork />
          </ProtectedRoute>
        }
      />
      <Route
        path="/member/referrals"
        element={
          <ProtectedRoute role="member">
            <MemberReferrals />
          </ProtectedRoute>
        }
      />
      <Route
        path="/member/ledger"
        element={
          <ProtectedRoute role="member">
            <MemberLedger />
          </ProtectedRoute>
        }
      />
      <Route
        path="/member/sales-history"
        element={
          <ProtectedRoute role="member">
            <MemberSalesHistory />
          </ProtectedRoute>
        }
      />
      <Route
        path="/member/commission-history"
        element={
          <ProtectedRoute role="member">
            <MemberCommissionHistory />
          </ProtectedRoute>
        }
      />
      <Route
        path="/member/audit-log"
        element={
          <ProtectedRoute role="member">
            <AuditLogPage navItems={memberNavItems} />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Home />} />
      </Routes>
    </>
  );
}
