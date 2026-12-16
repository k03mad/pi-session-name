#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."

agent=$(mktemp -d "${TMPDIR:-/tmp}/pi-demo.XXXXXXXX")
trap 'rm -rf -- "$agent"' EXIT
export PI_CODING_AGENT_DIR="$agent"
printf '%s\n' '{"theme":"dark","quietStartup":true,"tuiMode":"fullscreen"}' > "$agent/settings.json"
mkdir "$agent/sessions"
node demo/sessions.mjs "$agent/sessions"
if [ -t 1 ]; then printf '\033[2J\033[H'; fi

pi --offline --model openai/gpt-5 --no-extensions --no-mcp --no-approve --no-skills \
  --no-context-files --no-prompt-templates --session-dir "$agent/sessions" --resume
