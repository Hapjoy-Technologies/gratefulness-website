"""Render the share picture for each story into images/stories/share/<slug>.jpg (1200×630).

Needs Google Chrome and Pillow, and the site served from the repo root on port 8731:
    python3 -m http.server 8731 --bind 127.0.0.1
Then, from the repo root:
    python3 scripts/stories/share-cards.py            # stories that have no picture yet
    python3 scripts/stories/share-cards.py megha list   # redo these (list = the /stories/ picture)
The template is scripts/stories/share-card.html.
"""
import json
import pathlib
import subprocess
import sys
import tempfile

from PIL import Image

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
OUT = pathlib.Path("images/stories/share")
OUT.mkdir(parents=True, exist_ok=True)
stories = json.loads(pathlib.Path("stories/stories.json").read_text())
# An empty slug renders the picture for the /stories/ list page (stories.jpg).
wanted = [a if a != "list" else "" for a in sys.argv[1:]] or [s["slug"] for s in stories if not (OUT / f"{s['slug']}.jpg").exists()] + ([""] if not (OUT / "stories.jpg").exists() else [])

with tempfile.TemporaryDirectory() as tmp:
    for slug in wanted:
        png = pathlib.Path(tmp) / f"{slug}.png"
        subprocess.run(
            [CHROME, "--headless=new", "--hide-scrollbars", f"--user-data-dir={tmp}/chrome", "--window-size=1200,630",
             "--force-device-scale-factor=1", "--virtual-time-budget=10000", f"--screenshot={png}",
             f"http://127.0.0.1:8731/scripts/stories/share-card.html{'?slug=' + slug if slug else ''}"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
        out = OUT / f"{slug or 'stories'}.jpg"
        Image.open(png).convert("RGB").save(out, "JPEG", quality=82, optimize=True, progressive=True)
        print(f"{out} {out.stat().st_size // 1024} KB")
