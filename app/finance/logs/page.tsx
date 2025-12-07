"use client";

import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { collection, query, orderBy, getDocs } from "firebase/firestore";
import { ActivityLog } from "@/types/finance";

export default function LogsPage() {
    const [logs, setLogs] = useState<ActivityLog[]>([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [filterAction, setFilterAction] = useState("");
    const [filterUser, setFilterUser] = useState("");
    const [filterDate, setFilterDate] = useState("");

    const fetchLogs = async () => {
        setLoading(true);
        try {
            // Fetch all logs then filter client-side for simplicity (or compound queries if large scale)
            // For this scale, client-side filtering of recent 200 logs is fine.
            const q = query(
                collection(db, "finance_logs"),
                orderBy("timestamp", "desc")
            );
            const snapshot = await getDocs(q);
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ActivityLog));
            setLogs(data);
        } catch (error) {
            console.error("Failed to fetch logs", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchLogs();
    }, []);

    // Filter Logic
    const filteredLogs = logs.filter(log => {
        if (filterAction && log.action !== filterAction) return false;
        if (filterUser && !log.userName.toLowerCase().includes(filterUser.toLowerCase())) return false;
        if (filterDate) {
            const logDate = new Date(log.timestamp).toISOString().split('T')[0];
            if (logDate !== filterDate) return false;
        }
        return true;
    });

    // Unique Users for Dropdown
    const users = Array.from(new Set(logs.map(l => l.userName))).filter(Boolean).sort();
    const actions = ["LOGIN", "CREATE", "UPDATE", "DELETE", "APPROVE", "REJECT"];

    return (
        <div className="space-y-8">
            <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-white">Nhật ký Hoạt động</h1>
                    <p className="text-[var(--muted)]">Theo dõi lịch sử truy cập và thay đổi</p>
                </div>
                <div className="text-right">
                    <button onClick={fetchLogs} className="text-sm text-blue-400 hover:text-blue-300">
                        🔄 Làm mới
                    </button>
                </div>
            </div>

            {/* Filters */}
            <div className="glass-card p-4 rounded-xl grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                    <label className="block text-xs font-medium text-[var(--muted)] mb-1">Hành động</label>
                    <select
                        value={filterAction}
                        onChange={e => setFilterAction(e.target.value)}
                        className="glass-input w-full p-2 rounded-lg text-sm"
                    >
                        <option value="">Tất cả</option>
                        {actions.map(a => <option key={a} value={a}>{a}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-medium text-[var(--muted)] mb-1">Người dùng</label>
                    <select
                        value={filterUser}
                        onChange={e => setFilterUser(e.target.value)}
                        className="glass-input w-full p-2 rounded-lg text-sm"
                    >
                        <option value="">Tất cả</option>
                        {users.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-medium text-[var(--muted)] mb-1">Ngày</label>
                    <input
                        type="date"
                        value={filterDate}
                        onChange={e => setFilterDate(e.target.value)}
                        className="glass-input w-full p-2 rounded-lg text-sm"
                    />
                </div>
            </div>

            <div className="glass-card rounded-xl overflow-hidden border border-white/5">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-[#1a1a1a] text-[var(--muted)] text-xs uppercase font-semibold tracking-wider">
                            <tr>
                                <th className="p-4 border-b border-white/10">Thời gian</th>
                                <th className="p-4 border-b border-white/10">Người dùng</th>
                                <th className="p-4 border-b border-white/10">Hành động</th>
                                <th className="p-4 border-b border-white/10">Chi tiết</th>
                                <th className="p-4 border-b border-white/10">Location</th>
                                <th className="p-4 border-b border-white/10">IP Address</th>
                                <th className="p-4 border-b border-white/10">Device</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="p-8 text-center text-[var(--muted)]">Đang tải nhật ký...</td>
                                </tr>
                            ) : filteredLogs.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="p-8 text-center text-[var(--muted)]">Không tìm thấy hoạt động nào.</td>
                                </tr>
                            ) : (
                                filteredLogs.slice(0, 100).map(log => (
                                    <tr key={log.id} className="hover:bg-white/5 transition-colors">
                                        <td className="p-4 text-sm text-[var(--muted)] whitespace-nowrap">
                                            {new Date(log.timestamp).toLocaleString("vi-VN")}
                                        </td>
                                        <td className="p-4 text-sm font-medium text-white">
                                            {log.userName}
                                        </td>
                                        <td className="p-4">
                                            <span className={`text-xs px-2 py-1 rounded font-bold ${log.action === "APPROVE" ? "bg-green-500/20 text-green-400" :
                                                log.action === "REJECT" ? "bg-red-500/20 text-red-400" :
                                                    log.action === "DELETE" ? "bg-red-500/10 text-red-300" :
                                                        "bg-blue-500/10 text-blue-300"
                                                }`}>
                                                {log.action}
                                            </span>
                                        </td>
                                        <td className="p-4 text-sm text-[var(--muted)] max-w-xs truncate" title={log.details}>
                                            {log.details}
                                        </td>
                                        <td className="p-4 text-xs text-[var(--muted)] font-mono">
                                            {log.location || "-"}
                                        </td>
                                        <td className="p-4 text-xs text-[var(--muted)] font-mono">
                                            {log.ip || "-"}
                                        </td>
                                        <td className="p-4 text-xs text-[var(--muted)] max-w-[150px] truncate" title={log.device}>
                                            {log.device || "-"}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
                {filteredLogs.length > 100 && (
                    <div className="p-4 text-center text-xs text-[var(--muted)]">
                        Đang hiển thị 100 giao dịch mới nhất (Tổng: {filteredLogs.length})
                    </div>
                )}
            </div>
        </div>
    );
}
