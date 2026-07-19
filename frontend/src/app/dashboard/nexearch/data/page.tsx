"use client";

import { useState, useEffect } from "react";
import { Database, Globe, Search, RefreshCw, ChevronDown, Layers, BarChart3 } from "lucide-react";

/* ════════════════════════════════════════════════════════════
   DATA EXPLORER — Browse scraped data, analysis, DNA, evolution
   ════════════════════════════════════════════════════════════ */

const PLATFORMS = ["instagram", "tiktok", "youtube", "linkedin", "twitter", "facebook", "threads"];
type ClientOption = {
  id: string;
  label: string;
};

export default function NexearchData() {
  const [platform, setPlatform] = useState("all");
  const [dataType, setDataType] = useState<"scrapes" | "dna" | "evolution" | "universal">("universal");
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [selectedClient, setSelectedClient] = useState("");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchClients = async () => {
      try {
        const res = await fetch("/nexearch-proxy/api/v1/clients/");
        if (!res.ok) {
          return;
        }

        const json = await res.json();
        const options = (json.clients || []).map((client: any) => ({
          id: client.client_id,
          label: client.name || client.account_handle || client.client_id,
        }));
        setClients(options);
        if (options.length > 0) {
          setSelectedClient(options[0].id);
        }
      } catch {
        setClients([]);
      }
    };

    fetchClients();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      let url = "";
      if (dataType === "universal") {
        url = "/nexearch-proxy/api/v1/intelligence/universal";
      } else {
        if (!selectedClient) {
          setData({ error: "Select a client before querying client-specific Nexearch data." });
          setLoading(false);
          return;
        }

        if (platform === "all") {
          setData({ error: "Select a specific platform for client-specific Nexearch data." });
          setLoading(false);
          return;
        }

        url = `/nexearch-proxy/api/v1/data/${selectedClient}/${dataType}/${platform}`;
      }
      const res = await fetch(url);
      const json = await res.json();

      if (dataType === "universal" && platform !== "all" && json?.dna?.[platform]) {
        setData({
          platform,
          dna: json.dna[platform],
          stats: json.stats?.[platform] || {},
          evolution_logs: (json.evolution_logs || []).filter((entry: any) => entry.platform === platform),
        });
      } else {
        setData(json);
      }
    } catch {
      setData({ error: "Could not reach Nexearch Engine. Is it running on port 8002?" });
    }
    setLoading(false);
  };

  return (
    <div style={{ padding: "24px 32px", background: "var(--cc-bg)", minHeight: "calc(100vh - 64px)", color: "var(--cc-text)" }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-3">
            <Database size={24} style={{ color: "var(--cc-success)" }} />
            Data Explorer
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--cc-text-muted)" }}>
            Browse scraped data, analysis results, DNA profiles, and universal patterns
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4 mb-6">
        {/* Data type picker */}
        <div className="flex rounded-lg overflow-hidden" style={{ border: "1px solid var(--cc-border-hover)" }}>
          {(["universal", "scrapes", "dna", "evolution"] as const).map(dt => (
            <button key={dt} onClick={() => setDataType(dt)}
              className="px-4 py-2 text-xs font-semibold uppercase transition-all"
              style={{
                background: dataType === dt ? "rgba(16,185,129,0.15)" : "transparent",
                color: dataType === dt ? "var(--cc-success)" : "var(--cc-text-dim)",
              }}>
              {dt}
            </button>
          ))}
        </div>

        {/* Platform picker */}
        <select value={platform} onChange={e => setPlatform(e.target.value)}
          className="rounded-lg px-3 py-2 text-sm outline-none"
          style={{ background: "var(--cc-bg-elevated)", border: "1px solid var(--cc-border-hover)", color: "var(--cc-text)" }}>
          <option value="all">All Platforms</option>
          {PLATFORMS.map(p => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
        </select>

        {dataType !== "universal" && (
          <select value={selectedClient} onChange={e => setSelectedClient(e.target.value)}
            className="rounded-lg px-3 py-2 text-sm outline-none"
            style={{ background: "var(--cc-bg-elevated)", border: "1px solid var(--cc-border-hover)", color: "var(--cc-text)" }}>
            <option value="">Select Client</option>
            {clients.map(client => <option key={client.id} value={client.id}>{client.label}</option>)}
          </select>
        )}

        <button onClick={fetchData}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-all hover:bg-white/5"
          style={{ border: "1px solid rgba(16,185,129,0.3)", color: "var(--cc-success)" }}>
          <Search size={14} /> Query
        </button>
      </div>

      {/* Results */}
      <div className="rounded-xl p-6" style={{ background: "var(--cc-bg-card)", border: "1px solid var(--cc-border)", minHeight: 300 }}>
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <RefreshCw size={24} className="animate-spin" style={{ color: "var(--cc-text-dim)" }} />
          </div>
        ) : data ? (
          data.error ? (
            <div className="text-center py-16">
              <p className="text-sm" style={{ color: "var(--cc-danger)" }}>{data.error}</p>
            </div>
          ) : (
            <pre className="text-xs overflow-auto" style={{ color: "var(--cc-text-muted)", maxHeight: 500, lineHeight: 1.6 }}>
              {JSON.stringify(data, null, 2)}
            </pre>
          )
        ) : (
          <div className="text-center py-16">
            <Layers size={48} style={{ color: "#1E293B", margin: "0 auto" }} />
            <h3 className="mt-4 text-lg font-semibold" style={{ color: "var(--cc-text-muted)" }}>Select data type and click Query</h3>
            <p className="text-sm mt-2" style={{ color: "var(--cc-text-dim)" }}>
              Browse universal patterns, scraped posts, DNA profiles, or evolution history.
            </p>
          </div>
        )}
      </div>

      {/* Data storage info */}
      <div className="mt-6 grid grid-cols-3 gap-4">
        {[
          { title: "Client Data", path: "nexearch_data/clients/", desc: "Per-client scraped data, DNA, evolution logs" },
          { title: "Universal Data", path: "nexearch_data/universal/", desc: "Cross-client winning patterns per platform" },
          { title: "ClipCon Data", path: "nexearch_data/ClipCon_clients/", desc: "Clip enhancements and directive tracking" },
        ].map(item => (
          <div key={item.title} className="rounded-xl p-4" style={{ background: "var(--cc-bg-card)", border: "1px solid var(--cc-border)" }}>
            <div className="text-sm font-semibold" style={{ color: "var(--cc-text)" }}>{item.title}</div>
            <div className="text-[10px] font-mono mt-1" style={{ color: "var(--cc-green)" }}>{item.path}</div>
            <div className="text-xs mt-2" style={{ color: "var(--cc-text-dim)" }}>{item.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
