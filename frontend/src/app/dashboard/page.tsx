"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { projectsAPI } from "@/lib/api";
import { useLiveProjects } from "@/hooks/use-live-projects";
import {
    FolderOpen, Upload, Clock, CheckCircle2, AlertCircle,
    Loader2, Film, Sparkles, ArrowRight, Plus, Trash2, TrendingUp
} from "lucide-react";

const statusConfig: Record<string, { color: string; bg: string; icon: any; label: string }> = {
    UPLOADED:         { color: "#D68C45",  bg: "rgba(214,140,69,0.10)",  icon: Upload,       label: "Uploaded"     },
    TRANSCRIBING:     { color: "#FFC9B9",  bg: "rgba(255,201,185,0.10)", icon: Loader2,      label: "Transcribing" },
    ANALYZING:        { color: "#4C956C",  bg: "rgba(76,149,108,0.10)",  icon: Sparkles,     label: "Analyzing"    },
    GENERATING_CLIPS: { color: "#D68C45",  bg: "rgba(214,140,69,0.10)",  icon: Film,         label: "Generating"   },
    COMPLETED:        { color: "#4C956C",  bg: "rgba(76,149,108,0.10)",  icon: CheckCircle2, label: "Completed"    },
    FAILED:           { color: "#C74B50",  bg: "rgba(199,75,80,0.10)",   icon: AlertCircle,  label: "Failed"       },
};

