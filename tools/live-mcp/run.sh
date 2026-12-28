#!/bin/sh
set -eu
umask 077

if [ "$(uname -s)" != Linux ]; then
    echo 'This harness runs on Linux only.' >&2
    exit 2
fi
case ${FLYNN_BIN:?Set FLYNN_BIN to the path to flynn} in
    /*/flynn) ;;
    *) echo 'FLYNN_BIN must be an absolute path ending in /flynn.' >&2; exit 2 ;;
esac
if [ ! -f "$FLYNN_BIN" ] || [ ! -x "$FLYNN_BIN" ]; then
    echo 'FLYNN_BIN must be an executable file.' >&2
    exit 2
fi

root=$(mktemp -d /tmp/live-mcp.XXXXXXXX)
cleanup() {
    rm -rf "$root/scratch"
    if [ -n "${LIVE_SUMMARY:-}" ]; then
        cp -f "$root/summary.txt" "$LIVE_SUMMARY"
        rm -rf "$root"
    fi
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
mkdir "$root/scratch"
touch "$root/summary.txt"
here=$(cd "$(dirname "$0")" && pwd)
if [ -n "${DAINTREE_DIR:-}" ]; then
    driver=electron/services/__tests__/daintree-steps.test.ts
    cp -f "$here/daintree-steps.ts" "$DAINTREE_DIR/$driver"
    if ! env -i PATH="$PATH" HOME="$root/scratch" TMPDIR="$root/scratch" \
        node "$here/../bundle.mjs" pack "$here/../.." > "$root/scratch/flynn.dntr"; then
        echo 'FAIL build plugin package' >> "$root/summary.txt"
        exit 1
    fi
fi
if [ -z "${LIVE_SUMMARY:-}" ]; then printf 'Results in %s\n' "$root"; fi
env -i PATH="$(dirname "$FLYNN_BIN"):$PATH" HOME="$root/scratch" TMPDIR="$root/scratch" \
    SHELL=/bin/sh TERM=xterm LANG=C.UTF-8 FLYNN_BIN="$FLYNN_BIN" \
    DAINTREE_DIR="${DAINTREE_DIR:-}" PLUGIN_DIR="$(cd "$here/../.." && pwd)" \
    node "$here/run.mjs" "$root"
