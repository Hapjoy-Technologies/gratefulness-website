// Builds /stories/ (the list) and /stories/<slug>/ (one page per story) from stories/stories.json.
// Photos are local files in images/stories/ (see scripts/stories/fetch-photos.py).
// Run: node scripts/build-stories.mjs
import fs from "node:fs";
import { siteFooter } from "./site-footer.mjs";

const SITE = "https://www.gratefulness.me";
const stories = JSON.parse(fs.readFileSync("stories/stories.json", "utf8"));

// Theme ids come from stories.json; the labels are what readers see.
export const THEMES = [
  ["grief", "Grief and loss"],
  ["illness", "Illness and recovery"],
  ["mind", "Anxiety and low days"],
  ["faith", "Faith"],
  ["family", "Family"],
  ["love", "Love and breakups"],
  ["work", "Work and money"],
  ["self", "Self-worth"],
  ["new-start", "Starting over"],
];
const themeLabel = Object.fromEntries(THEMES);

const esc = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const possessive = (name) => (name.endsWith("s") ? `${name}’` : `${name}’s`);
// Stories shared without a name show as "Anonymous" and read as "this story".
const who = (s) => s.name || "Anonymous";
const storyOf = (s) => (s.name ? `${possessive(s.name)} story` : "this story");
const GROUNDS = ["mint", "butter", "lilac", "sky", "blush"];
const facts = (s) => [s.age, s.role, s.place].filter(Boolean).map(esc).join(" · ");
const photo = (s, n = 1) => (n === 1 ? `images/stories/${s.slug}.webp` : `images/stories/${s.slug}-${n}.webp`);
const exists = (p) => fs.existsSync(p);

// Fail early on bad data, so a broken story never ships.
const seen = new Set();
const RESERVED = ["letter", "mailbox", "api"]; // pages and routes of their own under /stories/
for (const s of stories) {
  for (const k of ["slug", "title", "quote", "hard", "practice", "body"]) if (!s[k] || !s[k].length) throw new Error(`${s.slug || "?"}: missing ${k}`);
  if (RESERVED.includes(s.slug)) throw new Error(`${s.slug} is a reserved address`);
  if (seen.has(s.slug)) throw new Error(`duplicate slug ${s.slug}`);
  seen.add(s.slug);
  for (const t of s.themes) if (!themeLabel[t]) throw new Error(`${s.slug}: unknown theme ${t}`);
}

function head({ title, shareTitle = title, desc, url, image, imageAlt, prefix, ld, extraCss = "" }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}" />
  <link rel="canonical" href="${url}" />
  <link rel="icon" type="image/png" href="${prefix}favicon.png" />
  <link rel="apple-touch-icon" href="${prefix}images/apple-touch-icon.png" />
  <meta name="theme-color" content="#fbeeee" />
  <meta name="theme-color" content="#271e2d" media="(prefers-color-scheme: dark)" />
  <meta property="og:type" content="${ld.article ? "article" : "website"}" />
  <meta property="og:site_name" content="Gratitude" />
  <meta property="og:title" content="${esc(shareTitle)}" />
  <meta property="og:description" content="${esc(desc)}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${image}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${esc(imageAlt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Lora:ital,wght@0,400..700;1,400&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="${prefix}css/main.css?v=site2" />
  <script>(function(u){var d=document.documentElement;if(/iPhone|iPad|iPod/.test(u))d.classList.add("is-ios");else if(/Android/.test(u))d.classList.add("is-android")})(navigator.userAgent)</script>
  <link rel="stylesheet" href="${prefix}css/site.css?v=7" />
  <link rel="stylesheet" href="${prefix}css/home.css?v=53" />
  <link rel="stylesheet" href="${prefix}css/stories.css?v=12" />${extraCss}
  <script type="application/ld+json">${JSON.stringify(ld.graph)}</script>
  <script>if(/^(localhost|127\\.0\\.0\\.1|\\[::1\\])$|\\.(workers|pages)\\.dev$/.test(location.hostname))window["ga-disable-G-5B0WGJZT0D"]=true;</script>
  <script src="/js/consent.js"></script>
  <script async data-consent-src="https://www.googletagmanager.com/gtag/js?id=G-5B0WGJZT0D"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag("js",new Date());gtag("config","G-5B0WGJZT0D");</script>
