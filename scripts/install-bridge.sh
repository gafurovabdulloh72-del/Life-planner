#!/bin/bash
# Ko'prikni macOS'da fon xizmati sifatida o'rnatadi (launchd).
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BRIDGE="$REPO/bridge"
LABEL="uz.abdulloh.lifedesk.bridge"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
CONFIG="$HOME/.config/life-planner/bridge.json"

NODE="$(command -v node || true)"
[ -n "$NODE" ] || { echo "Node.js topilmadi. Avval o'rnating: brew install node" >&2; exit 1; }

NODE_MAJOR="$("$NODE" -p 'process.versions.node.split(".")[0]')"
[ "$NODE_MAJOR" -ge 20 ] || { echo "Node 20 yoki undan yangisi kerak (hozir: $("$NODE" -v))" >&2; exit 1; }

if [ ! -f "$CONFIG" ]; then
  mkdir -p "$(dirname "$CONFIG")"
  cp "$BRIDGE/config.example.json" "$CONFIG"
  chmod 600 "$CONFIG"
  echo "Sozlama fayli yaratildi: $CONFIG"
  echo "Uni to'ldiring (token va API kalitlar), so'ng shu skriptni qayta ishga tushiring."
  exit 0
fi
chmod 600 "$CONFIG"

echo "Sozlama tekshirilmoqda..."
( cd "$BRIDGE" && "$NODE" --input-type=module -e "
import { loadConfig, assertUsable } from '$BRIDGE/src/config.js';
assertUsable(loadConfig());
console.log('Sozlama joyida.');
" )

mkdir -p "$HOME/Library/LaunchAgents" "$HOME/Library/Logs"
sed -e "s|__NODE__|$NODE|g" -e "s|__BRIDGE__|$BRIDGE|g" -e "s|__HOME__|$HOME|g" \
  "$REPO/launchd/$LABEL.plist" > "$PLIST"
chmod 644 "$PLIST"

launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
launchctl enable "gui/$(id -u)/$LABEL"

echo
echo "Ko'prik o'rnatildi va ishga tushdi."
echo "Jurnal:   tail -f $HOME/Library/Logs/life-planner-bridge.log"
echo "To'xtatish: launchctl bootout gui/$(id -u)/$LABEL"