export default function DashboardPage() {
    const { projects, setProjects, loading } = useLiveProjects({ intervalMs: 2000 });

    const activeProjects    = projects.filter(p => !["COMPLETED", "FAILED"].includes(p.status));
    const completedProjects = projects.filter(p => p.status === "COMPLETED");

    const handleDelete = async (e: React.MouseEvent, projectId: string) => {
        e.preventDefault();
        e.stopPropagation();
        if (!confirm("Are you sure you want to delete this project?")) return;
        try {
            await projectsAPI.delete(projectId);
            setProjects(prev => prev.filter(p => p.id !== projectId));
        } catch (err) {
            console.error("Failed to delete project:", err);
            alert("Failed to delete project");
        }
    };

    const statCards = [
        { label: "Total Projects", value: projects.length, icon: FolderOpen, color: "#D68C45", glow: "rgba(214,140,69,0.12)" },
        { label: "Processing",     value: activeProjects.length, icon: Clock,   color: "#FFC9B9", glow: "rgba(255,201,185,0.10)" },
        { label: "Completed",      value: completedProjects.length, icon: CheckCircle2, color: "#4C956C", glow: "rgba(76,149,108,0.12)" },
    ];

    return (
        <div>
            {/* Header */}
            <div className="mb-8">
                <h1 className="text-2xl font-bold tracking-tight" style={{ color: "var(--cc-text)" }}>
                    Dashboard
                </h1>
                <p className="text-sm mt-1" style={{ color: "var(--cc-text-muted)" }}>
                    Overview of your clipping projects
                </p>
            </div>

            {/* Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                {statCards.map((card, i) => (
                    <motion.div
                        key={card.label}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.07, duration: 0.4 }}
                        className="p-5 rounded-xl"
                        style={{
                            background: "var(--cc-bg-card)",
                            border: "1px solid var(--cc-border)",
                            boxShadow: `0 0 30px ${card.glow}`,
                        }}
                    >
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-xs font-medium uppercase tracking-widest mb-2" style={{ color: "var(--cc-text-dim)" }}>
                                    {card.label}
                                </p>
                                <p className="text-3xl font-bold" style={{ color: "var(--cc-text)" }}>
                                    {card.value}
                                </p>
                            </div>
                            <div
                                className="w-11 h-11 rounded-xl flex items-center justify-center"
                                style={{ background: `${card.color}14`, border: `1px solid ${card.color}22` }}
                            >
                                <card.icon className="w-5 h-5" style={{ color: card.color }} />
                            </div>
                        </div>
                    </motion.div>
                ))}
            </div>

            {/* Projects list */}
            {loading ? (
                <div className="flex items-center justify-center py-20">
                    <Loader2 className="w-6 h-6 animate-spin" style={{ color: "var(--cc-copper)" }} />
                </div>
            ) : projects.length === 0 ? (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-center py-20 rounded-2xl"
                    style={{ background: "var(--cc-bg-card)", border: "1px solid var(--cc-border)" }}
                >
                    <div
                        className="w-16 h-16 rounded-2xl mx-auto mb-5 flex items-center justify-center"
                        style={{ background: "rgba(214,140,69,0.08)", border: "1px solid rgba(214,140,69,0.15)" }}
                    >
                        <Film className="w-8 h-8" style={{ color: "var(--cc-copper)" }} />
                    </div>
                    <h3 className="text-lg font-semibold mb-2" style={{ color: "var(--cc-text)" }}>No projects yet</h3>
                    <p className="text-sm mb-7" style={{ color: "var(--cc-text-muted)" }}>
                        Upload a video to start generating viral clips
                    </p>
                    <Link
                        href="/dashboard/upload"
                        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all"
                        style={{
                            background: "linear-gradient(135deg, #2C6E49, #4C956C)",
                            color: "var(--cc-cream)",
                            boxShadow: "0 0 20px rgba(76,149,108,0.25)",
                        }}
                    >
                        <Plus className="w-4 h-4" /> Upload Video
                    </Link>
                </motion.div>
            ) : (
                <div className="space-y-2">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--cc-text-dim)" }}>
                            Recent Projects
                        </h2>
                        <Link
                            href="/dashboard/projects"
                            className="text-xs font-medium flex items-center gap-1 transition-colors"
                            style={{ color: "var(--cc-copper)" }}
                        >
                            View all <ArrowRight className="w-3 h-3" />
                        </Link>
                    </div>
                    {projects.slice(0, 8).map((project, i) => {
                        const cfg = statusConfig[project.status] || statusConfig.UPLOADED;
                        const StatusIcon = cfg.icon;
                        return (
                            <motion.div
                                key={project.id}
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: i * 0.04 }}
                                className="flex items-center gap-2 group"
                            >
                                <Link
                                    href={`/dashboard/projects/${project.id}`}
                                    className="flex-1 flex items-center justify-between p-4 rounded-xl transition-all"
                                    style={{
                                        background: "var(--cc-bg-card)",
                                        border: "1px solid var(--cc-border)",
                                    }}
                                    onMouseEnter={e => {
                                        (e.currentTarget as HTMLElement).style.borderColor = "rgba(214,140,69,0.2)";
                                        (e.currentTarget as HTMLElement).style.background = "var(--cc-bg-elevated)";
                                    }}
                                    onMouseLeave={e => {
                                        (e.currentTarget as HTMLElement).style.borderColor = "var(--cc-border)";
                                        (e.currentTarget as HTMLElement).style.background = "var(--cc-bg-card)";
                                    }}
                                >
                                    <div className="flex items-center gap-3">
                                        <div
                                            className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                                            style={{ background: "var(--cc-bg-elevated)", border: "1px solid var(--cc-border)" }}
                                        >
                                            <Film className="w-4 h-4" style={{ color: "var(--cc-copper)" }} />
                                        </div>
                                        <div>
                                            <h3 className="text-sm font-semibold" style={{ color: "var(--cc-text)" }}>
                                                {project.title}
                                            </h3>
                                            <div className="flex items-center gap-2 mt-0.5">
                                                <StatusIcon
                                                    className={`w-3 h-3 ${["TRANSCRIBING","ANALYZING","GENERATING_CLIPS"].includes(project.status) ? "animate-spin" : ""}`}
                                                    style={{ color: cfg.color }}
                                                />
                                                <span className="text-xs font-medium" style={{ color: cfg.color }}>
                                                    {cfg.label}
                                                </span>
                                                {project.progress > 0 && project.progress < 100 && (
                                                    <span className="text-xs" style={{ color: "var(--cc-text-dim)" }}>
                                                        {project.progress}%
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    <ArrowRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "var(--cc-copper)" }} />
                                </Link>
                                <button
                                    onClick={(e) => handleDelete(e, project.id)}
                                    className="flex items-center justify-center p-3 rounded-xl transition-all"
                                    style={{
                                        background: "var(--cc-bg-card)",
                                        border: "1px solid var(--cc-border)",
                                        color: "var(--cc-text-dim)",
                                    }}
                                    onMouseEnter={e => {
                                        (e.currentTarget as HTMLElement).style.color = "#C74B50";
                                        (e.currentTarget as HTMLElement).style.borderColor = "rgba(199,75,80,0.2)";
                                        (e.currentTarget as HTMLElement).style.background = "rgba(199,75,80,0.06)";
                                    }}
                                    onMouseLeave={e => {
                                        (e.currentTarget as HTMLElement).style.color = "var(--cc-text-dim)";
                                        (e.currentTarget as HTMLElement).style.borderColor = "var(--cc-border)";
                                        (e.currentTarget as HTMLElement).style.background = "var(--cc-bg-card)";
                                    }}
                                    title="Delete Project"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </motion.div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