</head>`;
}

const header = (prefix) =>
  `<header class="header"><div class="auto__container"><div class="header__inner"><a href="${prefix || "/"}" class="header__inner-logo" aria-label="Gratitude home"><img src="${prefix}images/logo.svg" alt="" width="46" height="46" /><span>Gratitude</span></a><nav class="header__nav" aria-label="Main navigation"><a href="${prefix}affirmations/">Affirmations</a><a href="${prefix}visionboard/">Vision board</a></nav></div></div></header>`;

const hills = `<svg class="st-hills" viewBox="0 0 1440 300" preserveAspectRatio="none" aria-hidden="true"><path d="M0,150 C180,124 360,98 580,108 C800,118 960,66 1170,48 C1290,38 1380,44 1440,52 V300 H0Z" fill="#ffe6d5"/><path d="M0,112 C150,98 300,108 460,136 C640,168 860,182 1070,162 C1240,146 1360,148 1440,156 V300 H0Z" fill="#cfeeda"/><path d="M0,226 C260,212 520,204 800,194 C1040,186 1260,182 1440,190 V300 H0Z" fill="#b7e4c6"/></svg>`;


// The same invitation closes the list and every story.
const invite = (prefix) =>
  `<section class="st-invite" aria-labelledby="st-invite"><div class="auto__container"><div class="st-invite__card"><h2 id="st-invite">Tell us your story</h2><p>Every story here started with someone writing to us. If gratitude helped you through a hard time, we would like to hear about it, in your own words.</p><p>In the Gratitude app, open Daily Zen and tap Submit Your Story. Or email Preeti from our team at <a href="mailto:preeti@gratefulness.me?subject=My%20gratitude%20story">preeti@gratefulness.me</a>.</p><p class="st-invite__small">We read every story. Before we share yours, we talk with you, and nothing goes up without your OK.</p></div></div></section>`;

function card(s, prefix, i) {
  // With a photo: the taped print and the quote under it. Without: the quote is the card, on a brand ground.
  const top = exists(photo(s))
    ? `<span class="st-photo st-photo--tilt${i % 3}"><img src="${prefix}${photo(s)}" alt="${esc(who(s))}" width="600" height="600" loading="${i < 8 ? "eager" : "lazy"}" /></span>`
    : `<span class="st-words st-words--${GROUNDS[i % GROUNDS.length]} st-photo--tilt${i % 3}"><span>“${esc(s.quote)}”</span></span>`;
  // The title says what happened (so a reader can tell if the story is for them); the line under it says what helped.
  const sub = s.subtitle ? `<span class="st-card__quote st-card__sub">${esc(s.subtitle)}</span>` : "";
  return `<li class="st-card${exists(photo(s)) ? "" : " st-card--words"}" data-themes="${s.themes.join(" ")}"><a href="${prefix}stories/${s.slug}/">${top}<span class="st-card__name st-card__title">${esc(s.title)}</span><span class="st-card__facts">${facts(s)}</span>${sub}<span class="st-card__more">Read ${esc(storyOf(s))}</span></a></li>`;
}

// ---------- /stories/ ----------
function listPage() {
  const prefix = "../";
  const url = `${SITE}/stories/`;
  const title = "Gratitude stories: what got me through";
  const desc = "Real people from around the world tell us about a hard time in their life and how gratitude helped them through it.";
  const used = THEMES.filter(([id]) => stories.some((s) => s.themes.includes(id)));
  const filters = `<div class="st-filter" role="group" aria-label="Show stories about"><button type="button" aria-pressed="true" data-theme="all">All stories</button>${used
    .map(([id, label]) => `<button type="button" aria-pressed="false" data-theme="${id}">${esc(label)}</button>`)
    .join("")}</div>`;
  const ld = {
    graph: {
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "CollectionPage", "@id": `${url}#webpage`, url, name: title, description: desc, isPartOf: { "@id": `${SITE}/#website` }, publisher: { "@id": `${SITE}/#organization` } },
        { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Gratitude", item: `${SITE}/` }, { "@type": "ListItem", position: 2, name: "Gratitude stories", item: url }] },
        { "@type": "ItemList", itemListElement: stories.map((s, i) => ({ "@type": "ListItem", position: i + 1, url: `${url}${s.slug}/`, name: s.title })) },
      ],
    },
  };
  const image = `${SITE}/images/stories/share/stories.jpg`;
  const imageAlt = "What got me through: photos of three people who shared their stories";
  return `${head({ title, desc, url, image, imageAlt, prefix, ld })}
<body class="home-page site-page st-page">
  ${header(prefix)}
  <main>
    <section class="st-head"><div class="auto__container"><p class="st-eyebrow">Gratitude stories</p><h1>What got me through</h1><p>People from around the world tell us about a hard time in their life and how gratitude helped them through it. These are ${stories.length} of their stories.</p></div>${hills}</section>
    <section class="st-list" aria-labelledby="st-find"><div class="auto__container"><h2 id="st-find">Find a story like yours</h2>${filters}<ul class="st-grid">${stories.map((s, i) => card(s, prefix, i)).join("")}</ul><p class="st-empty" hidden>No stories on this yet.</p><p class="st-more-wrap"><button type="button" class="st-more" hidden>Show more stories</button></p></div></section>
    ${invite(prefix)}
  </main>
  ${siteFooter(prefix)}
  <script src="${prefix}js/stories.js?v=6" defer></script>
</body>
</html>
`;
}

