"use client";

import { useEffect, useState } from "react";
import { getUsers } from "@/lib/users";
import { UserProfile } from "@/types/user";
import { useRouter } from "next/navigation";
import { getUserRole } from "@/lib/permissions";

const ITEMS_PER_PAGE = 10;

export default function UsersPage() {
    const [users, setUsers] = useState<UserProfile[]>([]);
    const [filteredUsers, setFilteredUsers] = useState<UserProfile[]>([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [search, setSearch] = useState("");
    const [positionFilter, setPositionFilter] = useState("");
    const [positions, setPositions] = useState<string[]>([]);

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);

    const router = useRouter();

    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const data = await getUsers();
                setUsers(data);
                setFilteredUsers(data);

                // Extract unique positions from employment info
                const uniquePositions = Array.from(new Set(
                    data.map(u => u.employment?.position).filter(Boolean) as string[]
                ));
                setPositions(uniquePositions);
            } catch (error) {
                console.error("Failed to fetch users", error);
            } finally {
                setLoading(false);
            }
        };

        fetchUsers();
    }, []);

    useEffect(() => {
        let result = users;

        // Search Logic (Name or Email)
        if (search) {
            const lowerSearch = search.toLowerCase();
            result = result.filter(u =>
                (u.employment?.fullName?.toLowerCase() || u.displayName?.toLowerCase() || "").includes(lowerSearch) ||
                (u.email?.toLowerCase() || "").includes(lowerSearch)
            );
        }

        // Position Filter
        if (positionFilter) {
            result = result.filter(u => u.employment?.position === positionFilter);
        }

        setFilteredUsers(result);
        setCurrentPage(1); // Reset to page 1 on filter
    }, [search, positionFilter, users]);

    // Pagination Logic
    const totalPages = Math.ceil(filteredUsers.length / ITEMS_PER_PAGE);
    const paginatedUsers = filteredUsers.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );

    const handleRowClick = (userId: string) => {
        router.push(`/finance/users/${userId}`);
    };

    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-3xl font-bold text-white">User Directory</h1>
                <p className="text-[var(--muted)]">Manage and view employee transaction history</p>
            </div>

            {/* Filters */}
            <div className="flex flex-col md:flex-row gap-4">
                <input
                    type="text"
                    placeholder="Search by name or email..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="glass-input flex-1 p-3 rounded-xl"
                />
                <select
                    value={positionFilter}
                    onChange={(e) => setPositionFilter(e.target.value)}
                    className="glass-input md:w-64 p-3 rounded-xl"
                >
                    <option value="">All Positions</option>
                    {positions.map(p => (
                        <option key={p} value={p}>{p}</option>
                    ))}
                </select>
            </div>

            <div className="glass-card rounded-xl overflow-hidden border border-white/5">
                <table className="w-full text-left text-sm">
                    <thead className="bg-[#1a1a1a] text-[var(--muted)] uppercase text-xs font-semibold tracking-wider">
                        <tr>
                            <th className="p-4 border-b border-white/10">Name</th>
                            <th className="p-4 border-b border-white/10">Email</th>
                            <th className="p-4 border-b border-white/10">Position</th>
                            <th className="p-4 border-b border-white/10">System Role</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {paginatedUsers.map((user) => {
                            // Display Logic: Prefer employment info, fallback to profile info
                            const displayName = user.employment?.fullName || user.displayName || "Unknown";
                            const position = user.employment?.position || user.position || "-";
                            const role = getUserRole({ ...user, position }); // Pass computed position to role helper

                            return (
                                <tr
                                    key={user.uid}
                                    onClick={() => handleRowClick(user.uid)}
                                    className="hover:bg-[var(--card-hover)] transition-colors cursor-pointer"
                                >
                                    <td className="p-4 font-medium text-white">{displayName}</td>
                                    <td className="p-4 text-[var(--muted)]">{user.email}</td>
                                    <td className="p-4">{position}</td>
                                    <td className="p-4">
                                        <span className={`px-2 py-1 rounded text-xs font-medium bg-blue-500/20 text-blue-300`}>
                                            {role}
                                        </span>
                                    </td>
                                </tr>
                            );
                        })}
                        {!loading && filteredUsers.length === 0 && (
                            <tr>
                                <td colSpan={4} className="p-8 text-center text-[var(--muted)]">
                                    No users found matching your criteria.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>

                {/* Pagination Controls */}
                {totalPages > 1 && (
                    <div className="flex justify-center items-center p-4 gap-4 border-t border-[var(--card-border)]">
                        <button
                            disabled={currentPage === 1}
                            onClick={() => setCurrentPage(prev => prev - 1)}
                            className="glass-button px-4 py-2 rounded-lg disabled:opacity-50"
                        >
                            Previous
                        </button>
                        <span className="text-[var(--muted)]">
                            Page {currentPage} of {totalPages}
                        </span>
                        <button
                            disabled={currentPage === totalPages}
                            onClick={() => setCurrentPage(prev => prev + 1)}
                            className="glass-button px-4 py-2 rounded-lg disabled:opacity-50"
                        >
                            Next
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
