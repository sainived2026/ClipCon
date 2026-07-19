"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { Eye, EyeOff, Loader2, AlertCircle } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

export default function LoginPage() {
    const { login, isAuthenticated, isLoading } = useAuth();
    const [email, setEmail]           = useState("");
    const [password, setPassword]     = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [submitting, setSubmitting]  = useState(false);
    const [error, setError]           = useState("");
    const [mounted, setMounted]       = useState(false);
    const emailRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        setMounted(true);
        setTimeout(() => emailRef.current?.focus(), 300);
    }, []);

    // If the user is already authenticated (e.g. refreshed from an existing session),
    // redirect them away from the login page
    useEffect(() => {
        if (!isLoading && isAuthenticated) {
            window.location.replace("/dashboard");
        }
    }, [isAuthenticated, isLoading]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email.trim() || !password.trim()) {
            setError("Please enter your email and password.");
            return;
        }
        setError("");
        setSubmitting(true);

        try {
            // login() handles: fetch, localStorage, setUser(), setIsAdmin(), router.push("/dashboard")
            await login(email.trim(), password);
        } catch (err: any) {
            setError(err.message || "Something went wrong. Please try again.");
            setSubmitting(false);
        }
        // Note: do NOT call setSubmitting(false) on success —
        // the button stays in loading state while the router navigates away.
    };

    // While session is being checked on mount, show a blank screen to avoid flicker
    if (isLoading) {
        return (
            <div
                className="min-h-screen flex items-center justify-center"
                style={{ background: "#0E120F" }}
            >
                <Loader2 className="w-6 h-6 animate-spin" style={{ color: "#D68C45" }} />
            </div>
        );
    }

    return (
        <div
            className="min-h-screen flex items-center justify-center relative overflow-hidden"
            style={{ background: "#0E120F" }}
        >
            {/* ── Animated ambient orbs ───────────────────────────── */}
            <div
                className="absolute pointer-events-none"
                style={{
                    top: "-15%", left: "-10%",
                    width: "600px", height: "600px",
                    background: "radial-gradient(circle, rgba(44,110,73,0.18) 0%, transparent 70%)",
                    filter: "blur(40px)",
                    animation: "float 8s ease-in-out infinite",
                }}
            />
            <div
                className="absolute pointer-events-none"
                style={{
                    bottom: "-20%", right: "-10%",
                    width: "700px", height: "700px",
                    background: "radial-gradient(circle, rgba(214,140,69,0.12) 0%, transparent 70%)",
                    filter: "blur(50px)",
                    animation: "float 10s ease-in-out infinite reverse",
                }}
            />
            <div
                className="absolute pointer-events-none"
                style={{
                    top: "40%", left: "60%",
                    width: "350px", height: "350px",
                    background: "radial-gradient(circle, rgba(76,149,108,0.08) 0%, transparent 70%)",
                    filter: "blur(30px)",
                    animation: "float 12s ease-in-out infinite 2s",
                }}
            />

            {/* ── Grid pattern overlay ─────────────────────────────── */}
            <div className="absolute inset-0 pointer-events-none grid-pattern opacity-40" />

            {/* ── Login card ───────────────────────────────────────── */}
            <div
                className={`relative z-10 w-full max-w-md mx-4 transition-all duration-700 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
                style={{ animation: mounted ? "fadeUp 0.6s ease-out" : "none" }}
            >
                {/* Card */}
                <div
                    className="rounded-2xl p-8"
                    style={{
                        background: "rgba(20, 26, 22, 0.85)",
                        backdropFilter: "blur(32px)",
                        WebkitBackdropFilter: "blur(32px)",
                        border: "1px solid rgba(214, 140, 69, 0.15)",
                        boxShadow: "0 32px 80px rgba(0,0,0,0.5), 0 0 0 1px rgba(214,140,69,0.05), inset 0 1px 0 rgba(214,140,69,0.08)",
                    }}
                >
                    {/* ── Logo ─────────────────────────────────────── */}
                    <div className="flex flex-col items-center mb-8">
                        <div
                            className="mb-5 rounded-2xl overflow-hidden flex items-center justify-center"
                            style={{
                                width: "64px",
                                height: "64px",
                                background: "linear-gradient(135deg, #2C6E49, #4C956C)",
                                boxShadow: "0 0 32px rgba(76,149,108,0.35)",
                            }}
                        >
                            <Image
                                src="/brand/clipcon-logo-mark.png"
                                alt="ClipCon"
                                width={40}
                                height={40}
                                className="object-contain w-10 h-10"
                                priority
                            />
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight" style={{ color: "#FEFEE3" }}>
                            Welcome back
                        </h1>
                        <p className="text-sm mt-1.5" style={{ color: "#96A68E" }}>
                            Sign in to your account to continue
                        </p>
                    </div>

                    {/* ── Error banner ─────────────────────────────── */}
                    {error && (
                        <div
                            className="flex items-center gap-3 px-4 py-3 rounded-xl mb-6 text-sm"
                            style={{
                                background: "rgba(199,75,80,0.08)",
                                border: "1px solid rgba(199,75,80,0.2)",
                                color: "#E07075",
                                animation: "fadeUp 0.3s ease-out",
                            }}
                        >
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}

                    {/* ── Form ─────────────────────────────────────── */}
                    <form onSubmit={handleSubmit} className="space-y-5">
                        {/* Email */}
                        <div className="space-y-1.5">
                            <label
                                htmlFor="login-email"
                                className="block text-xs font-semibold uppercase tracking-wider"
                                style={{ color: "#5C7060" }}
                            >
                                Email Address
                            </label>
                            <input
                                id="login-email"
                                ref={emailRef}
                                type="email"
                                value={email}
                                onChange={e => { setEmail(e.target.value); setError(""); }}
                                placeholder="you@example.com"
                                autoComplete="email"
                                disabled={submitting}
                                style={{
                                    background: "rgba(14,18,15,0.8)",
                                    border: "1px solid #263028",
                                    color: "#F0EDD8",
                                    padding: "12px 16px",
                                    borderRadius: "12px",
                                    fontSize: "14px",
                                    outline: "none",
                                    width: "100%",
                                    transition: "border-color 0.2s, box-shadow 0.2s",
                                }}
                                onFocus={e => {
                                    e.target.style.borderColor = "rgba(214,140,69,0.5)";
                                    e.target.style.boxShadow = "0 0 0 3px rgba(214,140,69,0.08)";
                                }}
                                onBlur={e => {
                                    e.target.style.borderColor = "#263028";
                                    e.target.style.boxShadow = "none";
                                }}
                            />
                        </div>

                        {/* Password */}
                        <div className="space-y-1.5">
                            <label
                                htmlFor="login-password"
                                className="block text-xs font-semibold uppercase tracking-wider"
                                style={{ color: "#5C7060" }}
                            >
                                Password
                            </label>
                            <div className="relative">
                                <input
                                    id="login-password"
                                    type={showPassword ? "text" : "password"}
                                    value={password}
                                    onChange={e => { setPassword(e.target.value); setError(""); }}
                                    placeholder="••••••••"
                                    autoComplete="current-password"
                                    disabled={submitting}
                                    style={{
                                        background: "rgba(14,18,15,0.8)",
                                        border: "1px solid #263028",
                                        color: "#F0EDD8",
                                        padding: "12px 48px 12px 16px",
                                        borderRadius: "12px",
                                        fontSize: "14px",
                                        outline: "none",
                                        width: "100%",
                                        transition: "border-color 0.2s, box-shadow 0.2s",
                                    }}
                                    onFocus={e => {
                                        e.target.style.borderColor = "rgba(214,140,69,0.5)";
                                        e.target.style.boxShadow = "0 0 0 3px rgba(214,140,69,0.08)";
                                    }}
                                    onBlur={e => {
                                        e.target.style.borderColor = "#263028";
                                        e.target.style.boxShadow = "none";
                                    }}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(v => !v)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg transition-all"
                                    style={{ color: "#5C7060" }}
                                    onMouseEnter={e => (e.currentTarget.style.color = "#D68C45")}
                                    onMouseLeave={e => (e.currentTarget.style.color = "#5C7060")}
                                    tabIndex={-1}
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                >
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                        </div>

                        {/* Submit */}
                        <button
                            id="login-submit-btn"
                            type="submit"
                            disabled={submitting}
                            className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-xl font-semibold text-sm transition-all relative overflow-hidden"
                            style={{
                                background: submitting
                                    ? "rgba(44,110,73,0.5)"
                                    : "linear-gradient(135deg, #2C6E49, #4C956C)",
                                color: "#FEFEE3",
                                border: "none",
                                cursor: submitting ? "not-allowed" : "pointer",
                                boxShadow: submitting ? "none" : "0 0 24px rgba(76,149,108,0.3), 0 4px 16px rgba(0,0,0,0.3)",
                                transition: "all 0.2s ease",
                            }}
                            onMouseEnter={e => {
                                if (!submitting) {
                                    (e.currentTarget as HTMLElement).style.boxShadow = "0 0 40px rgba(76,149,108,0.45), 0 4px 20px rgba(0,0,0,0.3)";
                                    (e.currentTarget as HTMLElement).style.transform = "translateY(-1px)";
                                }
                            }}
                            onMouseLeave={e => {
                                if (!submitting) {
                                    (e.currentTarget as HTMLElement).style.boxShadow = "0 0 24px rgba(76,149,108,0.3), 0 4px 16px rgba(0,0,0,0.3)";
                                    (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
                                }
                            }}
                        >
                            {submitting ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    Signing in…
                                </>
                            ) : (
                                "Sign In"
                            )}
                        </button>
                    </form>

                    {/* ── Divider ───────────────────────────────────── */}
                    <div className="flex items-center gap-3 my-6">
                        <div className="flex-1 h-px" style={{ background: "#263028" }} />
                        <span className="text-xs" style={{ color: "#5C7060" }}>
                            New here?
                        </span>
                        <div className="flex-1 h-px" style={{ background: "#263028" }} />
                    </div>

                    {/* ── Register link ─────────────────────────────── */}
                    <Link
                        href="/register"
                        className="flex items-center justify-center w-full py-3 rounded-xl text-sm font-semibold transition-all"
                        style={{
                            background: "transparent",
                            border: "1px solid rgba(214,140,69,0.2)",
                            color: "#D68C45",
                            transition: "all 0.2s ease",
                        }}
                        onMouseEnter={e => {
                            (e.currentTarget as HTMLElement).style.background = "rgba(214,140,69,0.07)";
                            (e.currentTarget as HTMLElement).style.borderColor = "rgba(214,140,69,0.4)";
                            (e.currentTarget as HTMLElement).style.boxShadow = "0 0 16px rgba(214,140,69,0.1)";
                        }}
                        onMouseLeave={e => {
                            (e.currentTarget as HTMLElement).style.background = "transparent";
                            (e.currentTarget as HTMLElement).style.borderColor = "rgba(214,140,69,0.2)";
                            (e.currentTarget as HTMLElement).style.boxShadow = "none";
                        }}
                    >
                        Create an account
                    </Link>
                </div>

                {/* ── Footer note ──────────────────────────────────── */}
                <p className="text-center text-xs mt-6" style={{ color: "#5C7060" }}>
                    ClipCon — AI-Powered Video Intelligence Platform
                </p>
            </div>
        </div>
    );
}
