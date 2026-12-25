#!/bin/bash
# Puts the current branch's story and mailbox pages on the test Worker (stories-letters-preview.*.workers.dev), with its
# own database. Letters are delivered at once there. It never touches gratefulness.me, the live database or Slack.
#   scripts/stories/preview.sh          deploy
#   scripts/stories/preview.sh --dev    run it on http://127.0.0.1:8787 with a local database
set -euo pipefail
cd "$(dirname "$0")/../.."
node scripts/build-stories.mjs
W=_workers/stories-thanks
rm -rf "$W/.preview" && mkdir -p "$W/.preview/images"
cp -R stories css js favicon.png "$W/.preview/"
rm "$W/.preview/stories/stories.json"
cp -R images/stories "$W/.preview/images/"
cp images/logo.svg images/apple-touch-icon.png "$W/.preview/images/"
printf '/*\n  X-Robots-Tag: noindex\n' > "$W/.preview/_headers"
cd "$W"
if [ "${1:-}" = "--dev" ]; then
  npx --yes wrangler@4 d1 execute stories-letters-preview -c wrangler.preview.jsonc --local --file schema.sql
  exec npx --yes wrangler@4 dev -c wrangler.preview.jsonc --port 8787
fi
npx --yes wrangler@4 deploy -c wrangler.preview.jsonc
