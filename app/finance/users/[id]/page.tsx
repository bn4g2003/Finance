"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getUserById } from "@/lib/users";
import { UserProfile } from "@/types/user";
import { getTransactions } from "@/lib/finance";
import { Transaction } from "@/types/finance";
import { getUserRole } from "@/lib/permissions";

export default function UserDetailsPage() {
    const params = useParams();
    const userId = params.id as string;

    const [user, setUser] = useState<UserProfile | null>(null);
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchUserData = async () => {
            setLoading(true);
            try {
                // Fetch User Info
                const userData = await getUserById(userId);
                setUser(userData);

                // Fetch User Transactions
                const allTxs = await getTransactions();
                const userTxs = allTxs.filter(tx => tx.userId === userId);
                setTransactions(userTxs);
            } catch (error) {
                console.error("Failed to fetch user details", error);
            } finally {
                setLoading(false);
            }
        };

        if (userId) {
            fetchUserData();
        }
    }, [userId]);

    const formatCurrency = (amount: number, currency: string) => {
        return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
    };

    if (loading) return <div className="p-8 text-[var(--muted)]">Loading profile...</div>;
    if (!user) return <div className="p-8 text-red-400">User not found</div>;

    // Computed display values
    const displayName = user.employment?.fullName || user.displayName || "Unknown";
    const position = user.employment?.position || user.position || "N/A";
    const role = getUserRole({ position, role: user.role });

    // Group totals by currency for correctness
    const totalsByCurrency = transactions.reduce((acc, tx) => {
        if (!acc[tx.currency]) acc[tx.currency] = { in: 0, out: 0 };
        if (tx.type === "IN") acc[tx.currency].in += tx.amount;
        else acc[tx.currency].out += tx.amount;
        return acc;
    }, {} as Record<string, { in: number, out: number }>);

    return (
        <div className="space-y-8">
            {/* User Profile Header */}
            <div className="glass-card p-8 rounded-2xl flex items-start gap-6">
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-3xl font-bold text-white">
                    {displayName.charAt(0).toUpperCase()}
                </div>
                <div>
                    <h1 className="text-3xl font-bold text-white mb-2">{displayName}</h1>
                    <div className="flex gap-4 text-[var(--muted)] mb-4">
                        <span>{user.email}</span>
                        <span>•</span>
                        <span>{position}</span>
                    </div>
                    <div className="inline-block px-3 py-1 rounded bg-blue-500/20 text-blue-300 text-sm font-medium">
                        Role: {role}
                    </div>
                </div>
            </div>

            {/* Spending Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {Object.entries(totalsByCurrency).map(([currency, totals]) => (
                    <div key={currency} className="glass-card p-6 rounded-xl">
                        <h3 className="text-[var(--muted)] font-medium mb-4">{currency} Summary</h3>
                        <div className="space-y-2">
                            <div className="flex justify-between">
                                <span>Total Income</span>
                                <span className="text-green-400 font-bold">+{formatCurrency(totals.in, currency)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>Total Expense</span>
                                <span className="text-red-400 font-bold">-{formatCurrency(totals.out, currency)}</span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Transaction History Table */}
            <div>
                <h2 className="text-2xl font-bold text-white mb-4">Transaction History</h2>
                <div className="glass-card rounded-xl overflow-hidden">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-[var(--card-hover)] text-[var(--muted)]">
                            <tr>
                                <th className="p-4">Date</th>
                                <th className="p-4">Type</th>
                                <th className="p-4">Category</th>
                                <th className="p-4">Description</th>
                                <th className="p-4 text-right">Amount</th>
                                <th className="p-4">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--card-border)]">
                            {transactions.map((tx) => (
                                <tr key={tx.id} className="hover:bg-[var(--card-hover)] transition-colors">
                                    <td className="p-4">{new Date(tx.date).toLocaleDateString("vi-VN")}</td>
                                    <td className="p-4">
                                        <span className={`px-2 py-1 rounded text-xs font-medium ${tx.type === "IN" ? "bg-green-500/20 text-green-300" : "bg-red-500/20 text-red-300"}`}>
                                            {tx.type}
                                        </span>
                                    </td>
                                    <td className="p-4">{tx.category}</td>
                                    <td className="p-4 text-[var(--muted)]">{tx.description}</td>
                                    <td className="p-4 text-right font-bold text-white">
                                        {formatCurrency(tx.amount, tx.currency)}
                                    </td>
                                    <td className="p-4">
                                        <span className={`px-2 py-1 rounded text-xs font-medium ${tx.status === "APPROVED" ? "bg-green-500/20 text-green-300" :
                                                tx.status === "REJECTED" ? "bg-red-500/20 text-red-300" :
                                                    "bg-yellow-500/20 text-yellow-300"
                                            }`}>
                                            {tx.status}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                            {transactions.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="p-8 text-center text-[var(--muted)]">
                                        No transactions recorded.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
