"use client";

import { useState, useEffect, useMemo } from "react";
import { db } from "@/lib/firebase";
import { collection, query, orderBy, getDocs } from "firebase/firestore";
import { ActivityLog } from "@/types/finance";
import { ChevronLeft, ChevronRight } from "lucide-react";

const ITEMS_PER_PAGE = 20;

export default function LogsPage() {
    const [logs, setLogs] = useState<ActivityLog[]>([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [filterAction, setFilterAction] = useState("");
    const [filterUser, setFilterUser] = useState("");
    const [filterDate, setFilterDate] = useState("");
    
    // Pagination
    const [currentPage, setCurrentPage] = useState(1);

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
    const filteredLogs = useMemo(() => {
        return logs.filter(log => {
            if (filterAction && log.action !== filterAction) return false;
            if (filterUser && !log.userName.toLowerCase().includes(filterUser.toLowerCase())) return false;
            if (filterDate) {
                const logDate = new Date(log.timestamp).toISOString().split('T')[0];
                if (logDate !== filterDate) return false;
            }
            return true;
        });
    }, [logs, filterAction, filterUser, filterDate]);

    // Pagination
    const totalPages = Math.ceil(filteredLogs.length / ITEMS_PER_PAGE);
    const paginatedLogs = useMemo(() => {
        const start = (currentPage - 1) * ITEMS_PER_PAGE;
        return filteredLogs.slice(start, start + ITEMS_PER_PAGE);
    }, [filteredLogs, currentPage]);

    // Reset page when filter changes
    useEffect(() => {
        setCurrentPage(1);
    }, [filterAction, filterUser, filterDate]);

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
                                    <td colSpan={7} className="p-8 text-center text-[var(--muted)]">Đang tải nhật ký...</td>
                                </tr>
                            ) : paginatedLogs.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="p-8 text-center text-[var(--muted)]">Không tìm thấy hoạt động nào.</td>
                                </tr>
                            ) : (
                                paginatedLogs.map(log => (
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
                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="flex items-center justify-between p-4 border-t border-white/10">
                        <div className="text-sm text-[var(--muted)]">
                            Hiển thị {(currentPage - 1) * ITEMS_PER_PAGE + 1} - {Math.min(currentPage * ITEMS_PER_PAGE, filteredLogs.length)} / {filteredLogs.length} bản ghi
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                disabled={currentPage === 1}
                                className="p-2 rounded-lg hover:bg-white/5 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <ChevronLeft size={18} />
                            </button>
                            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                                let pageNum;
                                if (totalPages <= 5) {
                                    pageNum = i + 1;
                                } else if (currentPage <= 3) {
                                    pageNum = i + 1;
                                } else if (currentPage >= totalPages - 2) {
                                    pageNum = totalPages - 4 + i;
                                } else {
                                    pageNum = currentPage - 2 + i;
                                }
                                return (
                                    <button
                                        key={pageNum}
                                        onClick={() => setCurrentPage(pageNum)}
                                        className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${
                                            currentPage === pageNum 
                                                ? "bg-blue-500 text-white" 
                                                : "hover:bg-white/5 text-[var(--muted)]"
                                        }`}
                                    >
                                        {pageNum}
                                    </button>
                                );
                            })}
                            <button
                                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                disabled={currentPage === totalPages}
                                className="p-2 rounded-lg hover:bg-white/5 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <ChevronRight size={18} />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
