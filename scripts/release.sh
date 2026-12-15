#!/bin/bash
# Yangi versiya chiqarish: raqamni oshiradi, .pkg yasaydi,
# Vercel'dagi yangilanish faylini yangilaydi va GitHub релиз uchun tayyorlaydi.
#
#   bash scripts/release.sh 1.1.0 "Nima yangilandi"
set -euo pipefail

VERSION="${1:-}"
NOTES="${2:-}"
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FEED="$REPO/web/public/updates/latest.json"
GH_REPO="gafurovabdulloh72-del/Life-planner"

[ -n "$VERSION" ] || { echo "Foydalanish: bash scripts/release.sh <versiya> [izoh]" >&2; exit 1; }
echo "$VERSION" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+$' || { echo "Versiya 1.2.3 ko'rinishida bo'lsin." >&2; exit 1; }

CURRENT="$(node -p "require('$REPO/app/package.json').version")"
node -e "
const [a,b]=['$VERSION','$CURRENT'].map(v=>v.split('.').map(Number));
for(let i=0;i<3;i++){ if(a[i]!==b[i]){ if(a[i]<b[i]){console.error('Yangi versiya $VERSION hozirgisidan ($CURRENT) kichik.');process.exit(1)} break } }
if(a.every((x,i)=>x===b[i])){console.error('Versiya o\'zgarmadi ($CURRENT).');process.exit(1)}
"

echo "==> Versiya: $CURRENT -> $VERSION"
for f in "$REPO/package.json" "$REPO/app/package.json" "$REPO/bridge/package.json"; do
  node -e "
    const fs=require('fs'); const p='$f';
    const j=JSON.parse(fs.readFileSync(p,'utf8')); j.version='$VERSION';
    fs.writeFileSync(p, JSON.stringify(j,null,2)+'\n');
  "
done

echo "==> Testlar"
( cd "$REPO" && npm test --workspaces --if-present )

echo "==> .pkg yig'ish"
bash "$REPO/scripts/build-pkg.sh"

PKG="$REPO/dist/Life-Planner-$VERSION-Apple-Silicon.pkg"
[ -f "$PKG" ] || { echo "Paket topilmadi: $PKG" >&2; exit 1; }
SHA="$(shasum -a 256 "$PKG" | cut -d' ' -f1)"
SIZE="$(wc -c < "$PKG" | tr -d ' ')"
URL="https://github.com/$GH_REPO/releases/download/v$VERSION/$(basename "$PKG")"

echo "==> Yangilanish faylini yozish"
node "$REPO/scripts/write-feed.mjs" "$FEED" "$VERSION" "$URL" "$SHA" "$SIZE" "${NOTES:-Yangi versiya}"

cat <<MSG

Tayyor. Qolgan uch qadam:

  1) git add -A && git commit -m "Versiya $VERSION" && git push
     (Vercel o'zi qayta chiqaradi — 30 soniyada ilovalarga xabar boradi)

  2) gh release create v$VERSION "$PKG" --repo $GH_REPO --title "v$VERSION" --notes "${NOTES:-Yangi versiya}"

  3) Tekshirish: curl -s https://<sizning-manzilingiz>/updates/latest.json

  Paket:  $PKG
  SHA256: $SHA
MSG
