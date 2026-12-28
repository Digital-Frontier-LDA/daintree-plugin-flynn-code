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
trap 'rm -rf "$root/scratch"' EXIT
trap 'exit 1' HUP INT TERM
mkdir "$root/scratch"
printf 'Results in %s\n' "$root"
env -i PATH="$PATH" HOME="$root/scratch" TMPDIR="$root/scratch" \
    SHELL=/bin/sh TERM=xterm LANG=C.UTF-8 FLYNN_BIN="$FLYNN_BIN" \
    node "$(dirname "$0")/run.mjs" "$root"
