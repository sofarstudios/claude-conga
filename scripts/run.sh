#!/bin/sh
# Runs one of the scripts here with whatever Node this computer has: run.sh <script.mjs> [arguments]
# Apps started from the Dock do not see the shell's PATH, so the usual places are tried too.
here=$(cd "$(dirname "$0")" && pwd)
script=$1; shift
newest_nvm=$(ls -d "$HOME"/.nvm/versions/node/v*/bin/node 2>/dev/null | sort -t v -k 3 -n | tail -1)
for node in "$CONGA_NODE" "$(command -v node)" "$newest_nvm" /opt/homebrew/bin/node /usr/local/bin/node /usr/bin/node "$HOME/.volta/bin/node" "$HOME/.local/bin/node"; do
  [ -n "$node" ] && [ -x "$node" ] || continue
  "$node" -e 'process.exit(+process.versions.node.split(".")[0] >= 18 ? 0 : 1)' 2>/dev/null || continue
  exec "$node" "$here/$script" "$@"
done
echo '{"ok":false,"error":"Claude Conga needs Node 18 or newer. Install it from nodejs.org, then try again."}'
