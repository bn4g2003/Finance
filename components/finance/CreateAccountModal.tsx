"use client";

import { useState, useEffect } from "react";
import { createAccount, getProjects } from "@/lib/finance";
import { Account, Currency, Project } from "@/types/finance";

interface CreateAccountModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

export default function CreateAccountModal({ isOpen, onClose, onSuccess }: CreateAccountModalProps) {
    const [name, setName] = useState("");
    const [currency, setCurrency] = useState<Currency>("USD");
    const [balance, setBalance] = useState("");
    const [projectId, setProjectId] = useState("");
    const [projects, setProjects] = useState<Project[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (isOpen) {
            getProjects().then(setProjects).catch(console.error);
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            // 1. Create Account
            const numBalance = parseFloat(balance) || 0;
            const accountId = await createAccount({
                name,
                currency,
                balance: numBalance,
                openingBalance: numBalance,
                type: "BANK",
                isLocked: false,
                projectId: projectId || undefined,
                createdAt: Date.now(),
            });

            // 2. Create Initial Transaction if balance > 0
            if (numBalance > 0) {
                // We import createTransaction dynamically
                const { createTransaction } = await import("@/lib/finance");
                await createTransaction({
                    type: "IN",
                    amount: numBalance,
                    currency,
                    category: "Số dư đầu kỳ",
                    accountId: accountId,
                    projectId: projectId || undefined,
                    description: "Khởi tạo tài khoản",
                    date: new Date().toISOString(),
                    status: "APPROVED",
                    createdBy: "System",
                    userId: "system",
                    createdAt: Date.now(),
                    updatedAt: Date.now(),
                });
            }

            onSuccess();
            onClose();
            // Reset form
            setName("");
            setBalance("");
            setProjectId("");
        } catch (error) {
            console.error("Failed to create account", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="glass-card w-full max-w-md p-6 rounded-2xl relative">
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 text-[var(--muted)] hover:text-white"
                >
                    ✕
                </button>

                <h2 className="text-2xl font-bold mb-6">Add New Account</h2>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-[var(--muted)] mb-1">Account Name</label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="glass-input w-full p-2 rounded-lg"
                            placeholder="e.g. ABA (USD)"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-[var(--muted)] mb-1">Assign to Project (Optional)</label>
                        <select
                            value={projectId}
                            onChange={(e) => setProjectId(e.target.value)}
                            className="glass-input w-full p-2 rounded-lg"
                        >
                            <option value="">-- General Account --</option>
                            {projects.map(p => (
                                <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-[var(--muted)] mb-1">Currency</label>
                            <select
                                value={currency}
                                onChange={(e) => setCurrency(e.target.value as Currency)}
                                className="glass-input w-full p-2 rounded-lg"
                            >
                                <option value="USD">USD</option>
                                <option value="KHR">KHR</option>
                                <option value="VND">VND</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-[var(--muted)] mb-1">Initial Balance</label>
                            <input
                                type="number"
                                value={balance}
                                onChange={(e) => setBalance(e.target.value)}
                                className="glass-input w-full p-2 rounded-lg"
                                placeholder="0.00"
                                step="0.01"
                            />
                        </div>
                    </div>

                    <div className="pt-4">
                        <button
                            type="submit"
                            disabled={loading}
                            className="glass-button w-full p-3 rounded-xl font-bold"
                        >
                            {loading ? "Creating..." : "Create Account"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
