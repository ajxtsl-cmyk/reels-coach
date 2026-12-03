#!/usr/bin/env bash
# Bundles each Edge Function into one file (supabase-js stays an npm import) for deploys through the Supabase MCP/API.
# With the Supabase CLI you can instead run: supabase functions deploy api --no-verify-jwt && supabase functions deploy worker --no-verify-jwt
set -euo pipefail
cd "$(dirname "$0")/../supabase/functions"
OUT=${1:-/tmp/antzy-bundles}; mkdir -p "$OUT"
for f in api worker; do deno bundle --external 'npm:*' -o "$OUT/$f.bundle.js" "$f/index.ts"; done
echo "Bundles in $OUT"
