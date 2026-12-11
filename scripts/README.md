# Site scripts

**`/affirmations/` is not in this repo.** The affirmation maker and the 66 topic pages are built and served by the
`affirmations-web` repo on Cloudflare (route `www.gratefulness.me/affirmations*`), the same way /visionboard is served
by `vision-board-web`. Their sitemap is `/affirmations/sitemap.xml`, listed in `robots.txt`.

`sitemap.xml` lists the pages served from this repo. It used to be written by the old affirmation generator; now edit
it by hand when you add or remove a page.

## Site pages and footer

`node scripts/generate-site-pages.mjs` builds `/features/`, `/pricing/`, `/download/` and `/about/`, and applies the shared footer (`scripts/site-footer.mjs`) and main navigation to the homepage.

## What's new (changelog)

`/changelog/`, `/changelog/ios/` and `/changelog/android/` are built by `generate-site-pages.mjs` from `scripts/changelog-data.mjs`. To add a release, put a new entry at the top of its platform's list and run `node scripts/generate-site-pages.mjs`.

- While a Play release is staged, set `status: "Rolling out"`. Remove it when the rollout reaches 100%.
- The build stops with an error on bad release data: a malformed date, an image without alt text or file, or two releases with the same anchor.
- Dates: iOS from the App Store version history (apps.apple.com page) or the first day a version shows as an update (7F) in the daily sales report; Android from the "Release date" line of the GitHub release.
- Images (optional): real app screenshots on a brand colour, 1600×1000 WebP in `images/changelog/`. Make one with `python3 scripts/changelog/collage.py images/changelog/<name>.webp "#fff5cc" shot1.png [shot2.png]` (needs Pillow), then set `image` and `alt` on the entry.

## Classroom prompts

`/classroom/` reads `classroom/prompts.json`. After changing the prompts, run `node scripts/build-classroom.mjs`. It writes every prompt into `classroom/index.html` as plain HTML (so search engines and AI assistants can read them without JavaScript), the structured data and the shared footer. The PDFs in `classroom/pack/` are printed from `classroom/_pack.html?band=k|12|35|68` (Letter, landscape) on a local server.
