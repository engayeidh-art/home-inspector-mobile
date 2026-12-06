#!/usr/bin/env bash
# Copies the PWA (../public) into the app bundle resources and builds the 1024px icon.
# Run before every `xtool dev` so the iOS app ships the latest web version.
set -euo pipefail
cd "$(dirname "$0")"
DST=Sources/HIM/Web
mkdir -p "$DST"
rsync -a --delete --exclude 'assets/aistudio/' --exclude 'README.md' ../public/ "$DST/"
# App icon: upscale the PWA icon to 1024x1024 (needs python3 + Pillow; skipped if present)
if [ ! -f AppIcon.png ]; then
  python3 - <<'PY' || echo "warning: AppIcon.png missing (pip install pillow)" >&2
from PIL import Image
Image.open('../public/icons/icon-512.png').convert('RGB').resize((1024, 1024), Image.LANCZOS).save('AppIcon.png')
PY
fi
echo "web synced: $(du -sh "$DST" | cut -f1)"
