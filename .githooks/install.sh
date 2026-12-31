#!/bin/sh
# Puts the commit-msg hook into this clone. Git never does that by itself, so
# .claude/settings.json runs this at the start of every Claude Code session.
# By hand: sh .githooks/install.sh
# A commit-msg hook that is already there is kept as commit-msg.local and runs first.
cd "$(dirname "$0")/.." || exit 0
common=$(git rev-parse --git-common-dir 2>/dev/null) || exit 0
common=$(cd "$common" && pwd) || exit 0
mark='strip-claude-attribution'

path=$(git config core.hooksPath)
if [ -n "$path" ]; then
  # Another tool's folder, or one shared between projects: not ours to change
  grep -qs "$mark" "$path/commit-msg" ||
    echo "core.hooksPath is $path, so the commit-msg hook was not installed. Add this to its commit-msg: sh .githooks/$mark \"\$1\"" >&2
  exit 0
fi

hook=$common/hooks/commit-msg
mkdir -p "$common/hooks"
if { [ -e "$hook" ] || [ -L "$hook" ]; } && ! grep -qs "$mark" "$hook"; then
  if [ -e "$hook.local" ] || [ -L "$hook.local" ]; then
    echo "Both commit-msg and commit-msg.local are in $common/hooks, so the hook was not installed." >&2
    exit 0
  fi
  mv "$hook" "$hook.local" || exit 0
fi
cat > "$hook" <<'HOOK'
#!/bin/sh
# Made by .githooks/install.sh
own=$(dirname "$0")/commit-msg.local
if [ -x "$own" ]; then "$own" "$@" || exit $?; fi
strip=$(git rev-parse --show-toplevel)/.githooks/strip-claude-attribution
[ ! -f "$strip" ] || sh "$strip" "$1"
HOOK
chmod +x "$hook"
