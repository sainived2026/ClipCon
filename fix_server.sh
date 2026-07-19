#!/usr/bin/env bash
# =============================================================================
# NexClip — Server Fix Script
# Replaces ALL hardcoded localhost URLs with your server's real public IP.
# Run this once on your Linux server, then rebuild the frontend.
#
# Usage:
#   chmod +x fix_server.sh
#   ./fix_server.sh YOUR_SERVER_IP
#
# Example:
#   ./fix_server.sh 3.151.277.216
# =============================================================================

set -e

# ── 1. Validate argument ──────────────────────────────────────────────────────
if [ -z "$1" ]; then
    echo ""
    echo "  ❌  ERROR: Please provide your server's public IP address."
    echo ""
    echo "  Usage:  ./fix_server.sh YOUR_SERVER_IP"
    echo "  Example: ./fix_server.sh 3.151.277.216"
    echo ""
    exit 1
fi

SERVER_IP="$1"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FRONTEND_SRC="$SCRIPT_DIR/frontend/src"
ENV_LOCAL="$SCRIPT_DIR/frontend/.env.local"

echo ""
echo "============================================================"
echo "  NexClip — Server Fix Script"
echo "  Server IP : $SERVER_IP"
echo "  Root      : $SCRIPT_DIR"
echo "============================================================"
echo ""

# ── 2. Write frontend/.env.local ─────────────────────────────────────────────
echo "  [1/5] Writing frontend/.env.local ..."
cat > "$ENV_LOCAL" << EOF
NEXT_PUBLIC_API_URL=http://${SERVER_IP}:8000
NEXT_PUBLIC_NEX_AGENT_URL=http://${SERVER_IP}:8001
NEXT_PUBLIC_NEXEARCH_API_URL=http://${SERVER_IP}:8002
NEXT_PUBLIC_ARC_API_URL=http://${SERVER_IP}:8003
NEXT_PUBLIC_ARC_WS_URL=ws://${SERVER_IP}:8003
NEXT_PUBLIC_NEX_WS_URL=ws://${SERVER_IP}:8001
EOF
echo "  ✅  frontend/.env.local written."

# ── 3. Replace all hardcoded localhost:800x HTTP URLs in .ts / .tsx files ──────
echo ""
echo "  [2/5] Patching hardcoded localhost HTTP URLs in frontend source ..."

# Use -i '' for BSD sed (macOS), -i for GNU sed (Linux)
SED_CMD="sed -i"

# Replace http://localhost:8000  →  http://SERVER_IP:8000  etc.
find "$FRONTEND_SRC" -type f \( -name "*.ts" -o -name "*.tsx" \) | while read -r file; do
    $SED_CMD \
        -e "s|http://localhost:8000|http://${SERVER_IP}:8000|g" \
        -e "s|http://localhost:8001|http://${SERVER_IP}:8001|g" \
        -e "s|http://localhost:8002|http://${SERVER_IP}:8002|g" \
        -e "s|http://localhost:8003|http://${SERVER_IP}:8003|g" \
        "$file"
done
echo "  ✅  HTTP localhost URLs replaced."

# ── 4. Replace all hardcoded ws://localhost:800x WebSocket URLs ───────────────
echo ""
echo "  [3/5] Patching hardcoded localhost WebSocket URLs ..."

find "$FRONTEND_SRC" -type f \( -name "*.ts" -o -name "*.tsx" \) | while read -r file; do
    $SED_CMD \
        -e "s|ws://localhost:8000|ws://${SERVER_IP}:8000|g" \
        -e "s|ws://localhost:8001|ws://${SERVER_IP}:8001|g" \
        -e "s|ws://localhost:8002|ws://${SERVER_IP}:8002|g" \
        -e "s|ws://localhost:8003|ws://${SERVER_IP}:8003|g" \
        "$file"
done
echo "  ✅  WebSocket localhost URLs replaced."

# ── 5. (Removed obsolete isAdmin patching) ─────────────────────────────────────

# ── 6. Fix backend .env CORS origins ─────────────────────────────────────────
BACKEND_ENV="$SCRIPT_DIR/backend/.env"
echo ""
echo "  [5/5] Updating backend/.env CORS to allow server IP ..."
if [ -f "$BACKEND_ENV" ]; then
    $SED_CMD \
        "s|CORS_ORIGINS=.*|CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000,http://${SERVER_IP}:3000,http://${SERVER_IP}:8000|g" \
        "$BACKEND_ENV"
    $SED_CMD \
        "s|NEXEARCH_CORS_ORIGINS=.*|NEXEARCH_CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000,http://${SERVER_IP}:3000|g" \
        "$BACKEND_ENV"
    echo "  ✅  backend/.env CORS updated."
else
    echo "  ⚠️   backend/.env not found — skipping CORS fix."
fi

# ── Done ─────────────────────────────────────────────────────────────────────
echo ""
echo "============================================================"
echo "  ✅  ALL FIXES APPLIED"
echo "============================================================"
echo ""
echo "  Now run:"
echo ""
echo "    cd frontend"
echo "    npm run build"
echo "    cd .."
echo "    pm2 restart all"
echo ""
echo "  Then open:  http://${SERVER_IP}:3000"
echo ""
