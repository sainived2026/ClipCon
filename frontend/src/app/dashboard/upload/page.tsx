"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { projectsAPI, nexearchAPI } from "@/lib/api";
import {
    Upload, Link2, Loader2, CheckCircle2,
    AlertCircle, X, CloudUpload, Sparkles
} from "lucide-react";

export default function UploadPage() {
    const router = useRouter();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [mode, setMode] = useState<"upload" | "url">("upload");
    const [dragOver, setDragOver] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [url, setUrl] = useState("");
    const [title, setTitle] = useState("");
    const [clipCount, setClipCount] = useState(10);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [clients, setClients] = useState<any[]>([]);
    const [clientId, setClientId] = useState<string>("");

    useEffect(() => {
        const fetchClients = async () => {
            try {
                const res = await nexearchAPI.getClients();
                const list = res.data?.clients || res.data || [];
                const normalized = (Array.isArray(list) ? list : []).map((client: any, index: number) => ({
                    ...client,
                    id: String(client.client_id || client.id || client.name || `client-${index}`),
                    name: client.name || client.label || client.account_handle || client.client_id || `Client ${index + 1}`,
                }));
                setClients(normalized);
            } catch {
                console.warn("Could not fetch clients for setup linking");
            }
        };
        fetchClients();
    }, []);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setDragOver(false);
        const dropped = e.dataTransfer.files[0];
        if (dropped && dropped.type.startsWith("video/")) {
            setFile(dropped);
            if (!title) setTitle(dropped.name.replace(/\.[^/.]+$/, ""));
        }
    }, [title]);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selected = e.target.files?.[0];
        if (selected) {
            setFile(selected);
            if (!title) setTitle(selected.name.replace(/\.[^/.]+$/, ""));
        }
    };

    const handleSubmit = async () => {
        setError("");
        setLoading(true);
        try {
            if (mode === "upload") {
                if (!file) { setError("Please select a video file"); setLoading(false); return; }
                const formData = new FormData();
                formData.append("file", file);
                formData.append("title", title || file.name);
                formData.append("clip_count", String(clipCount));
                if (clientId) formData.append("client_id", clientId);
                const res = await projectsAPI.uploadVideo(formData);
                router.push(`/dashboard/projects/${res.data.id}`);
            } else {
                if (!url) { setError("Please enter a video URL"); setLoading(false); return; }
                const payload: any = { url, title: title || "Untitled", clip_count: clipCount };
                if (clientId) payload.client_id = clientId;
                const res = await projectsAPI.submitURL(payload);
                router.push(`/dashboard/projects/${res.data.id}`);
            }
        } catch (err: any) {
            setError(err.response?.data?.detail || "Upload failed. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const formatSize = (bytes: number) => {
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
        return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    };

    return (
        <div className="max-w-2xl mx-auto">
            <div className="mb-8">
                <h1 className="text-2xl font-bold" style={{ color: "var(--cc-text)" }}>New Clipping Project</h1>
                <p className="text-sm mt-1" style={{ color: "var(--cc-text-muted)" }}>Upload a video or paste a URL to start clipping</p>
            </div>

            {/* Mode toggle */}
            <div
                className="flex gap-2 p-1 rounded-xl mb-6 w-fit"
                style={{ background: "var(--cc-bg-card)", border: "1px solid var(--cc-border)" }}
            >
                <button
                    onClick={() => setMode("upload")}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all"
                    style={mode === "upload"
                        ? { background: "rgba(214,140,69,0.1)", color: "var(--cc-copper)", border: "1px solid rgba(214,140,69,0.2)" }
                        : { color: "var(--cc-text-muted)", border: "1px solid transparent" }
                    }
                >
                    <Upload className="w-4 h-4" /> Upload File
                </button>
                <button
                    onClick={() => setMode("url")}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all"
                    style={mode === "url"
                        ? { background: "rgba(214,140,69,0.1)", color: "var(--cc-copper)", border: "1px solid rgba(214,140,69,0.2)" }
                        : { color: "var(--cc-text-muted)", border: "1px solid transparent" }
                    }
                >
                    <Link2 className="w-4 h-4" /> Paste URL
                </button>
            </div>

            {error && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                    className="mb-4 p-3 rounded-lg flex items-center gap-2 text-sm"
                    style={{ background: "rgba(199,75,80,0.08)", border: "1px solid rgba(199,75,80,0.2)", color: "#C74B50" }}
                >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {error}
                </motion.div>
            )}

            <AnimatePresence mode="wait">
                {mode === "upload" ? (
                    <motion.div key="upload" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}>
                        <div
                            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                            onDragLeave={() => setDragOver(false)}
                            onDrop={handleDrop}
                            onClick={() => fileInputRef.current?.click()}
                            className="relative rounded-2xl border-2 border-dashed p-12 text-center cursor-pointer transition-all"
                            style={dragOver
                                ? { borderColor: "var(--cc-copper)", background: "rgba(214,140,69,0.04)" }
                                : file
                                    ? { borderColor: "rgba(76,149,108,0.4)", background: "rgba(76,149,108,0.04)" }
                                    : { borderColor: "var(--cc-border)", background: "transparent" }
                            }
                        >
                            <input ref={fileInputRef} type="file" accept="video/*" onChange={handleFileSelect} className="hidden" />
                            {file ? (
                                <div>
                                    <CheckCircle2 className="w-12 h-12 mx-auto mb-4" style={{ color: "var(--cc-green)" }} />
                                    <p className="text-sm font-semibold mb-1" style={{ color: "var(--cc-text)" }}>{file.name}</p>
                                    <p className="text-xs" style={{ color: "var(--cc-text-dim)" }}>{formatSize(file.size)}</p>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); setFile(null); }}
                                        className="mt-3 text-xs flex items-center gap-1 mx-auto transition-colors"
                                        style={{ color: "#C74B50" }}
                                    >
                                        <X className="w-3 h-3" /> Remove
                                    </button>
                                </div>
                            ) : (
                                <div>
                                    <CloudUpload
                                        className="w-12 h-12 mx-auto mb-4"
                                        style={{ color: dragOver ? "var(--cc-copper)" : "var(--cc-text-dim)" }}
                                    />
                                    <p className="text-sm font-semibold mb-1" style={{ color: "var(--cc-text)" }}>
                                        {dragOver ? "Drop your video here" : "Drag & drop your video here"}
                                    </p>
                                    <p className="text-xs" style={{ color: "var(--cc-text-dim)" }}>
                                        MP4, MOV, WebM, AVI · Max 4GB
                                    </p>
                                </div>
                            )}
                        </div>
                    </motion.div>
                ) : (
                    <motion.div key="url" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                        <div
                            className="p-6 rounded-2xl"
                            style={{ background: "var(--cc-bg-card)", border: "1px solid var(--cc-border)" }}
                        >
                            <div className="flex items-center gap-3 mb-4">
                                <Link2 className="w-5 h-5" style={{ color: "var(--cc-copper)" }} />
                                <span className="text-sm font-semibold" style={{ color: "var(--cc-text)" }}>Video URL</span>
                            </div>
                            <input
                                type="url"
                                value={url}
                                onChange={(e) => setUrl(e.target.value)}
                                placeholder="https://youtube.com/watch?v=... or Google Drive share link"
                                className="input-cc"
                            />
                            <p className="text-xs mt-2" style={{ color: "var(--cc-text-dim)" }}>
                                Supports YouTube, Google Drive, Vimeo, and most public video URLs
                            </p>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Settings */}
            <div className="mt-6 p-6 rounded-2xl space-y-5" style={{ background: "var(--cc-bg-card)", border: "1px solid var(--cc-border)" }}>
                <div>
                    <label className="block text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "var(--cc-text-dim)" }}>
                        Project Title
                    </label>
                    <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="My awesome podcast episode"
                        className="input-cc"
                    />
                </div>
                <div>
                    <label className="block text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "var(--cc-text-dim)" }}>
                        Client Setup <span style={{ color: "var(--cc-text-muted)", fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>(Optional)</span>
                    </label>
                    <select
                        value={clientId}
                        onChange={(e) => setClientId(e.target.value)}
                        className="input-cc"
                        style={{ background: "var(--cc-bg)", color: "var(--cc-text)" }}
                    >
                        <option value="">Universal AI Setup (Default)</option>
                        {clients.map(c => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                    </select>
                    <p className="text-xs mt-1.5" style={{ color: "var(--cc-text-dim)" }}>
                        Select a client to use their custom AI rules (DNA) generated by Nexearch.
                    </p>
                </div>
                <div>
                    <label className="block text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "var(--cc-text-dim)" }}>
                        Clips to Generate: <span style={{ color: "var(--cc-copper)" }}>{clipCount}</span>
                    </label>
                    <input
                        type="range"
                        min={1} max={20} value={clipCount}
                        onChange={(e) => setClipCount(Number(e.target.value))}
                        className="w-full accent-[#D68C45]"
                    />
                    <div className="flex justify-between text-xs mt-1" style={{ color: "var(--cc-text-dim)" }}>
                        <span>1 clip</span>
                        <span>20 clips</span>
                    </div>
                </div>
            </div>

            {/* Submit */}
            <button
                onClick={handleSubmit}
                disabled={loading || (mode === "upload" ? !file : !url)}
                className="w-full mt-6 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                    background: "linear-gradient(135deg, #2C6E49, #4C956C)",
                    color: "var(--cc-cream)",
                    boxShadow: "0 0 20px rgba(76,149,108,0.25)",
                }}
                onMouseEnter={e => { if (!loading) (e.currentTarget as HTMLElement).style.boxShadow = "0 0 32px rgba(76,149,108,0.4)"; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.boxShadow = "0 0 20px rgba(76,149,108,0.25)"; }}
            >
                {loading ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Processing...</>
                ) : (
                    <><Sparkles className="w-4 h-4" /> Start Clipping</>
                )}
            </button>
        </div>
    );
}
