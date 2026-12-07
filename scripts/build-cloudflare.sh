#!/usr/bin/env bash
# Builds the Cloudflare Pages "Direct Upload" zip of Antzy's static front end (index.html at the zip root).
# Usage: scripts/build-cloudflare.sh [out.zip]   (stages under /tmp and removes it afterwards)
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${1:-/workspace/antzy-notes/antzy-cloudflare.zip}"
STAGE="$(mktemp -d /tmp/antzy-cf.XXXXXX)"; trap 'rm -rf "$STAGE"' EXIT
# Allowlist: only what the browser loads. classic/ stays because "Remix this" opens it (it also needs js/app.js, js/data.js, css/style.css, data/queue-status.json).
FILES=(index.html 404.html _headers _redirects manifest.webmanifest sw.js
  css icons js vendor privacy terms data-deletion classic data/queue-status.json
  supabase/functions/_shared/limits.js supabase/functions/_shared/captions.js supabase/functions/_shared/rules.js)
for f in "${FILES[@]}"; do mkdir -p "$STAGE/$(dirname "$f")"; cp -r "$f" "$STAGE/$f"; done
# Nothing private: no env files, keys, tests, server code or the github.io-only TikTok verification file.
if find "$STAGE" \( -name '*.env' -o -name '.env*' -o -name '*.ts' -o -name '*.pem' -o -name '*.key' -o -name 'tiktok*.txt' -o -name '*.py' -o -name '*.md' \) | grep -q .; then echo "forbidden file in bundle" >&2; exit 1; fi
if grep -rIlE 'sk_(live|test)_[A-Za-z0-9]{8,}|rk_(live|test)_|whsec_[A-Za-z0-9]{8,}|service_role|sb_secret_|eyJhbGciOi[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|xox[abp]-|ghp_[A-Za-z0-9]{20,}' "$STAGE"; then echo "secret-looking value found (files above)" >&2; exit 1; fi
N=$(find "$STAGE" -type f | wc -l); BIG=$(find "$STAGE" -type f -size +25M | wc -l)
[ "$N" -le 20000 ] && [ "$BIG" -eq 0 ] || { echo "over Cloudflare limits: $N files, $BIG over 25 MB" >&2; exit 1; }
rm -f "$OUT"
python3 - "$STAGE" "$OUT" <<'PY'
import os, sys, zipfile
src, out = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for root, dirs, files in os.walk(src):
        dirs.sort()
        for f in sorted(files):
            full = os.path.join(root, f); z.write(full, os.path.relpath(full, src))
PY
echo "$OUT · $N files · $(stat -c %s "$OUT") bytes"
