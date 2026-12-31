#!/usr/bin/env bash
set -euo pipefail

# Optional one-command GitHub Pages deploy script for Lineage
# Usage: bash scripts/deploy-gh-pages.sh [repo-name]

if [ ! -d node_modules ]; then
  npm install --legacy-peer-deps --no-audit --no-fund
fi

REPO_NAME="${1:-}"
if [ -z "$REPO_NAME" ] && git remote get-url origin >/dev/null 2>&1; then
  REMOTE_URL="$(git remote get-url origin)"
  REPO_NAME="$(basename -s .git "$REMOTE_URL")"
fi

if [[ "$REPO_NAME" == *.github.io ]] || [ -z "$REPO_NAME" ]; then
  BASE_PATH="/"
else
  BASE_PATH="/$REPO_NAME/"
fi

echo "Building Lineage with VITE_BASE_PATH=$BASE_PATH ..."
VITE_BASE_PATH="$BASE_PATH" npm run build
cp dist/index.html dist/404.html
touch dist/.nojekyll

npx --yes gh-pages -d dist
echo "Deployed to GitHub Pages!"
