"use client";

import { useEffect, useState } from "react";
import {
    BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from "recharts";
import { getTransactions, getAccounts, getRevenues } from "@/lib/finance";
import { Transaction, Account, Currency, MonthlyRevenue, Fund } from "@/types/finance";
import { canViewGlobalStats, getUserRole, Role } from "@/lib/permissions";
import { getExchangeRates, convertCurrency } from "@/lib/currency";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import Link from "next/link";

const COLORS = ["#0088FE", "#00C49F", "#FFBB28", "#FF8042", "#8884d8", "#82ca9d"];
const FUND_COLORS: Record<string, string> = {
    "Ads": "#f472b6",
    "Vận hành": "#60a5fa",
    "Lương": "#34d399",
    "SIM": "#fbbf24",
    "Văn phòng": "#a78bfa",
    "Marketing": "#fb923c"
};

type ViewPeriod = "month" | "quarter" | "year";

export default function DashboardPage() {
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [revenues, setRevenues] = useState<MonthlyRevenue[]>([]);
    const [funds, setFunds] = useState<Fund[]>([]);
    const [userRole, setUserRole] = useState<Role>("STAFF");
    const [loading, setLoading] = useState(true);
    const [viewPeriod, setViewPeriod] = useState<ViewPeriod>("month");
    const [rates, setRates] = useState<any>({});

    // Summary Metrics
    const [totalBalance, setTotalBalance] = useState(0);
    const [periodIn, setPeriodIn] = useState(0);
    const [periodOut, setPeriodOut] = useState(0);
    const [pendingCount, setPendingCount] = useState(0);

    // Fund Expenses
    const [fundExpenses, setFundExpenses] = useState<Record<string, number>>({});

    // Chart Data
    const [chartData, setChartData] = useState<any[]>([]);
    const [catData, setCatData] = useState<any[]>([]);
    const [salaryRatios, setSalaryRatios] = useState<any[]>([]);

    // Warnings
    const [highValueTxs, setHighValueTxs] = useState<Transaction[]>([]);
    const [pendingTxs, setPendingTxs] = useState<Transaction[]>([]);

    useEffect(() => {
        const u = localStorage.getItem("user") || sessionStorage.getItem("user");
        if (u) {
            const parsedUser = JSON.parse(u);
            const computedRole = getUserRole(parsedUser);
            console.log("📊 Dashboard - User Role:", computedRole);
            setUserRole(computedRole);
        }

        const loadData = async () => {
            setLoading(true);
            try {
                const [txs, accs, exchangeRates, revsData, fundsData] = await Promise.all([
                    getTransactions(),
                    getAccounts(),
                    getExchangeRates(),
                    getRevenues(),
                    getDocs(collection(db, "finance_funds")).then(s => s.docs.map(d => ({ id: d.id, ...d.data() } as Fund)))
                ]);

                console.log("DEBUG: Accounts fetched:", accs);
                console.log("DEBUG: Exchange Rates:", exchangeRates);

                setTransactions(txs);
                setRevenues(revsData);
                setFunds(fundsData);
                setRates(exchangeRates);

                // 1. Calculate Total Balance (converted to USD)
                let balance = 0;
                accs.forEach(acc => {
                    const converted = convertCurrency(acc.balance, acc.currency, "USD", exchangeRates);
                    console.log(`DEBUG: Account ${acc.name} (${acc.currency}): ${acc.balance} -> ${converted} USD`);
                    balance += converted;
                });
                console.log("DEBUG: Final Total Balance:", balance);

                setTotalBalance(balance);

                // Store for recalculation
                calculateMetrics(txs, exchangeRates, viewPeriod, revsData, fundsData);

            } catch (e) {
                console.error(e);
            } finally {
                setLoading(false);
            }
        };

        loadData();
    }, []);

    // Recalculate when period changes
    useEffect(() => {
        if (transactions.length > 0) {
            calculateMetrics(transactions, rates, viewPeriod, revenues, funds);
        }
    }, [viewPeriod]);

    const calculateMetrics = (txs: Transaction[], exchangeRates: any, period: ViewPeriod, revs: MonthlyRevenue[], fundsData: Fund[]) => {
        const now = new Date();
        let pIn = 0;
        let pOut = 0;
        let pending = 0;
        const monthlyStats: Record<string, { in: number, out: number }> = {};
        const catStats: Record<string, number> = {};
        const fundStats: Record<string, number> = {};
        const highValue: Transaction[] = [];
        const pendingList: Transaction[] = [];

        // Initialize fund stats with fund names
        fundsData.forEach(f => {
            fundStats[f.name] = 0;
        });

        txs.forEach(tx => {
            const d = new Date(tx.date);
            const amountUSD = convertCurrency(tx.amount, tx.currency, "USD", exchangeRates);

            // Pending Count
            if (tx.status === "PENDING") {
                pending++;
                pendingList.push(tx);
            }

            // Check high value (>5M VND or >100 USD)
            const isHighValue = (tx.currency === "VND" && tx.amount > 5000000) ||
                ((tx.currency === "USD" || tx.currency === "KHR") && tx.amount > 100);
            if (isHighValue && tx.type === "OUT") {
                highValue.push(tx);
            }

            // Period Check
            let inPeriod = false;
            if (period === "month") {
                inPeriod = d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
            } else if (period === "quarter") {
                const currentQ = Math.floor(now.getMonth() / 3);
                const txQ = Math.floor(d.getMonth() / 3);
                inPeriod = txQ === currentQ && d.getFullYear() === now.getFullYear();
            } else {
                inPeriod = d.getFullYear() === now.getFullYear();
            }

            // Period In/Out
            if (tx.status === "APPROVED" && inPeriod) {
                if (tx.type === "IN") pIn += amountUSD;
                else pOut += amountUSD;
            }

            // Chart Data (Last 6 Months)
            if (tx.status === "APPROVED") {
                const monthKey = `${d.getMonth() + 1}/${d.getFullYear()}`;
                if (!monthlyStats[monthKey]) monthlyStats[monthKey] = { in: 0, out: 0 };
                if (tx.type === "IN") monthlyStats[monthKey].in += amountUSD;
                else monthlyStats[monthKey].out += amountUSD;

                // Category Stats (For Pie - current period)
                if (tx.type === "OUT" && inPeriod) {
                    const cat = tx.category || "Khác";
                    catStats[cat] = (catStats[cat] || 0) + amountUSD;

                    // Fund Stats - match by fundId or by category name
                    const fund = fundsData.find(f => f.id === tx.fundId);
                    if (fund) {
                        fundStats[fund.name] = (fundStats[fund.name] || 0) + amountUSD;
                    } else {
                        // Try matching by category name to fund name
                        const matchedFund = fundsData.find(f => f.name.toLowerCase().includes(cat.toLowerCase()) || cat.toLowerCase().includes(f.name.toLowerCase()));
                        if (matchedFund) {
                            fundStats[matchedFund.name] = (fundStats[matchedFund.name] || 0) + amountUSD;
                        }
                    }
                }
            }
        });

        setPeriodIn(pIn);
        setPeriodOut(pOut);
        setPendingCount(pending);
        setFundExpenses(fundStats);
        setHighValueTxs(highValue.slice(0, 5));
        setPendingTxs(pendingList.slice(0, 5));

        // Format Chart Data
        const cData = Object.entries(monthlyStats).map(([key, val]) => ({
            name: key,
            income: val.in,
            expense: val.out
        })).sort((a, b) => {
            const [m1, y1] = a.name.split('/').map(Number);
            const [m2, y2] = b.name.split('/').map(Number);
            return new Date(y1, m1).getTime() - new Date(y2, m2).getTime();
        }).slice(-6);
        setChartData(cData);

        // Format Pie Data
        const pData = Object.entries(catStats)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 5);
        setCatData(pData);

        // Calculate Salary Ratios
        const currentMonthRev = revs.find(r => {
            const m = parseInt(r.month);
            const y = parseInt(r.year);
            return m === (now.getMonth() + 1) && y === now.getFullYear();
        });

        if (currentMonthRev && currentMonthRev.amount > 0) {
            const revUSD = convertCurrency(currentMonthRev.amount, currentMonthRev.currency, "USD", exchangeRates);

            // Calculate salary by category for current period
            const salaryByType: Record<string, number> = { "Marketing": 0, "Sale": 0, "Vận hành": 0 };
            txs.forEach(tx => {
                const d = new Date(tx.date);
                const inPeriod = d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
                if (tx.status === "APPROVED" && tx.type === "OUT" && inPeriod) {
                    const cat = tx.category?.toLowerCase() || "";
                    const desc = tx.description?.toLowerCase() || "";
                    const amtUSD = convertCurrency(tx.amount, tx.currency, "USD", exchangeRates);

                    if (cat.includes("marketing") || desc.includes("marketing")) {
                        salaryByType["Marketing"] += amtUSD;
                    } else if (cat.includes("sale") || desc.includes("sale")) {
                        salaryByType["Sale"] += amtUSD;
                    } else if (cat.includes("vận hành") || cat.includes("operation") || desc.includes("vận hành")) {
                        salaryByType["Vận hành"] += amtUSD;
                    }
                }
            });

            setSalaryRatios([
                { name: "Lương Marketing / DT", value: (salaryByType["Marketing"] / revUSD * 100).toFixed(1), color: "#f472b6" },
                { name: "Lương Sale / DT", value: (salaryByType["Sale"] / revUSD * 100).toFixed(1), color: "#60a5fa" },
                { name: "Lương Vận hành / DT", value: (salaryByType["Vận hành"] / revUSD * 100).toFixed(1), color: "#34d399" }
            ]);
        } else {
            setSalaryRatios([]);
        }
    };

    const formatCurrency = (val: number) => {
        return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);
    };

    const getPeriodLabel = () => {
        switch (viewPeriod) {
            case "month": return "Tháng này";
            case "quarter": return "Quý này";
            case "year": return "Năm này";
        }
    };

    if (loading) return <div className="p-8 text-[var(--muted)]">Loading Dashboard...</div>;

    // Staff View (Limited)
    if (!canViewGlobalStats(userRole)) {
        return (
            <div className="space-y-8">
                <div>
                    <h1 className="text-3xl font-bold text-white">My Dashboard</h1>
                    <p className="text-[var(--muted)]">Welcome back.</p>
                </div>
                <div className="glass-card p-6 rounded-xl">
                    <h3 className="text-xl font-bold mb-4">My Recent Transactions</h3>
                    <p className="text-[var(--muted)]">Go to Transactions tab to view history.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-8">
            {/* Header with Period Selector */}
            <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-white">Tổng quan Tài chính</h1>
                    <p className="text-[var(--muted)]">Dữ liệu thời gian thực (Quy đổi USD)</p>
                </div>
                <div className="flex items-center gap-2">
                    <div className="flex bg-white/5 rounded-xl p-1">
                        {(["month", "quarter", "year"] as ViewPeriod[]).map(p => (
                            <button
                                key={p}
                                onClick={() => setViewPeriod(p)}
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${viewPeriod === p
                                    ? "bg-gradient-to-r from-[#FF5E62] to-[#FF9966] text-white shadow-lg"
                                    : "text-[var(--muted)] hover:text-white"
                                    }`}
                            >
                                {p === "month" ? "Tháng" : p === "quarter" ? "Quý" : "Năm"}
                            </button>
                        ))}
                    </div>
                    <Link href="/finance/transactions" className="glass-button px-4 py-2 rounded-lg text-sm">
                        Xem giao dịch →
                    </Link>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="glass-card p-6 rounded-xl relative overflow-hidden group border border-white/5">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <span className="text-6xl">💰</span>
                    </div>
                    <p className="text-[var(--muted)] text-sm font-medium uppercase">Tổng số dư</p>
                    <h3 className="text-3xl font-bold text-white mt-1">{formatCurrency(totalBalance)}</h3>
                    <p className="text-xs text-green-400 mt-2">Tất cả tài khoản</p>
                </div>

                <div className="glass-card p-6 rounded-xl border border-white/5">
                    <p className="text-[var(--muted)] text-sm font-medium uppercase">Tiền vào ({getPeriodLabel()})</p>
                    <h3 className="text-3xl font-bold text-green-400 mt-1">+{formatCurrency(periodIn)}</h3>
                </div>

                <div className="glass-card p-6 rounded-xl border border-white/5">
                    <p className="text-[var(--muted)] text-sm font-medium uppercase">Tiền ra ({getPeriodLabel()})</p>
                    <h3 className="text-3xl font-bold text-red-400 mt-1">-{formatCurrency(periodOut)}</h3>
                </div>

                <Link href="/finance/approvals" className="glass-card p-6 rounded-xl hover:bg-white/5 transition-colors cursor-pointer border-l-4 border-yellow-500 shadow-lg shadow-yellow-900/10">
                    <p className="text-[var(--muted)] text-sm font-medium uppercase">Chờ duyệt</p>
                    <h3 className="text-3xl font-bold text-yellow-400 mt-1">{pendingCount}</h3>
                    <p className="text-xs text-[var(--muted)] mt-2">Cần xử lý</p>
                </Link>
            </div>

            {/* Fund Expense Cards */}
            <div className="glass-card p-6 rounded-xl border border-white/5">
                <h3 className="text-lg font-bold mb-4">Chi theo Quỹ ({getPeriodLabel()})</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                    {Object.entries(fundExpenses).map(([name, amount]) => (
                        <div key={name} className="bg-white/5 rounded-xl p-4 border border-white/10">
                            <div className="flex items-center gap-2 mb-2">
                                <div
                                    className="w-3 h-3 rounded-full"
                                    style={{ backgroundColor: FUND_COLORS[name] || "#888" }}
                                />
                                <span className="text-sm text-[var(--muted)]">{name}</span>
                            </div>
                            <div className="text-xl font-bold text-white">{formatCurrency(amount)}</div>
                            {periodOut > 0 && (
                                <div className="text-xs text-[var(--muted)] mt-1">
                                    {((amount / periodOut) * 100).toFixed(1)}% tổng chi
                                </div>
                            )}
                        </div>
                    ))}
                    {Object.keys(fundExpenses).length === 0 && (
                        <div className="col-span-full text-center text-[var(--muted)] py-4">
                            Chưa có dữ liệu quỹ. Vui lòng tạo quỹ và gắn giao dịch.
                        </div>
                    )}
                </div>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Income vs Expense */}
                <div className="lg:col-span-2 glass-card p-6 rounded-xl border border-white/5">
                    <h3 className="text-lg font-bold mb-6">Thu – Chi theo tháng (6 tháng gần nhất)</h3>
                    <div className="h-72">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData}>
                                <XAxis dataKey="name" stroke="#525252" />
                                <YAxis stroke="#525252" />
                                <Tooltip
                                    contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333', borderRadius: '8px' }}
                                    formatter={(value: number) => formatCurrency(value)}
                                />
                                <Legend />
                                <Bar dataKey="income" name="Thu" fill="#4ade80" radius={[4, 4, 0, 0]} />
                                <Bar dataKey="expense" name="Chi" fill="#f87171" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Expense Breakdown */}
                <div className="glass-card p-6 rounded-xl border border-white/5">
                    <h3 className="text-lg font-bold mb-6">Tỷ lệ chi phí ({getPeriodLabel()})</h3>
                    <div className="h-72">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={catData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={60}
                                    outerRadius={80}
                                    paddingAngle={5}
                                    dataKey="value"
                                >
                                    {catData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip formatter={(value: number) => formatCurrency(value)} />
                                <Legend />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            {/* Salary Ratio Section */}
            {salaryRatios.length > 0 && (
                <div className="glass-card p-6 rounded-xl border border-white/5">
                    <h3 className="text-lg font-bold mb-4">Tỷ lệ Lương / Doanh thu ({getPeriodLabel()})</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {salaryRatios.map((item) => (
                            <div key={item.name} className="relative">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-sm text-[var(--muted)]">{item.name}</span>
                                    <span className="text-lg font-bold text-white">{item.value}%</span>
                                </div>
                                <div className="w-full h-3 bg-white/10 rounded-full overflow-hidden">
                                    <div
                                        className="h-full rounded-full transition-all"
                                        style={{
                                            width: `${Math.min(parseFloat(item.value), 100)}%`,
                                            backgroundColor: item.color
                                        }}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Warning Alerts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* High Value Transactions */}
                <div className="glass-card p-6 rounded-xl border-l-4 border-red-500 shadow-lg shadow-red-900/10">
                    <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                        <span className="text-red-400">⚠️</span> Khoản chi lớn (&gt;5 triệu / &gt;$100)
                    </h3>
                    {highValueTxs.length > 0 ? (
                        <div className="space-y-3">
                            {highValueTxs.map(tx => (
                                <div key={tx.id} className="flex justify-between items-center p-3 bg-white/5 rounded-lg border border-white/5">
                                    <div>
                                        <div className="font-medium text-white">{tx.category}</div>
                                        <div className="text-xs text-[var(--muted)]">{new Date(tx.date).toLocaleDateString()}</div>
                                    </div>
                                    <div className="text-right">
                                        <div className="font-bold text-red-400">{tx.amount.toLocaleString()} {tx.currency}</div>
                                        <span className={`text-xs px-2 py-0.5 rounded ${tx.status === "APPROVED" ? "bg-green-500/20 text-green-400" :
                                            tx.status === "PENDING" ? "bg-yellow-500/20 text-yellow-400" :
                                                "bg-red-500/20 text-red-400"
                                            }`}>
                                            {tx.status}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-[var(--muted)] text-center py-4">Không có khoản chi lớn</p>
                    )}
                </div>

                {/* Pending Approvals */}
                <div className="glass-card p-6 rounded-xl border-l-4 border-yellow-500 shadow-lg shadow-yellow-900/10">
                    <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                        <span className="text-yellow-400">⏳</span> Đang chờ duyệt
                    </h3>
                    {pendingTxs.length > 0 ? (
                        <div className="space-y-3">
                            {pendingTxs.map(tx => (
                                <div key={tx.id} className="flex justify-between items-center p-3 bg-white/5 rounded-lg border border-white/5">
                                    <div>
                                        <div className="font-medium text-white">{tx.category}</div>
                                        <div className="text-xs text-[var(--muted)]">{tx.createdBy} • {new Date(tx.date).toLocaleDateString()}</div>
                                    </div>
                                    <div className="font-bold text-yellow-400">{tx.amount.toLocaleString()} {tx.currency}</div>
                                </div>
                            ))}
                            <Link href="/finance/approvals" className="block text-center text-sm text-blue-400 hover:text-blue-300 mt-2">
                                Xem tất cả →
                            </Link>
                        </div>
                    ) : (
                        <p className="text-[var(--muted)] text-center py-4">✓ Không có giao dịch chờ duyệt</p>
                    )}
                </div>
            </div>

            {/* Recent Transactions Table */}
            <div className="glass-card rounded-xl overflow-hidden border border-white/5">
                <div className="p-6 border-b border-white/5 flex justify-between items-center bg-[#1a1a1a]">
                    <h3 className="text-lg font-bold">Giao dịch gần đây</h3>
                    <Link href="/finance/transactions" className="text-sm text-blue-400 hover:text-blue-300">Xem tất cả</Link>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-[#1a1a1a] text-[var(--muted)] text-xs uppercase font-semibold tracking-wider">
                            <tr>
                                <th className="p-4 border-b border-white/10">Ngày</th>
                                <th className="p-4 border-b border-white/10">Mô tả</th>
                                <th className="p-4 border-b border-white/10">Số tiền</th>
                                <th className="p-4 border-b border-white/10">Trạng thái</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {transactions.slice(0, 5).map(tx => (
                                <tr key={tx.id} className="hover:bg-white/5 text-sm">
                                    <td className="p-4 text-[var(--muted)]">{new Date(tx.date).toLocaleDateString()}</td>
                                    <td className="p-4">
                                        <div className="font-medium text-white">{tx.category}</div>
                                        <div className="text-xs text-[var(--muted)] truncate max-w-[200px]">{tx.description}</div>
                                    </td>
                                    <td className={`p-4 font-bold ${tx.type === "IN" ? "text-green-400" : "text-white"}`}>
                                        {tx.type === "IN" ? "+" : "-"}{tx.amount.toLocaleString()} <span className="text-[10px] text-[var(--muted)]">{tx.currency}</span>
                                    </td>
                                    <td className="p-4">
                                        <span className={`px-2 py-1 rounded text-xs font-bold ${tx.status === "APPROVED" ? "bg-green-500/20 text-green-400" :
                                            tx.status === "PENDING" ? "bg-yellow-500/20 text-yellow-400" :
                                                "bg-red-500/20 text-red-400"
                                            }`}>
                                            {tx.status === "APPROVED" ? "Đã duyệt" : tx.status === "PENDING" ? "Chờ duyệt" : "Từ chối"}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