// Who told the story, and when. Interview stories name the team member; the rest were written by the person.
function credit(s) {
  const date = new Date(s.published + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  if (s.toldTo) return `${esc(who(s))} told this story to ${esc(s.toldTo)} from the Gratitude team, and it is shared with ${esc(possessive(who(s)))} permission. Published ${date}.`;
  const by = s.name ? `${esc(s.name)} wrote this story` : "This story was written by a Gratitude reader";
  return `${by} and sent it to us. It first appeared on our blog in ${s.published.slice(0, 4)}, shared with permission.`;
}

// ---------- /stories/<slug>/ ----------
function storyPage(s) {
  const prefix = "../../";
  const url = `${SITE}/stories/${s.slug}/`;
  const title = `${s.title} | Gratitude stories`;
  // Shared links show the hard part and leave what helped for the page. The picture carries the quote.
  const desc = `${s.hard} Read what helped.`;
  const image = exists(`images/stories/share/${s.slug}.jpg`) ? `${SITE}/images/stories/share/${s.slug}.jpg` : `${SITE}/images/og-gratitude-v2.jpg`;
  const imageAlt = `“${s.quote}” ${who(s)}`;
  const body = s.body
    .map((b) => {
      if (b.p) return `<p>${esc(b.p)}</p>`;
      // A pull quote that repeats the quote at the top of the page is left out.
      if (b.q && b.q.trim() === s.quote.trim()) return "";
      if (b.q) return `<blockquote class="st-pull"><p>“${esc(b.q)}”</p><footer>${esc(who(s))}</footer></blockquote>`;
      if (b.img) {
        const n = s.photos.indexOf(b.img) + 1;
        return exists(photo(s, n)) ? `<figure class="st-photo st-photo--inline st-photo--tilt${n % 3}"><img src="${prefix}${photo(s, n)}" alt="A photo from ${esc(storyOf(s))}" loading="lazy" /></figure>` : "";
      }
      return "";
    })
    .join("");
  const more = stories
    .filter((o) => o.slug !== s.slug)
    .map((o) => ({ o, score: o.themes.filter((t) => s.themes.includes(t)).length }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(({ o }, i) => card(o, prefix, i + 6))
    .join("");
  const warning = s.warning ? `<p class="st-warning"><strong>Please read with care.</strong> ${esc(s.warning)}</p>` : "";
  const hero = exists(photo(s))
    ? `<figure class="st-photo st-photo--hero"><img src="${prefix}${photo(s)}" alt="${esc(who(s))}" width="900" height="900" /></figure>`
    : "";
  const themeLinks = s.themes.map((t) => `<a href="../?theme=${t}">${esc(themeLabel[t])}</a>`).join(", ");
  const share = encodeURIComponent(`${s.title} ${url}`);
  // "Thank <name>" opens the letter page. Our team reads each letter before it goes to the storyteller's mailbox
  // (_workers/stories-thanks). Nothing is counted or shown on the page.
  const name = s.name ? esc(s.name) : "";
  const thanks = `<section class="st-thanks" aria-labelledby="st-thanks-h">
        <h2 id="st-thanks-h">${name ? `Did ${esc(possessive(s.name))} story help you?` : "Did this story help you?"}</h2>
        <a class="st-thanks__btn" href="../letter/?to=${s.slug}" data-thanks="${s.slug}" rel="nofollow">${name ? `Thank ${name}` : "Say thank you"}</a>
      </section>`;
  const ld = {
    article: true,
    graph: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Article",
          "@id": `${url}#article`,
          url,
          headline: s.title,
          description: desc,
          image,
          datePublished: s.published,
          author: { "@type": "Person", name: who(s) },
          ...(s.toldTo ? { contributor: { "@type": "Person", name: s.toldTo } } : {}),
          publisher: { "@id": `${SITE}/#organization` },
          isPartOf: { "@id": `${SITE}/stories/#webpage` },
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Gratitude", item: `${SITE}/` },
            { "@type": "ListItem", position: 2, name: "Gratitude stories", item: `${SITE}/stories/` },
            { "@type": "ListItem", position: 3, name: s.title, item: url },
          ],
        },
      ],
    },
  };
  return `${head({ title, shareTitle: s.title, desc, url, image, imageAlt, prefix, ld })}
<body class="home-page site-page st-page">
  ${header(prefix)}
  <main>
    <article class="st-story">
      <header class="st-story__head"><div class="auto__container"><p class="st-eyebrow"><a href="../">Gratitude stories</a></p><h1>${esc(s.title)}</h1>${s.subtitle ? `<p class="st-story__sub">${esc(s.subtitle)}</p>` : ""}<p class="st-story__facts">${esc(who(s))}${facts(s) ? ` · ${facts(s)}` : ""}</p>${warning}</div></header>
      <div class="auto__container st-story__top${hero ? "" : " st-story__top--nophoto"}">${hero}<div class="st-story__intro"><blockquote class="st-story__quote"><p>“${esc(s.quote)}”</p></blockquote><dl class="st-summary"><div><dt>What happened</dt><dd>${esc(s.hard)}</dd></div><div><dt>What helped</dt><dd>${esc(s.practice)}</dd></div></dl></div></div>
      <div class="auto__container"><div class="st-story__body">${body}${thanks}<p class="st-credit">${credit(s)} More stories about ${themeLinks}.</p>
      <div class="st-share" aria-label="Share this story"><span>Share this story</span><button type="button" data-share="${url}" data-title="${esc(s.title)}" hidden>Share</button><a href="https://wa.me/?text=${share}" target="_blank" rel="noopener">WhatsApp</a><a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener">Facebook</a><a href="https://x.com/intent/post?text=${share}" target="_blank" rel="noopener">X</a><button type="button" data-copy="${url}">Copy link</button></div></div></div>
    </article>
    <section class="st-list st-list--more" aria-labelledby="st-more"><div class="auto__container"><h2 id="st-more">More stories like this</h2><ul class="st-grid">${more}</ul><p><a class="st-all" href="../">See all ${stories.length} stories</a></p></div></section>
    ${invite(prefix)}
  </main>
  ${siteFooter(prefix)}
  <script src="${prefix}js/stories.js?v=6" defer></script>
</body>
</html>
`;
}

