#!/bin/bash
# Life Planner.app ni yig'adi va o'rnatuvchi .pkg yasaydi.
# Faqat macOS (Apple Silicon) da ishlaydi.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_DIR="$REPO/app"
OUT="$REPO/dist"
NAME="Life Planner"
ID="uz.abdulloh.lifedesk"
VERSION="$(node -p "require('$APP_DIR/package.json').version")"
ARCH="arm64"

[ "$(uname -s)" = "Darwin" ] || { echo "Bu skript faqat macOS'da ishlaydi." >&2; exit 1; }
command -v pkgbuild >/dev/null || { echo "pkgbuild topilmadi (Xcode Command Line Tools kerak)." >&2; exit 1; }

echo "==> Testlar"
( cd "$REPO" && npm test --workspaces --if-present )

echo "==> Sayt uchun reja UI nusxasi (web/app)"
node "$REPO/scripts/web-build.mjs"

echo "==> Tozalash"
rm -rf "$OUT/root" "$OUT/$NAME.app" "$OUT"/*.pkg
mkdir -p "$OUT/root/Applications"

echo "==> Bog'liqliklar"
( cd "$APP_DIR" && npm install --no-audit --no-fund )

echo "==> Ilovani yig'ish ($VERSION, $ARCH)"
( cd "$APP_DIR" && npx @electron/packager . "$NAME" \
    --platform=darwin --arch="$ARCH" \
    --app-bundle-id="$ID" \
    --app-version="$VERSION" --build-version="$VERSION" \
    --icon="$REPO/assets/app.icns" \
    --extend-info="$REPO/scripts/info-extend.plist" \
    --out="$OUT" --overwrite \
    --prune=true \
    --ignore="^/(test|node_modules/.cache)" )

mv "$OUT/$NAME-darwin-$ARCH/$NAME.app" "$OUT/root/Applications/$NAME.app"
rm -rf "$OUT/$NAME-darwin-$ARCH"

echo "==> O'rnatuvchi yasash"
PKG="$OUT/Life-Planner-$VERSION-Apple-Silicon.pkg"
pkgbuild \
  --root "$OUT/root" \
  --identifier "$ID" \
  --version "$VERSION" \
  --install-location / \
  --scripts "$REPO/scripts/pkg-scripts" \
  --ownership recommended \
  "$PKG"

echo
echo "Tayyor: $PKG"
shasum -a 256 "$PKG"
