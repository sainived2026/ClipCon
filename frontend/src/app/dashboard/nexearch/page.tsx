"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Brain, Bot, Users, Activity, BarChart3,
  Zap, Settings, ArrowRight, Globe, RefreshCw,
  ChevronRight, AlertCircle, CheckCircle,
  MessageSquare, Cpu, Database
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";

/* ════════════════════════════════════════════════════════════
   NEXEARCH DASHBOARD — Main overview page
   ════════════════════════════════════════════════════════════ */

export default function NexearchDashboard() {
  const { isAdmin } = useAuth();
  const [nexearchStatus, setNexearchStatus] = useState<any>(null);
  const [arcStatus, setArcStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const [nxRes, arcRes] = await Promise.allSettled([
          fetch("/nexearch-proxy/health").then(r => r.json()),
          fetch("/arc-proxy/api/status").then(r => r.json()),
        ]);
        setNexearchStatus(nxRes.status === "fulfilled" ? nxRes.value : { status: "offline" });
        setArcStatus(arcRes.status === "fulfilled" ? arcRes.value : { status: "offline" });
      } catch {
        setNexearchStatus({ status: "offline" });
        setArcStatus({ status: "offline" });
      }
      setLoading(false);
    };
    fetchStatus();
    const interval = setInterval(fetchStatus, 15000);
    return () => clearInterval(interval);
  }, []);

  const isOnline = (s: any) => s && (s.status === "ok" || s.status === "online");

  return (
    <div style={{ padding: "24px 32px", background: "var(--cc-bg)", minHeight: "calc(100vh - 64px)", color: "var(--cc-text)" }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold" style={{ background: "linear-gradient(135deg, #FFC9B9, #D68C45)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
            ClipCon Intelligence
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--cc-text-muted)" }}>
            Self-evolving social media intelligence engine
          </p>
        </div>
        <button onClick={() => location.reload()} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-all hover:bg-white/5" style={{ border: "1px solid rgba(214,140,69,0.3)", color: "#FFC9B9" }}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Status Cards Row */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {[
          { title: "Nexearch Engine", port: 8002, status: nexearchStatus, icon: Brain, color: "#D68C45" },
          { title: "Arc Agent", port: 8003, status: arcStatus, icon: Bot, color: "#4C956C" },
          { title: "Agent Bridge", port: null, status: { status: isOnline(nexearchStatus) || isOnline(arcStatus) ? "ok" : "offline" }, icon: Zap, color: "var(--cc-warning)", builtIn: true },
        ].map((card: any) => (
          <div key={card.title} className="rounded-xl p-5" style={{ background: "var(--cc-bg-card)", border: "1px solid var(--cc-border)" }}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <card.icon size={20} style={{ color: card.color }} />
                <span className="text-sm font-semibold">{card.title}</span>
              </div>
              {card.builtIn ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider"
                  style={{ background: isOnline(card.status) ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)", color: isOnline(card.status) ? "var(--cc-success)" : "var(--cc-danger)" }}>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: isOnline(card.status) ? "var(--cc-success)" : "var(--cc-danger)" }} />
                  {loading ? "..." : isOnline(card.status) ? "ACTIVE" : "OFFLINE"}
                </span>
              ) : (
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider`}
                  style={{ background: isOnline(card.status) ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)", color: isOnline(card.status) ? "var(--cc-success)" : "var(--cc-danger)" }}>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: isOnline(card.status) ? "var(--cc-success)" : "var(--cc-danger)" }} />
                  {loading ? "..." : isOnline(card.status) ? "ONLINE" : "OFFLINE"}
                </span>
              )}
            </div>
            <div className="text-xs" style={{ color: "var(--cc-text-dim)" }}>
              {card.builtIn ? "Built-in HTTP · Nex ↔ Arc" : `Port ${card.port}`}
            </div>
            {card.status?.tool_count && (
              <div className="text-xs mt-1" style={{ color: "var(--cc-text-muted)" }}>
                {card.status.tool_count} tools · {Object.keys(card.status.tool_categories || {}).length} categories
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Navigation Cards */}
      <h2 className="text-lg font-semibold mb-4" style={{ color: "var(--cc-text)" }}>Quick Navigation</h2>
      <div className="grid grid-cols-2 gap-4">
        {[
          { title: "Universal Intelligence", desc: "Analyze global patterns across all 7 platforms & self-evolve", href: "/dashboard/nexearch/universal", icon: Globe, color: "#2C6E49", adminOnly: false },
          { title: "Client Intelligence", desc: "Per-client analysis, post tiering (S/A/B/C) & deep DNA evolution", href: "/dashboard/nexearch/client-intelligence", icon: BarChart3, color: "var(--cc-success)", adminOnly: false },
          { title: "Arc Agent Chat", desc: "Chat with Arc Agent — Nexearch's controller intelligence", href: "/dashboard/nexearch/arc", icon: MessageSquare, color: "#4C956C", adminOnly: false },
          { title: "Clients Management", desc: "Manage client social accounts and system credentials", href: "/dashboard/nexearch/clients", icon: Users, color: "#D68C45", adminOnly: false },
          { title: "Data Explorer", desc: "Browse raw scraped data, analysis results, published posts", href: "/dashboard/nexearch/data", icon: Database, color: "var(--cc-danger)", adminOnly: false },
          { title: "Admin Panel", desc: "Service management, restart services, system health", href: "/dashboard/nexearch/admin", icon: Settings, color: "var(--cc-warning)", adminOnly: true },
        ].filter(card => !card.adminOnly || isAdmin).map(card => (
          <Link key={card.title} href={card.href}>
            <div className="rounded-xl p-5 transition-all hover:bg-white/5 cursor-pointer group h-full"
              style={{ background: "var(--cc-bg-card)", border: "1px solid var(--cc-border)" }}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg" style={{ background: `${card.color}15` }}>
                    <card.icon size={20} style={{ color: card.color }} />
                  </div>
                  <div>
                    <div className="text-sm font-semibold" style={{ color: "var(--cc-text)" }}>{card.title}</div>
                    <div className="text-xs" style={{ color: "var(--cc-text-dim)" }}>{card.desc}</div>
                  </div>
                </div>
                <ChevronRight size={16} style={{ color: "var(--cc-text-dim)" }} className="group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Arc Agent Info */}
      {arcStatus && arcStatus.subsystems && (
        <div className="mt-8 rounded-xl p-6" style={{ background: "rgba(214,140,69,0.05)", border: "1px solid rgba(214,140,69,0.15)" }}>
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2" style={{ color: "#D68C45" }}>
            <Cpu size={16} /> Arc Agent Subsystems
          </h3>
          <div className="grid grid-cols-3 gap-3">
            {Object.entries(arcStatus.subsystems || {}).map(([key, val]) => (
              <div key={key} className="flex items-center gap-2 text-xs">
                {val ? <CheckCircle size={12} style={{ color: "var(--cc-success)" }} /> : <AlertCircle size={12} style={{ color: "var(--cc-danger)" }} />}
                <span style={{ color: val ? "var(--cc-text-muted)" : "var(--cc-danger)" }}>{key.replace(/_/g, " ")}</span>
              </div>
            ))}
          </div>
          {arcStatus.sub_agents > 0 && (
            <div className="mt-3 text-xs" style={{ color: "var(--cc-text-dim)" }}>
              {arcStatus.sub_agents} sub-agents · {arcStatus.tool_count} tools · {arcStatus.custom_tools} custom tools
            </div>
          )}
        </div>
      )}
    </div>
  );
}
