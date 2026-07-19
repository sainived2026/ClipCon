"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
    Play, LayoutDashboard, FolderOpen, Upload, Settings,
    Shield, LogOut, ChevronLeft, Menu, Brain, Cpu, Bell, X, Terminal, Loader2
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";

const publicNavItems = [
    { icon: LayoutDashboard, label: "Dashboard", href: "/dashboard" },
    { icon: FolderOpen, label: "Projects", href: "/dashboard/projects" },
    { icon: Upload, label: "Upload", href: "/dashboard/upload" },
    { icon: Brain, label: "Nex Agent", href: "/dashboard/nex" },
    { icon: Cpu, label: "Nexearch", href: "/dashboard/nexearch" },
    { icon: Settings, label: "Settings", href: "/dashboard/settings" },
];

const adminNavItems = [
    { icon: Terminal, label: "Agent Monitor", href: "/dashboard/agent-monitor" },
    { icon: Shield, label: "Admin Panel", href: "/dashboard/admin" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const pathname = usePathname();
    const { user, isAdmin, isLoading, isAuthenticated, logout } = useAuth();
    const [collapsed, setCollapsed] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [unreadNotifCount, setUnreadNotifCount] = useState(0);
    const [toasts, setToasts] = useState<any[]>([]);
    const lastNotifIdsRef = useRef<Set<string>>(new Set());

    // ── Auth guard ─────────────────────────────────────────────
    useEffect(() => {
        if (isLoading) return;
        if (!isAuthenticated) {
            router.replace("/login");
            return;
        }
        // Guard strictly admin-only pages
        const isProtected =
            pathname.startsWith("/dashboard/admin") ||
            pathname.startsWith("/dashboard/agent-monitor") ||
            pathname === "/dashboard/nexearch/admin" ||
            pathname.startsWith("/dashboard/nexearch/admin/");
        if (isProtected && !isAdmin) {
            router.replace("/dashboard");
        }
    }, [isLoading, isAuthenticated, isAdmin, pathname, router]);

    /* ── Notification polling ─────────────────────────────────── */
    const pollNotifications = useCallback(async () => {
        if (!isAuthenticated) return;
        try {
            const res = await fetch("/nex-proxy/api/nex/notifications?unread_only=true");
            if (!res.ok) return;
            const data = await res.json();
            const notifs = data.notifications || [];
            setUnreadNotifCount(notifs.length);

            for (const n of notifs) {
                if (!lastNotifIdsRef.current.has(n.id)) {
                    lastNotifIdsRef.current.add(n.id);
                    setToasts(prev => [...prev, { ...n, toastId: Date.now() + Math.random() }]);
                    setTimeout(() => {
                        setToasts(prev => prev.filter(t => t.id !== n.id));
                    }, 8000);
                }
            }
        } catch { /* Nex Agent might not be running */ }
    }, [isAuthenticated]);

    useEffect(() => {
        pollNotifications();
        const interval = setInterval(pollNotifications, 10000);
        return () => clearInterval(interval);
    }, [pollNotifications]);

    /* Auto-mark notifications as read when user opens Nex Agent tab */
    useEffect(() => {
        if (pathname.startsWith("/dashboard/nex") && !pathname.startsWith("/dashboard/nexearch") && unreadNotifCount > 0) {
            fetch("/nex-proxy/api/nex/notifications/read-all", { method: "PATCH" })
                .then(res => { if (res.ok) setUnreadNotifCount(0); })
                .catch(() => {});
        }
    }, [pathname, unreadNotifCount]);

    const dismissToast = (toastId: number) => {
        setToasts(prev => prev.filter(t => t.toastId !== toastId));
    };

    const markNotifRead = async (notifId: string) => {
        try {
            await fetch(`/nex-proxy/api/nex/notifications/${notifId}/read`, { method: "PATCH" });
            setUnreadNotifCount(prev => Math.max(0, prev - 1));
        } catch { }
    };

    // ── Loading state — show spinner while auth resolves ────────
    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--cc-bg)" }}>
                <div className="flex flex-col items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "linear-gradient(135deg, #2C6E49, #4C956C)", boxShadow: "0 0 24px rgba(76,149,108,0.4)" }}>
                        <Play className="w-5 h-5 text-white fill-white" />
                    </div>
                    <Loader2 className="w-5 h-5 animate-spin" style={{ color: "var(--cc-copper)" }} />
                    <p className="text-sm" style={{ color: "var(--cc-text-muted)" }}>Verifying session…</p>
                </div>
            </div>
        );
    }

    // ── Not authenticated — show redirecting state ──────────────
    if (!isAuthenticated) {
        return (
            <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--cc-bg)" }}>
                <div className="flex flex-col items-center gap-4">
                    <Loader2 className="w-5 h-5 animate-spin" style={{ color: "var(--cc-copper)" }} />
                    <p className="text-sm" style={{ color: "var(--cc-text-muted)" }}>Redirecting to login…</p>
                </div>
            </div>
        );
    }

    const navItems = isAdmin ? [...publicNavItems, ...adminNavItems] : publicNavItems;

    return (
        <div className="min-h-screen flex" style={{ background: "var(--cc-bg)" }}>
            {/* ── Sidebar ──────────────────────────────────────────── */}
            <aside
                className={`
                  fixed md:sticky top-0 z-40 h-screen flex flex-col shrink-0
                  transition-all duration-300 ease-in-out
                  ${collapsed ? "w-[68px]" : "w-[240px]"}
                  ${mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}
                `}
                style={{
                    background: "linear-gradient(180deg, #141A16 0%, #101610 100%)",
                    borderRight: "1px solid var(--cc-border)",
                }}
            >
                {/* Logo */}
                <div
                    className="h-16 flex items-center justify-between px-4 shrink-0"
                    style={{ borderBottom: "1px solid var(--cc-border)" }}
                >
                    <Link href="/dashboard" className="flex items-center overflow-hidden min-w-0">
                        {collapsed ? (
                            <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 overflow-hidden">
                                <Image
                                    src="/brand/clipcon-logo-mark.png"
                                    alt="ClipCon"
                                    width={32}
                                    height={32}
                                    className="object-contain w-8 h-8"
                                />
                            </div>
                        ) : (
                            <div className="bg-white rounded-xl px-3 py-1.5 flex items-center justify-center shrink-0">
                                <Image
                                    src="/brand/clipcon-full-logo.png"
                                    alt="ClipCon"
                                    width={120}
                                    height={36}
                                    className="object-contain h-6 w-auto"
                                />
                            </div>
                        )}
                    </Link>
                    <button
                        onClick={() => setCollapsed(!collapsed)}
                        className="hidden md:flex w-6 h-6 items-center justify-center rounded-md transition-all shrink-0"
                        style={{ color: "var(--cc-text-dim)" }}
                        onMouseEnter={e => (e.currentTarget.style.background = "rgba(214,140,69,0.08)")}
                        onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                    >
                        <ChevronLeft className={`w-4 h-4 transition-transform ${collapsed ? "rotate-180" : ""}`} />
                    </button>
                </div>

                {/* Navigation */}
                <nav className="flex-1 py-4 px-2.5 space-y-0.5 overflow-y-auto">
                    {navItems.map((item) => {
                        const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href + "/"));
                        const isFirstAdmin = isAdmin && item === adminNavItems[0];
                        return (
                            <div key={item.href}>
                                {isFirstAdmin && (
                                    <div
                                        className="my-3 mx-1.5"
                                        style={{ borderTop: "1px solid var(--cc-border)", opacity: 0.6 }}
                                    />
                                )}
                                <Link
                                    href={item.href}
                                    onClick={() => setMobileOpen(false)}
                                    className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all relative group"
                                    style={isActive ? {
                                        background: "rgba(214, 140, 69, 0.08)",
                                        color: "var(--cc-copper)",
                                        border: "1px solid rgba(214, 140, 69, 0.15)",
                                    } : {
                                        color: "var(--cc-text-muted)",
                                        border: "1px solid transparent",
                                    }}
                                    onMouseEnter={e => {
                                        if (!isActive) {
                                            (e.currentTarget as HTMLElement).style.color = "var(--cc-text)";
                                            (e.currentTarget as HTMLElement).style.background = "rgba(214,140,69,0.04)";
                                        }
                                    }}
                                    onMouseLeave={e => {
                                        if (!isActive) {
                                            (e.currentTarget as HTMLElement).style.color = "var(--cc-text-muted)";
                                            (e.currentTarget as HTMLElement).style.background = "transparent";
                                        }
                                    }}
                                >
                                    {isActive && (
                                        <div
                                            className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r-full"
                                            style={{ background: "var(--cc-copper)" }}
                                        />
                                    )}
                                    <item.icon className="w-4 h-4 shrink-0" />
                                    {!collapsed && (
                                        <span className="whitespace-nowrap flex-1">{item.label}</span>
                                    )}
                                    {/* Notification badge */}
                                    {item.label === "Nex Agent" && unreadNotifCount > 0 && !collapsed && (
                                        <span
                                            className="flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-bold"
                                            style={{
                                                background: "linear-gradient(135deg, #C74B50, #E05560)",
                                                color: "#fff",
                                                boxShadow: "0 0 10px rgba(199,75,80,0.4)",
                                            }}
                                        >
                                            {unreadNotifCount}
                                        </span>
                                    )}
                                </Link>
                            </div>
                        );
                    })}
                </nav>

                {/* User section */}
                <div className="p-2.5 shrink-0" style={{ borderTop: "1px solid var(--cc-border)" }}>
                    {!collapsed && user && (
                        <div className="px-3 py-2 mb-1">
                            <div className="flex items-center gap-2">
                                <div className="text-sm font-semibold truncate" style={{ color: "var(--cc-text)" }}>
                                    {user.full_name || user.username}
                                </div>
                                {isAdmin && (
                                    <span
                                        className="text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0"
                                        style={{
                                            background: "rgba(214,140,69,0.12)",
                                            color: "var(--cc-copper)",
                                            border: "1px solid rgba(214,140,69,0.2)",
                                        }}
                                    >
                                        ADMIN
                                    </span>
                                )}
                            </div>
                            <div className="text-xs truncate mt-0.5" style={{ color: "var(--cc-text-dim)" }}>
                                {user.email}
                            </div>
                        </div>
                    )}
                    <button
                        onClick={logout}
                        className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-all"
                        style={{ color: "var(--cc-text-muted)", border: "1px solid transparent" }}
                        onMouseEnter={e => {
                            (e.currentTarget as HTMLElement).style.color = "#C74B50";
                            (e.currentTarget as HTMLElement).style.background = "rgba(199,75,80,0.06)";
                            (e.currentTarget as HTMLElement).style.borderColor = "rgba(199,75,80,0.12)";
                        }}
                        onMouseLeave={e => {
                            (e.currentTarget as HTMLElement).style.color = "var(--cc-text-muted)";
                            (e.currentTarget as HTMLElement).style.background = "transparent";
                            (e.currentTarget as HTMLElement).style.borderColor = "transparent";
                        }}
                    >
                        <LogOut className="w-4 h-4 shrink-0" />
                        {!collapsed && <span>Logout</span>}
                    </button>
                </div>
            </aside>

            {/* ── Mobile overlay ───────────────────────────────────── */}
            {mobileOpen && (
                <div
                    className="fixed inset-0 z-30 md:hidden"
                    style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)" }}
                    onClick={() => setMobileOpen(false)}
                />
            )}

            {/* ── Main content ─────────────────────────────────────── */}
            <main className="flex-1 min-h-screen min-w-0">
                {/* Top bar */}
                {!pathname.startsWith("/dashboard/nex") && !pathname.startsWith("/dashboard/nexearch") && !pathname.startsWith("/dashboard/admin") && !pathname.startsWith("/dashboard/agent-monitor") && (
                    <header
                        className="h-16 flex items-center justify-between px-6 sticky top-0 z-20"
                        style={{
                            background: "rgba(14, 18, 15, 0.85)",
                            backdropFilter: "blur(20px)",
                            WebkitBackdropFilter: "blur(20px)",
                            borderBottom: "1px solid var(--cc-border)",
                        }}
                    >
                        <button
                            onClick={() => setMobileOpen(true)}
                            className="md:hidden w-9 h-9 flex items-center justify-center rounded-lg transition-colors"
                            style={{ color: "var(--cc-text-muted)" }}
                        >
                            <Menu className="w-5 h-5" />
                        </button>
                        <div />
                        <div className="flex items-center gap-3">
                            <Link
                                href="/dashboard/upload"
                                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all"
                                style={{
                                    background: "linear-gradient(135deg, #2C6E49, #4C956C)",
                                    color: "var(--cc-cream)",
                                    boxShadow: "0 0 16px rgba(76, 149, 108, 0.25)",
                                }}
                                onMouseEnter={e => {
                                    (e.currentTarget as HTMLElement).style.boxShadow = "0 0 24px rgba(76, 149, 108, 0.4)";
                                    (e.currentTarget as HTMLElement).style.transform = "translateY(-1px)";
                                }}
                                onMouseLeave={e => {
                                    (e.currentTarget as HTMLElement).style.boxShadow = "0 0 16px rgba(76, 149, 108, 0.25)";
                                    (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
                                }}
                            >
                                <Upload className="w-4 h-4" />
                                New Clip
                            </Link>
                        </div>
                    </header>
                )}

                {/* Page content */}
                <div className={
                    pathname.startsWith("/dashboard/nex") ||
                    pathname.startsWith("/dashboard/nexearch") ||
                    pathname.startsWith("/dashboard/admin") ||
                    pathname.startsWith("/dashboard/agent-monitor")
                        ? ""
                        : "p-6 md:p-8"
                }>
                    {children}
                </div>
            </main>

            {/* ── Toast Notifications ──────────────────────────────── */}
            {toasts.length > 0 && (
                <div className="fixed top-4 right-4 z-[100] flex flex-col gap-3 max-w-sm">
                    {toasts.map((toast) => (
                        <div
                            key={toast.toastId}
                            className="flex items-start gap-3 p-4 rounded-xl border"
                            style={{
                                animation: "slideIn 0.3s ease-out",
                                backdropFilter: "blur(20px)",
                                boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
                                background: toast.status === "completed"
                                    ? "rgba(76, 149, 108, 0.08)"
                                    : "rgba(199, 75, 80, 0.08)",
                                borderColor: toast.status === "completed"
                                    ? "rgba(76, 149, 108, 0.25)"
                                    : "rgba(199, 75, 80, 0.25)",
                            }}
                        >
                            <div
                                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                                style={{
                                    background: toast.status === "completed"
                                        ? "rgba(76, 149, 108, 0.15)"
                                        : "rgba(199, 75, 80, 0.15)",
                                }}
                            >
                                <Bell
                                    className="w-4 h-4"
                                    style={{ color: toast.status === "completed" ? "#4C956C" : "#C74B50" }}
                                />
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold" style={{ color: "var(--cc-text)" }}>
                                    {toast.status === "completed" ? "Processing Complete" : "Processing Failed"}
                                </p>
                                <p className="text-xs mt-0.5 truncate" style={{ color: "var(--cc-text-muted)" }}>
                                    {toast.message}
                                </p>
                            </div>
                            <button
                                onClick={() => {
                                    dismissToast(toast.toastId);
                                    markNotifRead(toast.id);
                                }}
                                className="w-5 h-5 flex items-center justify-center rounded transition-colors shrink-0"
                                style={{ color: "var(--cc-text-dim)" }}
                            >
                                <X className="w-3 h-3" />
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
