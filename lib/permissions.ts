export type Role = "ADMIN" | "TREASURER" | "MANAGER" | "ACCOUNTANT" | "STAFF";

export const PERMISSIONS = {
    ADMIN: {
        canApprove: true,
        canEditBalance: true,
        canViewUsers: true,
        canViewAllTransactions: true,
        canViewGlobalStats: true,
        canViewAccounts: true, // Company Bank Accounts
        canManageFixedCosts: true,
        canManageMetadata: true, // Projects, Funds
        canViewReports: true,
        canViewLogs: true,
        allowedCategories: ["ALL"],
    },
    ACCOUNTANT: { // Kế toán
        canApprove: false,
        canEditBalance: true,
        canViewUsers: false,
        canViewAllTransactions: true,
        canViewGlobalStats: true,
        canViewAccounts: true,
        canManageFixedCosts: true,
        canManageMetadata: true,
        canViewReports: true,
        canViewLogs: false,
        allowedCategories: ["ALL"],
    },
    TREASURER: { // Thủ quỹ - Legacy role, treat similar to Accountant but restricted? Or just Staff? 
        // Based on previous convo, Treasurer had specific categories. Let's keep specific categories but restrict stats.
        canApprove: false,
        canEditBalance: false,
        canViewUsers: false,
        canViewAllTransactions: false, // Only own? Or needed for operation? content "Thủ quỹ" suggests they hold money, so maybe View All Txs and Accounts is needed.
        canViewGlobalStats: false,
        canViewAccounts: true,
        canManageFixedCosts: false,
        canManageMetadata: false,
        canViewReports: false,
        canViewLogs: false,
        allowedCategories: [
            "Chi lương nhân viên",
            "Thanh toán cước vận chuyển VET",
            "Thanh toán cước vận chuyển J&T",
            "Mua đồ dùng văn phòng",
            "Chuyển nội bộ",
            "Cước vận chuyển HN-HCM",
            "Cước vận chuyển HCM-HN",
            "SIM Smart", "SIM CellCard", "SIM MetPhone"
        ],
    },
    MANAGER: {
        canApprove: false,
        canEditBalance: false,
        canViewUsers: false,
        canViewAllTransactions: false, // Staff/Manager sees only own
        canViewGlobalStats: false,
        canViewAccounts: false,
        canManageFixedCosts: false,
        canManageMetadata: true, // Managers need projects
        canViewReports: true,
        canViewLogs: false,
        allowedCategories: ["ALL"],
    },
    STAFF: {
        canApprove: false,
        canEditBalance: false,
        canViewUsers: false,
        canViewAllTransactions: false,
        canViewGlobalStats: false,
        canViewAccounts: false,
        canManageFixedCosts: false,
        canManageMetadata: false,
        canViewReports: false,
        canViewLogs: false,
        allowedCategories: ["ALL"], // Can request anything? Or restricted? Assuming ALL for request.
    }
};

export function getCategoriesForRole(role: Role = "ADMIN", allCategories: string[]) {
    const roleKey = role || "STAFF";
    // Safety check if role exists
    const permissions = PERMISSIONS[roleKey] || PERMISSIONS["STAFF"];

    if (permissions.allowedCategories[0] === "ALL") return allCategories;
    return allCategories.filter(cat => permissions.allowedCategories.includes(cat));
}

// Permission Helpers
export function canAccessApprovals(role: Role = "ADMIN") {
    return (PERMISSIONS[role] || PERMISSIONS["STAFF"]).canApprove;
}

export function canAccessUsers(role: Role = "ADMIN") {
    return (PERMISSIONS[role] || PERMISSIONS["STAFF"]).canViewUsers;
}

export function canViewAllTransactions(role: Role = "ADMIN") {
    return (PERMISSIONS[role] || PERMISSIONS["STAFF"]).canViewAllTransactions;
}

export function canViewGlobalStats(role: Role = "ADMIN") {
    return (PERMISSIONS[role] || PERMISSIONS["STAFF"]).canViewGlobalStats;
}

export function canViewAccounts(role: Role = "ADMIN") {
    return (PERMISSIONS[role] || PERMISSIONS["STAFF"]).canViewAccounts;
}

export function canManageFixedCosts(role: Role = "ADMIN") {
    return (PERMISSIONS[role] || PERMISSIONS["STAFF"]).canManageFixedCosts;
}

export function canManageMetadata(role: Role = "ADMIN") { // Projects, Funds
    return (PERMISSIONS[role] || PERMISSIONS["STAFF"]).canManageMetadata;
}

export function canViewReports(role: Role = "ADMIN") {
    return (PERMISSIONS[role] || PERMISSIONS["STAFF"]).canViewReports;
}

export function canViewLogs(role: Role = "ADMIN") {
    return (PERMISSIONS[role] || PERMISSIONS["STAFF"]).canViewLogs;
}

export function getUserRole(user: any): Role {
    if (!user) return "STAFF";

    // Debug log
    console.log("🔍 getUserRole DEBUG:", {
        email: user.email,
        employmentPosition: user.employment?.position,
        userPosition: user.position,
        userRole: user.role
    });

    // Kiểm tra employment.position từ hệ thống nhân sự
    const employmentPosition = user.employment?.position ? user.employment.position.toUpperCase() : "";
    
    // Nếu position trong EmploymentInfo là "CEO&FOUNDER" thì là ADMIN
    if (employmentPosition === "CEO&FOUNDER") {
        console.log("✅ Matched CEO&FOUNDER -> ADMIN");
        return "ADMIN";
    }

    // Check strict Admin conditions (fallback)
    const position = user.position ? user.position.toUpperCase() : "";
    const role = user.role ? user.role.toUpperCase() : "";

    // Hardcode for CEO email
    if (user.email && user.email.toLowerCase() === "ceo.fata@gmail.com") {
        return "ADMIN";
    }

    if (position.includes("CEO") || role === "ADMIN") {
        return "ADMIN";
    }

    // Check Accountant
    if (employmentPosition.includes("KẾ TOÁN") || position.includes("KẾ TOÁN") || role === "ACCOUNTANT") {
        return "ACCOUNTANT";
    }

    // Check Treasurer (Thủ quỹ)
    if (employmentPosition.includes("THỦ QUỸ") || position.includes("THỦ QUỸ") || role === "TREASURER") {
        return "TREASURER";
    }

    // Check Manager
    if (role === "MANAGER" || employmentPosition.includes("QUẢN LÝ") || position.includes("QUẢN LÝ") || employmentPosition.includes("TRƯỞNG PHÒNG") || position.includes("TRƯỞNG PHÒNG")) {
        return "MANAGER";
    }

    // Default to STAFF - tất cả các position khác
    return "STAFF";
}
