"use client";

import { useState, useEffect } from "react";
import { getProjects, createProject, getTransactions, deleteProject } from "@/lib/finance";
import { getUsers } from "@/lib/users"; // potentially unused if I remove it all, but checking if other things use it. Actually, I'll remove the import if I remove the usage.

import { Project, Transaction } from "@/types/finance";
import { UserProfile } from "@/types/user";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Users, Trash2 } from "lucide-react";

export default function ProjectsPage() {
    const [projects, setProjects] = useState<Project[]>([]);
    const router = useRouter();
    // users state removed
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [loading, setLoading] = useState(true);

    // Form
    const [name, setName] = useState("");
    const [desc, setDesc] = useState("");
    const [status, setStatus] = useState<Project["status"]>("ACTIVE");

    // selectedMembers state removed

    const fetchData = async () => {
        setLoading(true);
        try {
            const [projs, txs] = await Promise.all([
                getProjects(),
                getTransactions()
            ]);

            // Calculate totals for each project
            const projectsWithStats = projs.map(p => {
                const projectTxs = txs.filter((t: any) => t.projectId === p.id && t.status === "APPROVED");
                const revenue = projectTxs.filter((t: any) => t.type === "IN").reduce((sum: number, t: any) => sum + t.amount, 0);
                const expense = projectTxs.filter((t: any) => t.type === "OUT").reduce((sum: number, t: any) => sum + t.amount, 0);
                return { ...p, totalRevenue: revenue, totalExpense: expense };
            });

            setProjects(projectsWithStats);
            // setUsers removed
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await createProject({
                name,
                description: desc,
                status,
                totalRevenue: 0,
                totalExpense: 0,
                memberIds: [],
                createdAt: Date.now()
            });
            setIsModalOpen(false);
            setName("");
            setDesc("");
            // setSelectedMembers removed
            fetchData();
        } catch (error) {
            console.error(error);
        }
    };



    const handleDelete = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!confirm("Bạn có chắc chắn muốn xóa dự án này?")) return;
        try {
            await deleteProject(id);
            setProjects(prev => prev.filter(p => p.id !== id));
        } catch (error) {
            console.error("Delete failed", error);
            alert("Xóa thất bại");
        }
    };





    return (
        <div className="space-y-8">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-white">Projects</h1>
                    <p className="text-[var(--muted)]">Manage active projects and P&L</p>
                </div>
                <div className="flex gap-4">
                    <button
                        onClick={() => setIsModalOpen(true)}
                        className="glass-button px-6 py-3 rounded-xl font-medium"
                    >
                        + New Project
                    </button>
                </div>
            </div>

            <div className="glass-card rounded-2xl overflow-hidden border border-white/5">
                <table className="w-full text-left text-sm">
                    <thead className="bg-[#1a1a1a] text-[var(--muted)] uppercase text-xs font-semibold tracking-wider">
                        <tr>
                            <th className="p-4 border-b border-white/10">Project Name</th>
                            <th className="p-4 border-b border-white/10">Members</th>
                            <th className="p-4 border-b border-white/10 text-right">Revenue</th>
                            <th className="p-4 border-b border-white/10 text-right">Expense</th>
                            <th className="p-4 border-b border-white/10 text-center">Status</th>
                            <th className="p-4 border-b border-white/10 text-right">Profit</th>
                            <th className="p-4 border-b border-white/10 text-right w-16">Action</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {projects.map((project) => (
                            <tr
                                key={project.id}
                                className="hover:bg-white/5 transition-colors group cursor-pointer"
                                onClick={() => router.push(`/finance/projects/${project.id}`)}
                            >
                                <td className="p-4 font-medium text-white">
                                    <div
                                        onClick={() => router.push(`/finance/projects/${project.id}`)}
                                        className="hover:text-blue-400 block cursor-pointer"
                                    >
                                        {project.name}
                                        <div className="text-xs text-[var(--muted)] font-normal line-clamp-1 max-w-[200px] mt-0.5">
                                            {project.description || "No description"}
                                        </div>
                                    </div>
                                </td>
                                <td className="p-4">
                                    <div className="flex items-center gap-1 text-[var(--muted)]">
                                        <Users size={14} />
                                        <span>{project.memberIds?.length || 0}</span>
                                    </div>
                                </td>
                                <td className="p-4 text-right font-medium text-green-400">
                                    ${project.totalRevenue.toLocaleString()}
                                </td>
                                <td className="p-4 text-right font-medium text-red-400">
                                    ${project.totalExpense.toLocaleString()}
                                </td>
                                <td className="p-4 text-center">
                                    <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded ${project.status === "ACTIVE" ? "bg-green-500/10 text-green-500" :
                                        project.status === "COMPLETED" ? "bg-blue-500/10 text-blue-500" :
                                            "bg-gray-500/10 text-gray-500"
                                        }`}>
                                        {project.status === "ACTIVE" ? "Doing" : project.status}
                                    </span>
                                </td>

                                <td className="p-4 text-right font-bold text-white">
                                    ${(project.totalRevenue - project.totalExpense).toLocaleString()}
                                </td>
                                <td className="p-4 text-right">
                                    <button
                                        onClick={(e) => handleDelete(project.id, e)}
                                        className="text-red-500 hover:bg-red-500/10 p-2 rounded-lg transition-colors"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {projects.length === 0 && !loading && (
                            <tr><td colSpan={7} className="p-8 text-center text-[var(--muted)]">No projects found.</td></tr>
                        )}
                    </tbody>
                </table>
            </div>

            {
                isModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                        <div className="glass-card w-full max-w-md p-6 rounded-2xl relative max-h-[90vh] overflow-y-auto">
                            <button onClick={() => setIsModalOpen(false)} className="absolute top-4 right-4 text-[var(--muted)]">✕</button>
                            <h2 className="text-2xl font-bold mb-6">Create Project</h2>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-[var(--muted)] mb-1">Project Name</label>
                                    <input value={name} onChange={e => setName(e.target.value)} className="glass-input w-full p-2 rounded-lg" required />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-[var(--muted)] mb-1">Description</label>
                                    <textarea value={desc} onChange={e => setDesc(e.target.value)} className="glass-input w-full p-2 rounded-lg" rows={3} />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-[var(--muted)] mb-1">Status</label>
                                    <select value={status} onChange={e => setStatus(e.target.value as any)} className="glass-input w-full p-2 rounded-lg">
                                        <option value="ACTIVE">Active</option>
                                        <option value="PAUSED">Paused</option>
                                        <option value="COMPLETED">Completed</option>
                                    </select>
                                </div>



                                <button type="submit" className="glass-button w-full p-3 rounded-xl font-bold mt-4">Create Project</button>
                            </form>
                        </div>
                    </div>
                )
            }
        </div >
    );
}
