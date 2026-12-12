"""Download each story's photos into images/stories/ as WebP.

The first photo becomes <slug>.webp (square crop, 900 px, for cards and the story header).
Later photos become <slug>-2.webp, <slug>-3.webp ... (no crop, up to 1200 px wide).
Existing files are kept, so a photo replaced by hand is not overwritten. Needs Pillow.
Run from the repo root: python3 scripts/stories/fetch-photos.py
"""
import io
import json
import pathlib
import urllib.request

from PIL import Image, ImageOps

OUT = pathlib.Path("images/stories")
OUT.mkdir(parents=True, exist_ok=True)
stories = json.loads(pathlib.Path("stories/stories.json").read_text())


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "gratefulness-site-build"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return ImageOps.exif_transpose(Image.open(io.BytesIO(r.read()))).convert("RGB")


for s in stories:
    photos = s.get("photos") or []
    for i, url in enumerate(photos, start=1):
        if not url:  # null = no real photo of the person (e.g. an illustration); the page shows a placeholder
            continue
        path = OUT / (f"{s['slug']}.webp" if i == 1 else f"{s['slug']}-{i}.webp")
        if path.exists():
            continue
        try:
            img = get(url)
        except Exception as e:  # keep going; the page builds without the photo
            print(f"{s['slug']} photo {i}: {e}")
            continue
        if i == 1:
            # Square crop biased to the top third, where faces usually are.
            img = ImageOps.fit(img, (900, 900), Image.LANCZOS, centering=(0.5, 0.3))
        else:
            img.thumbnail((1200, 1600), Image.LANCZOS)
        img.save(path, "WEBP", quality=80, method=6)
        print(f"{path} {path.stat().st_size // 1024} KB")
