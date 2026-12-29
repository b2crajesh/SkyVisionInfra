export type Role = "admin" | "member";

export interface AuthUser {
  id: string;
  userId: string;
  role: Role;
  memberId?: string;
  name?: string | null;
  memberCode?: string | null;
  hasProfilePhoto?: boolean;
  mustChangePassword?: boolean;
}

export interface Rank {
  id: string;
  name: string;
  sortOrder: number;
  commissionPercentage: number;
}

export interface Member {
  id: string;
  memberCode: string;
  name: string;
  phone?: string;
  email?: string;
  hasProfilePhoto?: boolean;
  sponsor?: { id: string; name: string; memberCode: string } | null;
  rank?: { id: string; name: string } | null;
  bookingAmount: string;
  aadhaarNumber: string;
  panNumber: string;
  status: string;
  createdAt: string;
  address?: string;
  dateOfBirth?: string;
  nomineeName?: string;
  relationship?: string;
  sales?: Sale[];
}

export interface ArchivedMember {
  id: string;
  originalMemberId: string;
  memberCode: string;
  name: string;
  deletionReason: string;
  deletedByUserId: string;
  deletedByLogin: string;
  deletedAt: string;
  profilePhotoWasPresent: boolean;
  profilePhotoCleanupPending: boolean;
  snapshot?: Record<string, unknown>;
}

export interface MemberNetworkNode {
  id: string;
  memberCode: string;
  name: string;
  status: string;
  rank: string;
  profilePhotoUrl: string | null;
  sponsoredMembers: MemberNetworkNode[];
}

export interface Sale {
  id: string;
  memberId: string;
  memberCode?: string;
  memberName?: string;
  plotReference: string;
  area: string;
  rate: string;
  amount: string;
  saleDate: string;
}

export type PropertyStatus = "DRAFT" | "AVAILABLE" | "RESERVED" | "SOLD";

export interface PropertyListing {
  id: string;
  title: string;
  location: string;
  description: string;
  size: string;
  price: string | null;
  status: PropertyStatus;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardSummary {
  totalMembers: number;
  pendingReferralCount: number;
  recentMembers: Array<{
    id: string;
    name: string;
    memberCode: string;
    createdAt: string;
    rank: { name: string } | null;
  }>;
  totalSalesCount: number;
  totalSalesAmount: string;
  currentMonthActivity: {
    month: string;
    memberCount: number;
    salesCount: number;
    salesAmount: string;
  };
  monthlyRankings: {
    newAssociatesSponsored: DashboardLeaderboardEntry[];
    topSales: DashboardLeaderboardEntry[];
    topNetCommissions: DashboardLeaderboardEntry[];
  };
}

export interface DashboardLeaderboardEntry {
  id: string;
  name: string;
  memberCode: string;
  rankName: string | null;
  value: string;
  count: number;
}

export interface MemberPerformanceSummary {
  month: string;
  sales: {
    totalAmount: string;
    totalCount: number;
    monthAmount: string;
    monthCount: number;
  };
  commissions: {
    totalNetAmount: string;
    totalCount: number;
    monthNetAmount: string;
    monthCount: number;
  };
}

export interface SponsorOption {
  id: string;
  memberCode: string;
  name: string;
}

export type MemberReferralStatus = "PENDING" | "APPROVED" | "REJECTED" | "CONVERTED";

export interface MemberReferral {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  address?: string | null;
  dateOfBirth?: string | null;
  aadhaarNumber?: string | null;
  panNumber?: string | null;
  nomineeName?: string | null;
  relationship?: string | null;
  hasProfilePhoto?: boolean;
  canAutoConvert?: boolean;
  status: MemberReferralStatus;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  referrer: {
    id: string;
    name: string;
    memberCode: string;
    rank?: { commissionPercentage: number };
  };
  convertedMember: { id: string; memberCode: string; hasProfilePhoto?: boolean } | null;
}

export interface Commission {
  id: string;
  type: "JOINING" | "SALE";
  member?: { id: string; name: string; memberCode: string };
  sourceMember: { id: string; name: string; memberCode: string };
  baseAmount: string;
  percentage: string;
  amount: string;
  tdsPercentage: string;
  tdsAmount: string;
  netAmount: string;
  createdAt: string;
}