// ---------- /stories/letter/ and /stories/mailbox/ ----------
// Both are the same page: js/letters.js starts at the letter or at the mailbox. They load no analytics, because the
// mailbox link is private, and search engines are told to leave them out.
const LETTER_PAGES = { letter: "Write a letter", mailbox: "Your letters" };
const lettersBody = fs.readFileSync("scripts/stories/letters.html", "utf8").replace(/^<!--.*?-->\n/s, "");
function letterPage(page) {
  const names = JSON.stringify(Object.fromEntries(stories.map((s) => [s.slug, s.name || null]))).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="en" data-page="${page}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>${LETTER_PAGES[page]} | Gratitude stories</title>
  <meta name="robots" content="noindex" />
  <meta name="theme-color" content="#fbeeee" />
  <link rel="icon" type="image/png" href="../../favicon.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Lora:wght@400;500&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../../css/letters.css?v=1" />
</head>
<body>
${lettersBody}${page === "letter" ? `<script type="application/json" id="names">${names}</script>\n` : ""}<noscript><p style="padding: 24px">Please turn on JavaScript to ${page === "letter" ? "write a letter" : "open your mailbox"}.</p></noscript>
<script src="../../js/letters.js?v=1"></script>
</body>
</html>
`;
}

fs.mkdirSync("stories", { recursive: true });
fs.writeFileSync("stories/index.html", listPage());
// The thank-you Worker only accepts these slugs, and uses the names in its Slack posts. Redeploy it after adding a story.
fs.writeFileSync("_workers/stories-thanks/src/slugs.json", JSON.stringify(Object.fromEntries(stories.map((s) => [s.slug, s.name || "Anonymous"])), null, 1) + "\n");
for (const s of stories) {
  fs.mkdirSync(`stories/${s.slug}`, { recursive: true });
  fs.writeFileSync(`stories/${s.slug}/index.html`, storyPage(s));
}
for (const page of Object.keys(LETTER_PAGES)) {
  fs.mkdirSync(`stories/${page}`, { recursive: true });
  fs.writeFileSync(`stories/${page}/index.html`, letterPage(page));
}
// Remove pages for stories that were taken out of stories.json.
for (const d of fs.readdirSync("stories", { withFileTypes: true })) {
  if (d.isDirectory() && !seen.has(d.name) && !LETTER_PAGES[d.name]) fs.rmSync(`stories/${d.name}`, { recursive: true });
}
// Keep the stories block in sitemap.xml in step. The pages went up on LAUNCH; a story published later uses its own date.
const LAUNCH = "2026-12-12";
const lastmod = (s) => (s.published > LAUNCH ? s.published : LAUNCH);
const urls = [`  <url><loc>${SITE}/stories/</loc><lastmod>${[LAUNCH, ...stories.map(lastmod)].sort().at(-1)}</lastmod></url>`]
  .concat(stories.map((s) => `  <url><loc>${SITE}/stories/${s.slug}/</loc><lastmod>${lastmod(s)}</lastmod></url>`));
const block = `  <!-- stories:start (written by scripts/build-stories.mjs) -->\n${urls.join("\n")}\n  <!-- stories:end -->`;
let sitemap = fs.readFileSync("sitemap.xml", "utf8");
sitemap = sitemap.includes("<!-- stories:start")
  ? sitemap.replace(/  <!-- stories:start[\s\S]*?<!-- stories:end -->/, block)
  : sitemap.replace("</urlset>", `${block}\n</urlset>`);
fs.writeFileSync("sitemap.xml", sitemap);
console.log(`Built /stories/ and ${stories.length} story pages, and updated sitemap.xml.`);
