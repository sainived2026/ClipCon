"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { Eye, EyeOff, Loader2, AlertCircle, CheckCircle } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

export default function RegisterPage() {
    const { login, isAuthenticated, isLoading: authLoading } = useAuth();
    const [form, setForm] = useState({ email: "", username: "", password: "", full_name: "" });
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const [mounted, setMounted] = useState(false);

    useEffect(() => { setMounted(true); }, []);

    // Redirect away if already logged in
    useEffect(() => {
        if (!authLoading && isAuthenticated) window.location.replace("/dashboard");
    }, [isAuthenticated, authLoading]);

    const updateField = (key: string, value: string) => {
        setForm(f => ({ ...f, [key]: value }));
        setError("");
    };

    const passwordStrength = (() => {
        const p = form.password;
        if (!p) return { label: "", color: "", width: "0%" };
        if (p.length < 8) return { label: "Too short", color: "#C74B50", width: "20%" };
        if (p.length < 12 && !/[A-Z]/.test(p)) return { label: "Weak", color: "#D68C45", width: "40%" };
        if (p.length >= 12 && /[A-Z]/.test(p) && /[0-9]/.test(p)) return { label: "Strong", color: "#4C956C", width: "100%" };
        return { label: "Good", color: "#4C956C", width: "70%" };
    })();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.email.trim() || !form.username.trim() || !form.password) {
            setError("Please fill in all required fields.");
            return;
        }
        if (form.password.length < 8) {
            setError("Password must be at least 8 characters.");
            return;
        }
        setError("");
        setIsLoading(true);

        try {
            // Step 1: Register the account
            const res = await fetch("/api/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form),
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.detail || "Registration failed");
            }
            // Step 2: Use auth context login() so AuthProvider state is correct
            await login(form.email.trim(), form.password);
            // login() handles: setUser, setIsAdmin, router.push("/dashboard")
        } catch (err: any) {
            setError(err.message || "Something went wrong. Please try again.");
            setIsLoading(false);
        }
        // Don't reset isLoading on success — button stays loading during navigation
    };

    return (
        <div
            className="min-h-screen flex items-center justify-center relative overflow-hidden py-10"
            style={{ background: "#0E120F" }}
        >
            {/* Ambient orbs */}
            <div className="absolute pointer-events-none" style={{ top: "-10%", right: "-5%", width: "550px", height: "550px", background: "radial-gradient(circle, rgba(214,140,69,0.14) 0%, transparent 70%)", filter: "blur(40px)", animation: "float 9s ease-in-out infinite" }} />
            <div className="absolute pointer-events-none" style={{ bottom: "-15%", left: "-8%", width: "650px", height: "650px", background: "radial-gradient(circle, rgba(44,110,73,0.16) 0%, transparent 70%)", filter: "blur(45px)", animation: "float 11s ease-in-out infinite reverse" }} />
            <div className="absolute inset-0 pointer-events-none grid-pattern opacity-40" />

            <div className={`relative z-10 w-full max-w-md mx-4 transition-all duration-700 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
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
                    {/* Logo */}
                    <div className="flex flex-col items-center mb-7">
                        <div
                            className="mb-4 rounded-xl overflow-hidden"
                            style={{
                                background: "#fff",
                                padding: "10px 20px",
                                boxShadow: "0 0 40px rgba(76,149,108,0.2), 0 4px 20px rgba(0,0,0,0.4)",
                            }}
                        >
                            <Image
                                src="/brand/clipcon-full-logo.png"
                                alt="ClipCon"
                                width={160}
                                height={52}
                                className="object-contain h-10 w-auto"
                                priority
                            />
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight" style={{ color: "#FEFEE3" }}>
                            Create your account
                        </h1>
                        <p className="text-sm mt-1.5" style={{ color: "#96A68E" }}>Start turning videos into viral clips</p>
                    </div>

                    {/* Error */}
                    {error && (
                        <div className="flex items-center gap-3 px-4 py-3 rounded-xl mb-5 text-sm" style={{ background: "rgba(199,75,80,0.08)", border: "1px solid rgba(199,75,80,0.2)", color: "#E07075", animation: "fadeUp 0.3s ease-out" }}>
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {/* Full name */}
                        <div className="space-y-1.5">
                            <label htmlFor="reg-fullname" className="block text-xs font-semibold uppercase tracking-wider" style={{ color: "#5C7060" }}>Full Name <span style={{ color: "#5C7060" }}>(optional)</span></label>
                            <input id="reg-fullname" type="text" value={form.full_name} onChange={e => updateField("full_name", e.target.value)} placeholder="John Doe" disabled={isLoading}
                                style={{ background: "rgba(14,18,15,0.8)", border: "1px solid #263028", color: "#F0EDD8", padding: "11px 16px", borderRadius: "12px", fontSize: "14px", outline: "none", width: "100%", transition: "border-color 0.2s, box-shadow 0.2s" }}
                                onFocus={e => { e.target.style.borderColor = "rgba(214,140,69,0.5)"; e.target.style.boxShadow = "0 0 0 3px rgba(214,140,69,0.08)"; }}
                                onBlur={e => { e.target.style.borderColor = "#263028"; e.target.style.boxShadow = "none"; }}
                            />
                        </div>

                        {/* Email */}
                        <div className="space-y-1.5">
                            <label htmlFor="reg-email" className="block text-xs font-semibold uppercase tracking-wider" style={{ color: "#5C7060" }}>Email Address *</label>
                            <input id="reg-email" type="email" value={form.email} onChange={e => updateField("email", e.target.value)} placeholder="you@example.com" autoComplete="email" disabled={isLoading}
                                style={{ background: "rgba(14,18,15,0.8)", border: "1px solid #263028", color: "#F0EDD8", padding: "11px 16px", borderRadius: "12px", fontSize: "14px", outline: "none", width: "100%", transition: "border-color 0.2s, box-shadow 0.2s" }}
                                onFocus={e => { e.target.style.borderColor = "rgba(214,140,69,0.5)"; e.target.style.boxShadow = "0 0 0 3px rgba(214,140,69,0.08)"; }}
                                onBlur={e => { e.target.style.borderColor = "#263028"; e.target.style.boxShadow = "none"; }}
                            />
                        </div>

                        {/* Username */}
                        <div className="space-y-1.5">
                            <label htmlFor="reg-username" className="block text-xs font-semibold uppercase tracking-wider" style={{ color: "#5C7060" }}>Username *</label>
                            <input id="reg-username" type="text" value={form.username} onChange={e => updateField("username", e.target.value.toLowerCase().replace(/\s+/g, "_"))} placeholder="your_handle" autoComplete="username" disabled={isLoading}
                                style={{ background: "rgba(14,18,15,0.8)", border: "1px solid #263028", color: "#F0EDD8", padding: "11px 16px", borderRadius: "12px", fontSize: "14px", outline: "none", width: "100%", transition: "border-color 0.2s, box-shadow 0.2s" }}
                                onFocus={e => { e.target.style.borderColor = "rgba(214,140,69,0.5)"; e.target.style.boxShadow = "0 0 0 3px rgba(214,140,69,0.08)"; }}
                                onBlur={e => { e.target.style.borderColor = "#263028"; e.target.style.boxShadow = "none"; }}
                            />
                        </div>

                        {/* Password */}
                        <div className="space-y-1.5">
                            <label htmlFor="reg-password" className="block text-xs font-semibold uppercase tracking-wider" style={{ color: "#5C7060" }}>Password *</label>
                            <div className="relative">
                                <input id="reg-password" type={showPassword ? "text" : "password"} value={form.password} onChange={e => updateField("password", e.target.value)} placeholder="Min. 8 characters" autoComplete="new-password" disabled={isLoading}
                                    style={{ background: "rgba(14,18,15,0.8)", border: "1px solid #263028", color: "#F0EDD8", padding: "11px 48px 11px 16px", borderRadius: "12px", fontSize: "14px", outline: "none", width: "100%", transition: "border-color 0.2s, box-shadow 0.2s" }}
                                    onFocus={e => { e.target.style.borderColor = "rgba(214,140,69,0.5)"; e.target.style.boxShadow = "0 0 0 3px rgba(214,140,69,0.08)"; }}
                                    onBlur={e => { e.target.style.borderColor = "#263028"; e.target.style.boxShadow = "none"; }}
                                />
                                <button type="button" onClick={() => setShowPassword(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg transition-all" style={{ color: "#5C7060" }}
                                    onMouseEnter={e => (e.currentTarget.style.color = "#D68C45")} onMouseLeave={e => (e.currentTarget.style.color = "#5C7060")} tabIndex={-1}>
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                            {/* Password strength bar */}
                            {form.password && (
                                <div className="space-y-1">
                                    <div className="h-1 rounded-full overflow-hidden" style={{ background: "#263028" }}>
                                        <div className="h-full rounded-full transition-all duration-500" style={{ width: passwordStrength.width, background: passwordStrength.color }} />
                                    </div>
                                    <p className="text-xs flex items-center gap-1" style={{ color: passwordStrength.color }}>
                                        {passwordStrength.label === "Strong" && <CheckCircle className="w-3 h-3" />}
                                        {passwordStrength.label}
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Submit */}
                        <button id="register-submit-btn" type="submit" disabled={isLoading}
                            className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-xl font-semibold text-sm transition-all mt-2"
                            style={{ background: isLoading ? "rgba(44,110,73,0.5)" : "linear-gradient(135deg, #2C6E49, #4C956C)", color: "#FEFEE3", border: "none", cursor: isLoading ? "not-allowed" : "pointer", boxShadow: isLoading ? "none" : "0 0 24px rgba(76,149,108,0.3), 0 4px 16px rgba(0,0,0,0.3)" }}
                            onMouseEnter={e => { if (!isLoading) { (e.currentTarget as HTMLElement).style.boxShadow = "0 0 40px rgba(76,149,108,0.45)"; (e.currentTarget as HTMLElement).style.transform = "translateY(-1px)"; } }}
                            onMouseLeave={e => { if (!isLoading) { (e.currentTarget as HTMLElement).style.boxShadow = "0 0 24px rgba(76,149,108,0.3)"; (e.currentTarget as HTMLElement).style.transform = "translateY(0)"; } }}
                        >
                            {isLoading ? <><Loader2 className="w-4 h-4 animate-spin" />Creating account…</> : "Create Account"}
                        </button>
                    </form>

                    <div className="flex items-center gap-3 my-5">
                        <div className="flex-1 h-px" style={{ background: "#263028" }} />
                        <span className="text-xs" style={{ color: "#5C7060" }}>Already have an account?</span>
                        <div className="flex-1 h-px" style={{ background: "#263028" }} />
                    </div>

                    <Link href="/login" className="flex items-center justify-center w-full py-3 rounded-xl text-sm font-semibold transition-all"
                        style={{ background: "transparent", border: "1px solid rgba(214,140,69,0.2)", color: "#D68C45" }}
                        onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "rgba(214,140,69,0.07)"; (e.currentTarget as HTMLElement).style.borderColor = "rgba(214,140,69,0.4)"; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.borderColor = "rgba(214,140,69,0.2)"; }}
                    >
                        Sign in instead
                    </Link>
                </div>
                <p className="text-center text-xs mt-6" style={{ color: "#5C7060" }}>ClipCon — AI-Powered Video Intelligence Platform</p>
            </div>
        </div>
    );
}
