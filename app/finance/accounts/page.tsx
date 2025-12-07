"use client";

import { useEffect, useState } from "react";
import CreateAccountModal from "@/components/finance/CreateAccountModal";
import EditAccountModal from "@/components/finance/EditAccountModal";
import { getAccounts, getTransactions, getProjects } from "@/lib/finance";
import { Account, Transaction, Project } from "@/types/finance";
import { getExchangeRates, convertCurrency } from "@/lib/currency";
import { updateDoc, doc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import Link from "next/link";
import { canViewAccounts, getUserRole, Role } from "@/lib/permissions";

export default function CardCenterPage() {
    const [accounts, setAccounts] = useState<Account[]>([]);
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [projects, setProjects] = useState<Record<string, string>>({}); // Map ID -> Name
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [editingAccount, setEditingAccount] = useState<Account | null>(null);
    const [loading, setLoading] = useState(true);
    const [userRole, setUserRole] = useState<Role>("STAFF");
    const [rates, setRates] = useState<any>({});

    const fetchData = async () => {
        setLoading(true);
        try {
            const [accs, txs, projs, exchangeRates] = await Promise.all([
                getAccounts(),
                getTransactions(),
                getProjects(),
                getExchangeRates()
            ]);

            setAccounts(accs);
            setTransactions(txs);

            const pMap: Record<string, string> = {};
            projs.forEach(p => pMap[p.id] = p.name);
            setProjects(pMap);

            setRates(exchangeRates);
        } catch (error) {
            console.error("Failed to fetch data", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const u = localStorage.getItem("user");
        if (u) setUserRole(getUserRole(JSON.parse(u)));
        fetchData();
    }, []);

    const toggleLock = async (acc: Account) => {
        if (!confirm(`Bạn có chắc muốn ${acc.isLocked ? "MỞ KHÓA" : "KHÓA"} tài khoản này?`)) return;
        try {
            const ref = doc(db, "finance_accounts", acc.id);
            await updateDoc(ref, { isLocked: !acc.isLocked });
            fetchData(); // Refresh
        } catch (e) {
            console.error("Failed to toggle lock", e);
        }
    };

    // Calculate Metrics per Account
    const calculateMetrics = (accId: string) => {
        let moneyIn = 0;
        let moneyOut = 0;
        transactions.forEach(tx => {
            if (tx.accountId === accId && tx.status === "APPROVED") {
                if (tx.type === "IN") moneyIn += tx.amount;
                else moneyOut += tx.amount;
            }
        });
        return { moneyIn, moneyOut };
    };

    const totalBalanceUSD = accounts.reduce((sum, a) => {
        return sum + convertCurrency(a.balance, a.currency, "USD", rates);
    }, 0);

    if (loading) return <div className="p-8 text-[var(--muted)]">Đang tải dữ liệu...</div>;

    const formatCurrency = (amount: number, currency: string) => {
        return amount.toLocaleString() + ' ' + currency;
    };

    return (
        <div className="space-y-8">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-white">Tài khoản Ngân hàng/Tiền mặt</h1>
                    <p className="text-[var(--muted)]">Quản lý số dư và phân quyền</p>
                </div>
                <button
                    onClick={() => setIsCreateModalOpen(true)}
                    className="glass-button bg-orange-600 hover:bg-orange-700 text-white px-6 py-3 rounded-xl font-medium flex items-center gap-2 transition-colors shadow-lg shadow-orange-900/20"
                >
                    <span>+</span> Thêm tài khoản
                </button>
            </div>

            {/* Total Summary */}
            <div className="glass-card p-6 rounded-2xl flex justify-between items-center bg-gradient-to-r from-emerald-900/40 to-transparent border border-emerald-500/20">
                <div>
                    <p className="text-[var(--muted)] text-sm uppercase font-semibold">Tổng thanh khoản (Quy đổi USD)</p>
                    <h2 className="text-4xl font-bold text-emerald-400 mt-2">${totalBalanceUSD.toLocaleString()}</h2>
                </div>
                <div className="text-right hidden md:block">
                    <p className="text-sm text-[var(--muted)]">{accounts.length} Tài khoản hoạt động</p>
                </div>
            </div>

            {/* Detailed Account Table */}
            <div className="glass-card rounded-2xl overflow-hidden border border-white/5">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-[#1a1a1a] text-[var(--muted)] uppercase text-xs font-semibold tracking-wider">
                            <tr>
                                <th className="p-4 border-b border-white/10">Tên tài khoản</th>
                                <th className="p-4 border-b border-white/10">Tiền tệ</th>
                                <th className="p-4 border-b border-white/10 text-right">Đầu kỳ</th>
                                <th className="p-4 border-b border-white/10 text-right text-green-400">Tổng thu</th>
                                <th className="p-4 border-b border-white/10 text-right text-red-400">Tổng chi</th>
                                <th className="p-4 border-b border-white/10 text-right font-bold">Số dư hiện tại</th>
                                <th className="p-4 border-b border-white/10">Dự án</th>
                                <th className="p-4 border-b border-white/10 text-center">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {accounts.map(acc => {
                                const { moneyIn, moneyOut } = calculateMetrics(acc.id);
                                return (
                                    <tr key={acc.id} className="hover:bg-[var(--card-hover)] transition-colors">
                                        <td className="p-4">
                                            <div className="font-bold text-white">{acc.name}</div>
                                            <div className="text-xs text-[var(--muted)]">{acc.type}</div>
                                        </td>
                                        <td className="p-4">
                                            <span className="bg-white/10 px-2 py-1 rounded text-xs font-mono">{acc.currency}</span>
                                        </td>
                                        <td className="p-4 text-right text-[var(--muted)]">
                                            {acc.openingBalance?.toLocaleString() || 0}
                                        </td>
                                        <td className="p-4 text-right text-green-400">
                                            +{moneyIn.toLocaleString()}
                                        </td>
                                        <td className="p-4 text-right text-red-400">
                                            -{moneyOut.toLocaleString()}
                                        </td>
                                        <td className="p-4 text-right font-bold text-lg text-white">
                                            {acc.balance.toLocaleString()}
                                        </td>
                                        <td className="p-4">
                                            {acc.projectId ? (
                                                <Link href={`/finance/projects/${acc.projectId}`} className="text-blue-300 bg-blue-500/10 px-2 py-1 rounded text-xs hover:bg-blue-500/20">
                                                    {projects[acc.projectId] || "Unknown"}
                                                </Link>
                                            ) : (
                                                <span className="text-[var(--muted)]">-</span>
                                            )}
                                        </td>
                                        <td className="p-4 flex justify-center gap-2">
                                            <button
                                                onClick={() => setEditingAccount(acc)}
                                                className="p-2 rounded-lg bg-white/5 text-[var(--muted)] hover:text-blue-400 transition-colors"
                                                title="Sửa"
                                            >
                                                ✏️
                                            </button>
                                            <button
                                                onClick={() => toggleLock(acc)}
                                                className={`p-2 rounded-lg transition-colors ${acc.isLocked ? "bg-red-500/20 text-red-400" : "bg-white/5 text-[var(--muted)] hover:text-white"}`}
                                                title={acc.isLocked ? "Mở khóa" : "Khóa"}
                                            >
                                                {acc.isLocked ? "🔒" : "🔓"}
                                            </button>
                                            <Link
                                                href={`/finance/transactions?account=${acc.id}`}
                                                className="p-2 rounded-lg bg-white/5 text-[var(--muted)] hover:text-blue-400 transition-colors"
                                                title="Xem lịch sử"
                                            >
                                                📜
                                            </Link>
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            <CreateAccountModal
                isOpen={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
                onSuccess={fetchData}
            />

            <EditAccountModal
                isOpen={!!editingAccount}
                onClose={() => setEditingAccount(null)}
                onSuccess={fetchData}
                account={editingAccount}
            />
        </div>
    );
}
