"use client";

import {
    createContext, useContext, useEffect,
    useState, useCallback, useRef, ReactNode,
} from "react";
import { useRouter } from "next/navigation";

interface AuthUser {
    id: string;
    email: string;
    username: string;
    full_name: string;
    avatar_url: string;
    is_active: boolean;
    created_at: string;
}

interface AuthContextValue {
    user: AuthUser | null;
    isAdmin: boolean;
    isLoading: boolean;
    isAuthenticated: boolean;
    login: (email: string, password: string) => Promise<void>;
    logout: () => void;
    refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// ── helpers ─────────────────────────────────────────────────────
const TOKEN_KEY = "clipcon_token";
const USER_KEY  = "clipcon_user";
const ADMIN_KEY = "clipcon_is_admin";

function readToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(TOKEN_KEY);
}

function readCachedUser(): AuthUser | null {
    if (typeof window === "undefined") return null;
    try { return JSON.parse(localStorage.getItem(USER_KEY) || "null"); } catch { return null; }
}

function readCachedAdmin(): boolean {
    if (typeof window === "undefined") return false;
    return localStorage.getItem(ADMIN_KEY) === "true";
}

export function AuthProvider({ children }: { children: ReactNode }) {
    const router = useRouter();

    // Boot from cache immediately — eliminates the "blank flash" on refresh
    const [user, setUser]       = useState<AuthUser | null>(readCachedUser);
    const [isAdmin, setIsAdmin] = useState<boolean>(readCachedAdmin);
    // isLoading stays true until we've confirmed with the server
    const [isLoading, setIsLoading] = useState(true);

    // Prevent concurrent refresh races
    const refreshingRef = useRef(false);

    const refreshUser = useCallback(async () => {
        if (refreshingRef.current) return;
        refreshingRef.current = true;

        const token = readToken();
        if (!token) {
            setUser(null);
            setIsAdmin(false);
            localStorage.removeItem(USER_KEY);
            localStorage.removeItem(ADMIN_KEY);
            setIsLoading(false);
            refreshingRef.current = false;
            return;
        }

        try {
            // Fire both requests in parallel with a generous timeout
            const controller = new AbortController();
            const tid = setTimeout(() => controller.abort(), 8000);

            const [meRes, adminRes] = await Promise.allSettled([
                fetch("/api/auth/me", {
                    headers: { Authorization: `Bearer ${token}` },
                    signal: controller.signal,
                }),
                fetch("/api/auth/admin-check", {
                    headers: { Authorization: `Bearer ${token}` },
                    signal: controller.signal,
                }),
            ]);

            clearTimeout(tid);

            // ── /me response ──────────────────────────────────────
            if (meRes.status === "fulfilled") {
                if (meRes.value.ok) {
                    const userData: AuthUser = await meRes.value.json();
                    setUser(userData);
                    localStorage.setItem(USER_KEY, JSON.stringify(userData));
                } else if (meRes.value.status === 401 || meRes.value.status === 403) {
                    // Server explicitly rejected the token — it is expired / invalid
                    localStorage.removeItem(TOKEN_KEY);
                    localStorage.removeItem(USER_KEY);
                    localStorage.removeItem(ADMIN_KEY);
                    setUser(null);
                    setIsAdmin(false);
                    setIsLoading(false);
                    refreshingRef.current = false;
                    return;
                }
                // Any other status (5xx, proxy error) → keep the cached user, don't log out
            }
            // Network error → keep cached user; DO NOT log out

            // ── /admin-check response ─────────────────────────────
            if (adminRes.status === "fulfilled" && adminRes.value.ok) {
                const { is_admin } = await adminRes.value.json();
                setIsAdmin(!!is_admin);
                localStorage.setItem(ADMIN_KEY, String(!!is_admin));
            }
            // On failure, keep whatever was cached — don't downgrade
        } catch {
            // AbortError or total network failure → keep cached session, do nothing
        } finally {
            setIsLoading(false);
            refreshingRef.current = false;
        }
    }, []);

    // Hydrate: cache is already applied in useState initializers above.
    // Just fire a background network refresh once on mount.
    useEffect(() => {
        refreshUser();
    }, [refreshUser]);

    // ── login ────────────────────────────────────────────────────
    const login = async (email: string, password: string) => {
        const res = await fetch("/api/auth/login", {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify({ email, password }),
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.detail || "Invalid email or password");
        }

        const data = await res.json();

        // Persist token + user before any navigation
        localStorage.setItem(TOKEN_KEY, data.access_token);
        localStorage.setItem(USER_KEY, JSON.stringify(data.user));
        setUser(data.user);

        // Admin check (non-blocking, fire-and-forget)
        fetch("/api/auth/admin-check", {
            headers: { Authorization: `Bearer ${data.access_token}` },
        })
            .then(r => r.ok ? r.json() : null)
            .then(d => {
                if (d) {
                    setIsAdmin(!!d.is_admin);
                    localStorage.setItem(ADMIN_KEY, String(!!d.is_admin));
                }
            })
            .catch(() => {});

        router.push("/dashboard");
    };

    // ── logout ───────────────────────────────────────────────────
    const logout = useCallback(() => {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        localStorage.removeItem(ADMIN_KEY);
        setUser(null);
        setIsAdmin(false);
        router.push("/login");
    }, [router]);

    return (
        <AuthContext.Provider
            value={{
                user,
                isAdmin,
                isLoading,
                isAuthenticated: !!user,
                login,
                logout,
                refreshUser,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth(): AuthContextValue {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
    return ctx;
}
