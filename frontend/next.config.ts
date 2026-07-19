import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      // Main backend (port 8000) — mapped same-path so /api/* resolves transparently
      { source: "/api/:path*", destination: "http://localhost:8000/api/:path*" },
      // Backend health — proxied directly so admin panels can ping port 8000
      { source: "/health", destination: "http://localhost:8000/health" },
      // Static storage files (clips, thumbnails, uploads) — MUST proxy to backend
      { source: "/static/storage/:path*", destination: "http://localhost:8000/static/storage/:path*" },
      // Nex Agent (port 8001)
      { source: "/nex-proxy/:path*", destination: "http://localhost:8001/:path*" },
      // Nexearch Engine (port 8002)
      { source: "/nexearch-proxy/:path*", destination: "http://localhost:8002/:path*" },
      // Arc Agent (port 8003)
      { source: "/arc-proxy/:path*", destination: "http://localhost:8003/:path*" },
    ];
  },
};

export default nextConfig;
