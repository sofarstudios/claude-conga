#!/bin/sh
# Puts out a new version for everyone: sh scripts/release.sh "What changed"
# Raises the version, commits and pushes it, then tells the server, so that open games offer the update.
set -e
cd "$(dirname "$0")/.."
[ -n "$1" ] || { echo 'Say what changed: sh scripts/release.sh "What changed"'; exit 1; }
[ "$(git branch --show-current)" = main ] || { echo 'Only main is released.'; exit 1; }
claude="${CLAUDE_CODE_EXECPATH:-claude}"
[ -d server/node_modules ] || (cd server && npm ci --silent)
"$claude" plugin test . && "$claude" plugin validate . > /dev/null
node -e '
const fs = require("fs"), f = ".claude-plugin/plugin.json", s = fs.readFileSync(f, "utf8"), old = JSON.parse(s).version
const out = require("child_process").execSync("git show origin/main:" + f).toString()
// Already raised by hand, or raised here.
if (JSON.parse(out).version === old) fs.writeFileSync(f, s.replace(`"version": "${old}"`, `"version": "${old.replace(/\d+$/, n => +n + 1)}"`))'
v=$(node -p 'require("./.claude-plugin/plugin.json").version')
git add -A && git commit -q -m "$v: $1" && git push -q origin main
(cd server && npx wrangler deploy | grep -iE 'deployed|error')
echo "Version $v is out."
