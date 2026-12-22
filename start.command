#!/bin/sh
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null 2>&1; then
  echo '请先安装 Node.js 20 或更高版本，再打开此文件。https://nodejs.org/'
  read -r answer
  exit 1
fi
if [ ! -f node_modules/ws/package.json ]; then
  npm install --omit=dev --no-audit --no-fund || exit 1
fi
exec node server.mjs --open
