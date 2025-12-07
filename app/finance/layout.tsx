"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import {
    canAccessApprovals,
    canAccessUsers,
    canViewAccounts,
    canManageFixedCosts,
    canManageMetadata,
    canViewReports,
    canViewLogs,
    getUserRole,
    Role
} from "@/lib/permissions";
import {
    LayoutDashboard,
    ArrowDownToLine,
    ArrowUpFromLine,
    CheckSquare,
    ArrowRightLeft,
    CreditCard,
    FolderOpen,
    PiggyBank,
    TrendingUp,
    Pin,
    FileBarChart,
    Users,
    ScrollText
} from "lucide-react";

export default function FinanceLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const router = useRouter(); // Need to import useRouter
    const [userRole, setUserRole] = useState<Role>("STAFF");
    const [user, setUser] = useState<any>(null); // Store full user for profile display

    useEffect(() => {
        const storedUser = localStorage.getItem("user") || sessionStorage.getItem("user");
        if (storedUser) {
            const parsed = JSON.parse(storedUser);
            setUser(parsed);
            setUserRole(getUserRole(parsed));
        } else {
            router.push("/login"); // Redirect if not logged in
        }
    }, [router]);

    const handleLogout = () => {
        localStorage.removeItem("user");
        localStorage.removeItem("isLoggedIn");
        sessionStorage.removeItem("user");
        sessionStorage.removeItem("isLoggedIn");
        router.push("/login");
    };

    const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({
        "Quản lý": false,
        "Hệ thống": false
    });

    const toggleGroup = (title: string) => {
        setCollapsedGroups(prev => ({ ...prev, [title]: !prev[title] }));
    };



    const navGroups = [
        {
            title: "Tổng quan",
            items: [
                { name: "Dashboard", href: "/finance", icon: <LayoutDashboard size={20} /> }
            ]
        },
        {
            title: "Thu & Chi",
            items: [
                { name: "Thu tiền", href: "/finance/income", icon: <ArrowDownToLine size={20} /> },
                { name: "Chi tiền", href: "/finance/expense", icon: <ArrowUpFromLine size={20} /> },
                { name: "Chuyển tiền", href: "/finance/transfer", icon: <ArrowRightLeft size={20} /> },
                ...(canAccessApprovals(userRole) ? [{ name: "Phê duyệt", href: "/finance/approvals", icon: <CheckSquare size={20} /> }] : []),
                { name: "Giao dịch", href: "/finance/transactions", icon: <ArrowRightLeft size={20} /> },
            ]
        },
        {
            title: "Quản lý",
            items: [
                ...(canViewAccounts(userRole) ? [{ name: "Tài khoản", href: "/finance/accounts", icon: <CreditCard size={20} /> }] : []),
                ...(canManageMetadata(userRole) ? [
                    { name: "Dự án", href: "/finance/projects", icon: <FolderOpen size={20} /> },
                    { name: "Quỹ/Nhóm", href: "/finance/funds", icon: <PiggyBank size={20} /> },
                    { name: "Doanh thu", href: "/finance/revenue", icon: <TrendingUp size={20} /> }
                ] : []),
                ...(canManageFixedCosts(userRole) ? [{ name: "Chi phí cố định", href: "/finance/fixed-costs", icon: <Pin size={20} /> }] : []),
            ]
        },
        {
            title: "Hệ thống",
            items: [
                ...(canViewReports(userRole) ? [{ name: "Báo cáo", href: "/finance/reports", icon: <FileBarChart size={20} /> }] : []),
                ...(canAccessUsers(userRole) ? [{ name: "Người dùng", href: "/finance/users", icon: <Users size={20} /> }] : []),
                ...(canViewLogs(userRole) ? [{ name: "Nhật ký", href: "/finance/logs", icon: <ScrollText size={20} /> }] : []),
            ]
        }
    ];

    return (
        <div className="flex h-screen w-full font-sans overflow-hidden text-white">
            {/* Sidebar */}
            <aside className="w-64 bg-[#121212] flex flex-col border-r border-white/5 z-30">
                {/* Brand */}
                <div className="h-16 flex items-center px-6 border-b border-white/5">
                    <h1 className="text-xl font-bold text-white tracking-widest uppercase">
                        Dolab<span className="text-blue-500">.</span>
                    </h1>
                </div>

                {/* User Snippet - Compact */}
                {user && (
                    <div className="p-4 border-b border-white/5">
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-xs font-bold">
                                {user.displayName?.charAt(0) || "U"}
                            </div>
                            <div className="overflow-hidden">
                                <h4 className="font-medium text-white text-xs truncate">{user.displayName}</h4>
                                <p className="text-[10px] text-white/40 uppercase tracking-wider">
                                    {userRole === "ADMIN" ? "Quản trị viên" : 
                                     userRole === "ACCOUNTANT" ? "Kế toán" :
                                     userRole === "TREASURER" ? "Thủ quỹ" :
                                     userRole === "MANAGER" ? "Quản lý" : "Nhân viên"}
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {/* Nav Links */}
                <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-4">
                    {navGroups.map((group) => {
                        // Skip empty groups
                        if (group.items.length === 0) return null;

                        const isCollapsed = collapsedGroups[group.title];

                        return (
                            <div key={group.title}>
                                <div
                                    className="flex items-center justify-between px-4 py-2 text-sm font-semibold text-[var(--muted)] uppercase tracking-wider cursor-pointer hover:text-white transition-colors"
                                    onClick={() => toggleGroup(group.title)}
                                >
                                    <span>{group.title}</span>
                                    <span className="text-xs">{isCollapsed ? "▼" : "▲"}</span>
                                </div>
                                <div className={`space-y-1 mt-1 transition-all duration-300 ${isCollapsed ? "hidden scale-y-0 opacity-0 h-0" : "flex flex-col scale-y-100 opacity-100"}`}>
                                    {group.items.map((item) => {
                                        const isActive = pathname === item.href;
                                        return (
                                            <Link
                                                key={item.href}
                                                href={item.href}
                                                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 group text-base ml-2 border-l border-white/5 ${isActive
                                                    ? "bg-blue-600/10 text-blue-400 font-medium border-l-blue-500"
                                                    : "text-[var(--muted)] hover:bg-white/5 hover:text-white hover:border-l-white/20"
                                                    }`}
                                            >
                                                <span>{item.icon}</span>
                                                <span>{item.name}</span>
                                            </Link>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </nav>

                {/* Footer Link */}
                <div className="p-4 border-t border-white/5">
                    <button
                        onClick={handleLogout}
                        className="flex items-center gap-3 px-4 py-3 w-full rounded-lg text-[var(--muted)] hover:bg-red-500/10 hover:text-red-400 transition-all text-left text-base"
                    >
                        <span className="w-1.5 h-1.5 rounded-full bg-transparent group-hover:bg-red-400"></span>
                        <span>Đăng xuất</span>
                    </button>
                </div>
            </aside>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col min-w-0 relative bg-[#121212]">
                {/* Content */}
                <main className="flex-1 overflow-y-auto p-4 md:p-8 relative z-10">
                    <div className="max-w-7xl mx-auto space-y-8">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}
