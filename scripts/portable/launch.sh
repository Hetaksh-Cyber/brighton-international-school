#!/usr/bin/env bash
# Starts the website on macOS or Linux. Used by start-mac.command and start-linux.sh.
#
# Finds Node.js 22.12 or newer: first a copy kept in this folder (.runtime/), then one installed on the
# computer. If neither is there, it offers to download the official Node.js LTS from nodejs.org into
# .runtime/, checks it against nodejs.org's published SHA-256 checksums, and uses it from there.
# Nothing is installed system-wide and no admin password is needed.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
NODE_LINE="v24"          # Node.js LTS line to download when the computer has no suitable Node.js
MIN_MAJOR=22; MIN_MINOR=12

case "$(uname -s)" in
  Darwin) OS=darwin ;;
  Linux) OS=linux ;;
  *) echo "This start file is for macOS and Linux. On Windows, double-click start-windows.cmd."; exit 1 ;;
esac
case "$(uname -m)" in
  x86_64|amd64) ARCH=x64 ;;
  arm64|aarch64) ARCH=arm64 ;;
  *) echo "Unsupported processor: $(uname -m). Install Node.js $MIN_MAJOR.$MIN_MINOR or newer from https://nodejs.org and run: node scripts/portable/start.mjs"; exit 1 ;;
esac
RUNTIME="$ROOT/.runtime/node-$OS-$ARCH"

node_ok() { # $1 = path to a node binary
  "$1" -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>$MIN_MAJOR||(a===$MIN_MAJOR&&b>=$MIN_MINOR)?0:1)" 2>/dev/null
}

download_node() {
  local base="https://nodejs.org/dist/latest-$NODE_LINE.x"
  local tmp; tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' RETURN
  echo "Downloading Node.js ($NODE_LINE LTS) for $OS-$ARCH from nodejs.org ..."
  curl -fsSL "$base/SHASUMS256.txt" -o "$tmp/SHASUMS256.txt"
  local file
  file="$(grep -oE "node-v[0-9.]+-$OS-$ARCH\.tar\.gz" "$tmp/SHASUMS256.txt" | head -n1)"
  [ -n "$file" ] || { echo "nodejs.org has no download for $OS-$ARCH."; return 1; }
  curl -fL --progress-bar "$base/$file" -o "$tmp/$file"
  local expected actual
  expected="$(grep " $file\$" "$tmp/SHASUMS256.txt" | cut -d' ' -f1)"
  if command -v sha256sum >/dev/null; then actual="$(sha256sum "$tmp/$file" | cut -d' ' -f1)"
  else actual="$(shasum -a 256 "$tmp/$file" | cut -d' ' -f1)"; fi
  [ "$expected" = "$actual" ] || { echo "The download did not match nodejs.org's checksum, so it was not used."; return 1; }
  tar -xzf "$tmp/$file" -C "$tmp"
  local dir="$tmp/${file%.tar.gz}"
  # Copy only the node program and npm, following links: pen drives (FAT32, exFAT) can't store symlinks.
  rm -rf "$RUNTIME"; mkdir -p "$RUNTIME/bin" "$RUNTIME/lib/node_modules"
  cp "$dir/bin/node" "$RUNTIME/bin/node"
  cp -RL "$dir/lib/node_modules/npm" "$RUNTIME/lib/node_modules/npm"
  cp "$dir/LICENSE" "$RUNTIME/LICENSE"
  chmod +x "$RUNTIME/bin/node"
  echo "Node.js saved in .runtime/ (checksum verified). It will be reused next time, even offline."
}

NODE=""
if [ -x "$RUNTIME/bin/node" ] && node_ok "$RUNTIME/bin/node"; then
  NODE="$RUNTIME/bin/node"
elif command -v node >/dev/null && node_ok "$(command -v node)"; then
  NODE="$(command -v node)"
else
  echo "This computer doesn't have Node.js $MIN_MAJOR.$MIN_MINOR or newer, which the website needs to run."
  if [ "${BRIGHTON_AUTO_NODE:-}" = "1" ]; then answer=y
  else read -r -p "Download it into this folder now (a download of about 50 MB; nothing is installed on the computer)? [Y/n] " answer || answer=n; fi
  case "${answer:-y}" in
    [Yy]*) download_node && NODE="$RUNTIME/bin/node" ;;
  esac
  if [ -z "$NODE" ]; then
    echo "Install Node.js LTS from https://nodejs.org, then run this file again."
    exit 1
  fi
fi

exec "$NODE" "$ROOT/scripts/portable/start.mjs" "$@"
