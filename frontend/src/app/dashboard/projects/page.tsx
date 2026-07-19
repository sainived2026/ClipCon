"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { projectsAPI } from "@/lib/api";
import { useLiveProjects } from "@/hooks/use-live-projects";
import {
    Film, ArrowRight, Loader2, CheckCircle2,
    AlertCircle, Upload, Sparkles, Clock, Plus, Trash2
} from "lucide-react";

const statusConfig: Record<string, { hex: string; bg: string; icon: any; label: string }> = {
    UPLOADED:         { hex: "#D68C45",  bg: "rgba(214,140,69,0.10)",  icon: Upload,       label: "Uploaded"     },
    TRANSCRIBING:     { hex: "#FFC9B9",  bg: "rgba(255,201,185,0.10)", icon: Clock,        label: "Transcribing" },
    ANALYZING:        { hex: "#4C956C",  bg: "rgba(76,149,108,0.10)",  icon: Sparkles,     label: "Analyzing"    },
    GENERATING_CLIPS: { hex: "#D68C45",  bg: "rgba(214,140,69,0.10)",  icon: Film,         label: "Generating"   },
    COMPLETED:        { hex: "#4C956C",  bg: "rgba(76,149,108,0.10)",  icon: CheckCircle2, label: "Completed"    },
    FAILED:           { hex: "#C74B50",  bg: "rgba(199,75,80,0.10)",   icon: AlertCircle,  label: "Failed"       },
};

export default function ProjectsPage() {
    const { projects, setProjects, loading } = useLiveProjects({ intervalMs: 2000 });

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

    if (loading) return (
        <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 animate-spin" style={{ color: "var(--cc-copper)" }} />
        </div>
    );

    return (
        <div>
            {/* Header */}
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h1 className="text-2xl font-bold" style={{ color: "var(--cc-text)" }}>Projects</h1>
                    <p className="text-sm mt-1" style={{ color: "var(--cc-text-muted)" }}>
                        {projects.length} project{projects.length !== 1 ? "s" : ""}
                    </p>
                </div>
                <Link
                    href="/dashboard/upload"
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all"
                    style={{
                        background: "linear-gradient(135deg, #2C6E49, #4C956C)",
                        color: "var(--cc-cream)",
                        boxShadow: "0 0 16px rgba(76,149,108,0.25)",
                    }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.boxShadow = "0 0 28px rgba(76,149,108,0.4)"; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.boxShadow = "0 0 16px rgba(76,149,108,0.25)"; }}
                >
                    <Plus className="w-4 h-4" /> New Project
                </Link>
            </div>

            {projects.length === 0 ? (
                <div
                    className="text-center py-20 rounded-2xl"
                    style={{ background: "var(--cc-bg-card)", border: "1px solid var(--cc-border)" }}
                >
                    <div
                        className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center"
                        style={{ background: "rgba(214,140,69,0.08)", border: "1px solid rgba(214,140,69,0.15)" }}
                    >
                        <Film className="w-7 h-7" style={{ color: "var(--cc-copper)" }} />
                    </div>
                    <h3 className="text-lg font-semibold mb-2" style={{ color: "var(--cc-text)" }}>No projects yet</h3>
                    <p className="text-sm mb-6" style={{ color: "var(--cc-text-muted)" }}>Create your first project to get started</p>
                    <Link
                        href="/dashboard/upload"
                        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl font-semibold text-sm"
                        style={{ background: "linear-gradient(135deg, #2C6E49, #4C956C)", color: "var(--cc-cream)" }}
                    >
                        <Plus className="w-4 h-4" /> Upload Video
                    </Link>
                </div>
            ) : (
                <div className="grid gap-3">
                    {projects.map((project, i) => {
                        const cfg = statusConfig[project.status] || statusConfig.UPLOADED;
                        const StatusIcon = cfg.icon;
                        const isSpinning = ["TRANSCRIBING", "ANALYZING", "GENERATING_CLIPS"].includes(project.status);
                        return (
                            <motion.div
                                key={project.id}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: i * 0.05 }}
                                className="flex items-center gap-2 group"
                            >
                                <Link
                                    href={`/dashboard/projects/${project.id}`}
                                    className="flex-1 flex items-center justify-between p-5 rounded-xl transition-all"
                                    style={{ background: "var(--cc-bg-card)", border: "1px solid var(--cc-border)" }}
                                    onMouseEnter={e => {
                                        (e.currentTarget as HTMLElement).style.borderColor = "rgba(214,140,69,0.2)";
                                        (e.currentTarget as HTMLElement).style.background = "var(--cc-bg-elevated)";
                                    }}
                                    onMouseLeave={e => {
                                        (e.currentTarget as HTMLElement).style.borderColor = "var(--cc-border)";
                                        (e.currentTarget as HTMLElement).style.background = "var(--cc-bg-card)";
                                    }}
                                >
                                    <div className="flex items-center gap-4">
                                        <div
                                            className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
                                            style={{ background: "var(--cc-bg-elevated)", border: "1px solid var(--cc-border)" }}
                                        >
                                            <Film className="w-6 h-6" style={{ color: "var(--cc-copper)" }} />
                                        </div>
                                        <div>
                                            <h3 className="font-semibold" style={{ color: "var(--cc-text)" }}>
                                                {project.title}
                                            </h3>
                                            <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                                                <span
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold"
                                                    style={{ color: cfg.hex, background: cfg.bg }}
                                                >
                                                    <StatusIcon className={`w-3 h-3 ${isSpinning ? "animate-spin" : ""}`} />
                                                    {cfg.label}
                                                </span>
                                                {project.progress > 0 && project.progress < 100 && (
                                                    <div className="flex items-center gap-2">
                                                        <div
                                                            className="w-24 h-1.5 rounded-full overflow-hidden"
                                                            style={{ background: "var(--cc-bg)" }}
                                                        >
                                                            <div
                                                                className="h-full rounded-full transition-all"
                                                                style={{
                                                                    width: `${project.progress}%`,
                                                                    background: "linear-gradient(90deg, #2C6E49, #D68C45)"
                                                                }}
                                                            />
                                                        </div>
                                                        <span className="text-xs" style={{ color: "var(--cc-text-dim)" }}>
                                                            {project.progress}%
                                                        </span>
                                                    </div>
                                                )}
                                                <span className="text-xs" style={{ color: "var(--cc-text-dim)" }}>
                                                    {new Date(project.created_at).toLocaleDateString()}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    <ArrowRight
                                        className="w-5 h-5 transition-colors shrink-0"
                                        style={{ color: "var(--cc-text-dim)" }}
                                    />
                                </Link>
                                <button
                                    onClick={(e) => handleDelete(e, project.id)}
                                    className="flex items-center justify-center p-4 rounded-xl transition-all"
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
                                    <Trash2 className="w-5 h-5" />
                                </button>
                            </motion.div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
