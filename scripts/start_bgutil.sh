#!/usr/bin/env bash
# start_bgutil.sh — Start the bgutil PO token server as a background daemon
# Called automatically by NexClip backend on startup.

BGUTIL_DIR="/home/ubuntu/bgutil-server/server"
BGUTIL_MAIN="$BGUTIL_DIR/dist/main.js"
PORT=4416
PID_FILE="/tmp/bgutil.pid"
LOG_FILE="/tmp/bgutil.log"

start() {
    if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
        echo "bgutil already running (PID $(cat "$PID_FILE"))"
        return 0
    fi

    if [ ! -f "$BGUTIL_MAIN" ]; then
        echo "ERROR: $BGUTIL_MAIN not found. Run: cd $BGUTIL_DIR && npx tsc && sed -i 's/\.ts\"/\.js\"/g' dist/*.js"
        exit 1
    fi

    echo "Starting bgutil PO token server..."
    nohup node "$BGUTIL_MAIN" >> "$LOG_FILE" 2>&1 &
    echo $! > "$PID_FILE"

    # Wait up to 10s for server to be ready
    for i in $(seq 1 20); do
        sleep 0.5
        if curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1:$PORT/ping" | grep -qE "^(200|404)"; then
            echo "bgutil server ready on :$PORT (PID $(cat "$PID_FILE"))"
            return 0
        fi
    done

    echo "WARNING: bgutil server did not respond on :$PORT within 10s"
}

stop() {
    if [ -f "$PID_FILE" ]; then
        kill "$(cat "$PID_FILE")" 2>/dev/null && echo "bgutil stopped." || echo "bgutil was not running."
        rm -f "$PID_FILE"
    else
        echo "bgutil not running."
    fi
}

status() {
    if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
        echo "bgutil running (PID $(cat "$PID_FILE"))"
    else
        echo "bgutil NOT running"
    fi
}

case "$1" in
    start | "") start ;;
    stop)       stop  ;;
    restart)    stop; start ;;
    status)     status ;;
    *) echo "Usage: $0 {start|stop|restart|status}"; exit 1 ;;
esac
