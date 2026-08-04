#!/bin/bash
# =============================================================================
# start.sh — Email Manager dev launcher
#
# Starts the backend (Spring Boot via Maven) and frontend (Vite via Yarn)
# together in a single terminal. Logs are written to backend.log and
# frontend.log in the project root and also tailed live to stdout.
# Ctrl+C cleanly shuts down both processes.
#
# Usage:
#   chmod +x start.sh
#   ./start.sh
#
# Prerequisites:
#   - JDK 21+ and Maven 3.9+  (backend)
#   - Node 18+ and Yarn        (frontend)
#   - MySQL 8 reachable at the URL configured in
#     backend/src/main/resources/application.properties
#
# Compatible OS:
#   - macOS (tested)
#   - Linux (any distro with bash 4+)
#
# NOT compatible with:
#   - Windows CMD / PowerShell (use WSL2 or Git Bash on Windows)
#
# Ports used:
#   - 8080  Backend  (http://localhost:8080/email-backend)
#   - 5173  Frontend (http://localhost:5173/email)
#
# Any process already holding port 8080 or 5173 is killed before starting.
# =============================================================================

ROOT="$(cd "$(dirname "$0")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"

# Colours
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

info() { echo -e "${GREEN}[email-manager]${NC} $1"; }
err()  { echo -e "${RED}[error]${NC} $1"; }

# Load .env if present
if [ -f "$ROOT/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT/.env"
  set +a
  info "Loaded .env"
else
  err ".env not found — copy .env.example to .env and fill in values"
  exit 1
fi

cleanup() {
  echo ""
  info "Shutting down..."
  kill "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null
  wait "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null
  rm -f "$ROOT/backend.log" "$ROOT/frontend.log"
  info "Done."
  exit 0
}
trap cleanup INT TERM

kill_port() {
  local port=$1
  local pid
  pid=$(lsof -ti:$port 2>/dev/null)
  if [ -n "$pid" ]; then
    info "Port $port in use by PID $pid — killing..."
    kill -9 $pid 2>/dev/null
    sleep 0.5
  fi
}

kill_port 8080
kill_port 5173

# --- Backend ---
info "${YELLOW}Starting backend${NC} (Spring Boot — Maven)..."
cd "$BACKEND" && mvn spring-boot:run > "$ROOT/backend.log" 2>&1 &
BACKEND_PID=$!
info "Backend PID: $BACKEND_PID  |  logs → backend.log"

# --- Frontend ---
info "${BLUE}Starting frontend${NC} (Vite — Yarn)..."
cd "$FRONTEND" && yarn dev > "$ROOT/frontend.log" 2>&1 &
FRONTEND_PID=$!
info "Frontend PID: $FRONTEND_PID  |  logs → frontend.log"

echo ""
info "Both services running. Press Ctrl+C to stop."
echo ""

# Tail both logs interleaved
tail -f "$ROOT/backend.log" "$ROOT/frontend.log" &
TAIL_PID=$!

# Wait for either process to exit unexpectedly
wait "$BACKEND_PID" "$FRONTEND_PID"
kill "$TAIL_PID" 2>/dev/null
err "A process exited. Check backend.log / frontend.log."
cleanup
