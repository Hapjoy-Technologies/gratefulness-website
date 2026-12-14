"""Put the story titles and subtitles back from a backup, e.g. titles-backup-2026-12-13.json (taken before the 13 Dec 2026 rewrite).

From the repo root:
    python3 scripts/stories/restore-titles.py scripts/stories/titles-backup-2026-12-13.json
    node scripts/build-stories.mjs
"""
import json
import pathlib
import sys

backup = {b["slug"]: b for b in json.loads(pathlib.Path(sys.argv[1]).read_text())}
path = pathlib.Path("stories/stories.json")
stories = json.loads(path.read_text())
for s in stories:
    if s["slug"] in backup:
        s["title"], s["subtitle"] = backup[s["slug"]]["title"], backup[s["slug"]]["subtitle"]
path.write_text(json.dumps(stories, ensure_ascii=False, indent=1) + "\n")
print(f"Restored {sum(s['slug'] in backup for s in stories)} titles")
