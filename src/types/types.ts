export interface CreateLoanData {
  // companyId: string;
  // name: string;
  // shortName: string;
  // description: string;
  // interestRate: number;
  // minAmount: number;
  // maxAmount: number;
  // minTenor: number;
  // maxTenor: number;
  // moratorium: number;
  name: string;
  code: string;
  shortName: string;
  description: string;
  minAmount: number;
  maxAmount: number;
  minTenor: number;
  maxTenor: number;
  interestRate: number;
  penaltyOnDefaultPrincipal: number;
  moratorium: number;
  notifyApprovalsViaEmail: boolean;
  turnoverEligibilityPercent: number;
  interestComputationBasis: number;
  interestCostComputation: number;
  paymentScheduleBreakdown: number;
  paymentScheduleType: number;
}

export type DashboardMetric = {
  label: string;
  value: number;
  date: string;
};

export interface CompanyDashboardResponse {
  success: boolean;
  message: string;
  data: DashboardDataAnalytics;
}

export interface DashboardDataAnalytics {
  users: {
    today: number;
    thisWeek: number;
    thisMonth: number;
    thisYear: number;
    allTime: number;
  };
  loans: {
    today: number;
    thisWeek: number;
    thisMonth: number;
    thisYear: number;
    allTime: number;
  };
  analytics: {
    malePercentage: number;
    femalePercentage: number;
    totalUsers: number;
  };
  disbursements: {
    last7Days: DashboardMetric[];
    currentMonthDaily: DashboardMetric[];
    currentMonthWeekly: DashboardMetric[];
    currentYearMonthly: DashboardMetric[];
  };
  loanRequests: {
    last7Days: DashboardMetric[];
    currentMonthDaily: DashboardMetric[];
    currentMonthWeekly: DashboardMetric[];
    currentYearMonthly: DashboardMetric[];
  };
  financialMetrics: {
    totalDisbursed: number;
    totalRequested: number;
    averageRequestAmount: number;
    averageDisbursementAmount: number;
    outstandingBalance: number;
    totalRepaid: number;
    repaymentRate: number;
    defaultedLoans: number;
    defaultRate: number;
  };
  systemMetrics: {
    activeUsers: number;
    inactiveUsers: number;
    userActivityRate: number;
    pendingApprovals: number;
    approvedLoans: number;
    rejectedLoans: number;
    approvalRate: number;
    openSupportTickets: number;
    ticketResolutionRate: number;
  };
}

export interface RoleOption {
  id: string;
  name: string;
  permissions?: string[];
  description?: string;
  // System roles are platform-defined and immutable; custom roles belong to one company
  isSystem?: boolean;
  companyId?: string;
  userCount?: number;
  createdAt?: string;
}

// GET admin/permissions — the fixed catalog for the role builder
export interface PermissionCatalogGroup {
  group: string;
  permissions: { name: string; label: string; description?: string }[];
}

// PUT admin/roles/{roleId} (and its ?dryRun=true preview) — the impact of a role edit
export interface RoleUpdateImpact {
  roleId: string;
  name: string;
  affectedUserCount: number;
  permissionsAdded: string[];
  permissionsRemoved: string[];
  applied: boolean;
}

// GET admin/users/{userId}/access and GET admin/me/access
export interface UserAccess {
  userId: string;
  email: string;
  roles: { roleId: string; name: string; isSystem: boolean; permissions: string[] }[];
  effectivePermissions: string[];
}

export interface AdminUserQueryParams {
  Search?: string;
  Role?: string;
  CreatedFrom?: string;
  CreatedTo?: string;
  Page?: number;
  PageSize?: number;
}

export interface AdminUserResponse {
  success: boolean;
  message: string;
  data: {
    users: AdminUser[];
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
}

export interface AdminUser {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phoneNumber: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  gender: string | null;
  dateOfBirth: string | null;
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  // First role only, kept for compatibility; prefer `roles`. Omitted when the user has no roles.
  role?: string;
  roles?: { id: string; name: string }[];
}

export interface WalletResponse {
  success: boolean;
  message: string;
  data: WalletData;
}

export interface WalletData {
  id: string;
  companyId: string;
  companyName: string;
  balance: number;
  totalCredits: number;
  totalDebits: number;
  isSuperAdminWallet: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FundWalletRequestData {
  walletId: string;
  amount: number;
  email: string;
  callbackUrl: string;
}

export interface FundWalletResponse {
  status: string;
  message: string;
  data: FundWalletResponseData;
}

export interface FundWalletResponseData {
  accessCode: string;
  authorizationUrl: string;
  reference: string;
}

export interface CompleteFundWalletRequestData {
  paystackReference: string;
}

// Older backends return only { message } on success
export interface CompleteFundWalletResponse {
  success?: boolean;
  message: string;
  data?: {
    // Paystack's status; only "success" when the wallet was credited
    transactionStatus: string;
    amount?: number;
    balance?: number;
    // The reference was already credited (e.g. the page was refreshed)
    alreadyCompleted?: boolean;
  };
}

export interface WalletTransaction {
  id: string;
  walletId: string;
  amount: number;
  balanceAfter: number;
  transactionType: string;
  description: string;
  paystackReference?: string;
  createdAt: string;
  // Paystack fundings only: Pending until paid. null for everything else (completed).
  status?: "Pending" | "Completed" | "Failed" | null;
}

export interface WalletTransactionsResponse {
  success: boolean;
  message: string;
  data: WalletTransaction[];
}

export interface WalletTransactionsRequest {
  walletId: string;
  page?: number;
  pageSize?: number;
}
