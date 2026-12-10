// Builds /features/, /pricing/, /download/, /about/ and /changelog/ (iOS + Android), and applies the shared footer to the
// homepage and the affirmation pages. Run: node scripts/generate-site-pages.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { siteFooter } from "./site-footer.mjs";
import { appStoreHref, playHref } from "./store-links.mjs";
import * as changelog from "./changelog-data.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "https://www.gratefulness.me";
const org = { "@id": `${origin}/#organization` };

// Store badges. `prefix` is the path to the site root; `extra` adds attributes to each <img>; `campaign` tags the links (ct=site-<campaign>).
const storeLinks = {
  android: (prefix, extra, campaign) => `<a class="store-btn" href="${playHref(campaign)}" target="_blank" rel="noopener"><img src="${prefix}images/google-play.svg" alt="Get it on Google Play" width="180" height="54"${extra} /></a>`,
  ios: (prefix, extra, campaign) => `<a class="store-btn" href="${appStoreHref(campaign)}" target="_blank" rel="noopener"><img src="${prefix}images/app-store.svg" alt="Download on the App Store" width="180" height="54"${extra} /></a>`,
};
const storeButtons = (prefix, stores = ["android", "ios"], extra = "", campaign = "web") => `<div class="store-buttons" role="group" aria-label="Download the Gratitude app">${stores.map((s) => storeLinks[s](prefix, extra, campaign)).join("")}</div>`;
const stores = (campaign) => storeButtons("../", undefined, "", campaign);
// Escapes text for use inside a double-quoted HTML attribute.
const attr = (text) => String(text).replace(/&/g, "&amp;").replace(/"/g, "&quot;");

const page = ({ slug, title, description, h1, intro, body, type = "WebPage", extraSchema = [], headExtra = "", crumb = h1, parents = [], css = "" }) => {
  const prefix = "../".repeat(slug.split("/").length);
  const url = `${origin}/${slug}/`;
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": type, "@id": `${url}#webpage`, url, name: title, description, isPartOf: { "@id": `${origin}/#website` }, about: { "@id": `${origin}/#app` }, publisher: org },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Gratitude", item: `${origin}/` },
        ...parents.map(([name, item], i) => ({ "@type": "ListItem", position: i + 2, name, item: `${origin}/${item}/` })),
        { "@type": "ListItem", position: parents.length + 2, name: crumb, item: url },
      ] },
      ...extraSchema,
    ],
  };
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <meta name="description" content="${attr(description)}" />
  <link rel="canonical" href="${url}" />
  <link rel="icon" type="image/png" href="${prefix}favicon.png" />
  <link rel="apple-touch-icon" href="${prefix}images/apple-touch-icon.png" />
  <meta name="theme-color" content="#fbeeee" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Gratitude" />
  <meta property="og:title" content="${attr(title)}" />
  <meta property="og:description" content="${attr(description)}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${origin}/images/og-gratitude-v2.jpg" />
  <meta property="og:image:width" content="2400" />
  <meta property="og:image:height" content="1260" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="apple-itunes-app" content="app-id=1372575227" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Lora:wght@400..700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="${prefix}css/main.css?v=site2" />
  <script>(function(u){var d=document.documentElement;if(/iPhone|iPad|iPod/.test(u))d.classList.add("is-ios");else if(/Android/.test(u))d.classList.add("is-android")})(navigator.userAgent)</script>
  <link rel="stylesheet" href="${prefix}css/site.css?v=3" />
  <link rel="stylesheet" href="${prefix}css/home.css?v=23" />${css}
  <script type="application/ld+json">${JSON.stringify(schema)}</script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-5B0WGJZT0D"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag("js",new Date());gtag("config","G-5B0WGJZT0D");</script>
  <script async src="https://plausible.io/js/pa-bLydEOQt7HklO79Cjiv7A.js"></script>
  <script>window.plausible=window.plausible||function(){(plausible.q=plausible.q||[]).push(arguments)},plausible.init=plausible.init||function(i){plausible.o=i||{}};plausible.init()</script>
</head>
<body class="home-page site-page">
  <header class="header"><div class="auto__container"><div class="header__inner"><a href="${prefix}" class="header__inner-logo" aria-label="Gratitude home"><img src="${prefix}images/logo.svg" alt="" width="46" height="46" /><span>Gratitude</span></a><nav class="header__nav" aria-label="Main navigation"><a href="${prefix}affirmations/">Affirmations</a><a href="${prefix}visionboard/">Vision board</a><a class="header__nav-cta" href="${prefix}download/">Get the app</a></nav></div></div></header>
  <main class="home-sections">
    <section class="home-page-head"><div class="auto__container home-narrow"><h1>${h1}</h1><p>${intro}</p>${headExtra}</div></section>
${body}
  </main>
  ${siteFooter(prefix)}${slug === "download" ? "" : `
  ${appBanner("Gratitude: Self-Care Journal")}`}
</body>
</html>
`;
};

const section = (id, h2, html) => `    <section class="home-section" aria-labelledby="${id}"><div class="auto__container home-narrow"><h2 id="${id}">${h2}</h2>${html}</div></section>`;
const list = (items) => `<ul class="home-list">${items.map((i) => `<li>${i}</li>`).join("")}</ul>`;
const pills = (items) => `<ul class="home-pills">${items.map((i) => `<li>${i}</li>`).join("")}</ul>`;
const phone = (file, alt) => `<figure class="home-phone"><img src="../images/app/${file}.webp" alt="${alt}" width="603" height="1311" loading="lazy" decoding="async" /></figure>`;
const band = (id, cls, h2, line, items, link, shot) => `    <section id="${id}" class="home-feature${cls}" aria-labelledby="h-${id}"><div class="auto__container home-feature__inner"><div class="home-feature__text"><h2 id="h-${id}">${h2}</h2><p class="home-feature__sub">${line}</p>${list(items)}${link}</div><div class="home-phones home-phones--one">${shot}</div></div></section>`;
const cta = (title, text, campaign) => `    <section class="home-cta" aria-labelledby="cta"><div class="auto__container"><h2 id="cta">${title}</h2><p>${text}</p>${stores(campaign)}</div></section>`;
const plans = `    <section class="home-section" aria-label="Plans"><div class="auto__container"><div class="home-grid home-grid--two"><div class="home-panel"><h2 class="home-panel__title">Free</h2><p class="home-plan-price">$0</p>${list(["Gratitude journal with prompts and reminders", "One photo per entry", "Free affirmations, plus your own", "One vision board", "Backup and sync"])}</div><div class="home-panel"><h2 class="home-panel__title">Gratitude Pro</h2><p class="home-plan-price">$39.99 a year <span>or $6.99 a month</span></p>${list(["Everything in Free", "Up to five photos per entry", "600+ premium affirmations", "Unlimited vision boards", "Your journal as a PDF", "More backgrounds and fonts"])}</div></div><p class="home-plan-note">US prices. Prices vary by country.</p></div></section>`;

const pages = [
  {
    slug: "features",
    title: "Gratitude App Features: Journal, Affirmations, Vision Boards",
    description: "What you can do in the Gratitude app: a gratitude journal with prompts and voice entries, affirmations with music, Daily Zen quotes and vision boards.",
    h1: "Gratitude app features",
    intro: "One app for iPhone and Android, with four tools that work together.",
    type: "CollectionPage",
    body: [
      band("gratitude-journal", "", "Gratitude journal", "Write a few lines a day, in your own way.", ["Hundreds of journal prompts", "Reminders with prompts to help you build the habit", "Photos on your entries: one on the free plan, up to five with Pro", "Record an entry in your voice", "A journal streak to keep you going", "Backgrounds and fonts for your entries, with more in Pro", "Download your journal as a PDF with Pro"], `<a href="https://blog.gratefulness.me/how-to-start-gratitude-journaling/">How to start a gratitude journal</a>`, phone("gratitude-journal-sunset", "Gratitude journal entries: a rooftop at sunset, a voice note, and a list about market apples and hydrangeas with photos of them")),
      band("affirmations", " home-feature--flip", "Affirmations", "Read or listen, whatever you need today.", ["Hundreds of affirmations", "Folders by topic, such as sleep, healing and confidence", "Write your own affirmations", "Add music, or record them in your voice", "600+ premium affirmations with Pro"], `<a href="../affirmations/">Browse affirmations by topic</a>`, phone("affirmations-folders", "Illustrated affirmation folders in the Gratitude app, including Sleep Better and Cleanse Mind")),
      band("daily-zen", "", "Daily Zen", "Something new to read every day.", ["Gratitude and motivation quotes", "Thought switch ideas", "Thank you cards", "Affirmations and blog articles", "Real stories of people who changed their mindset with gratitude"], `<a href="https://blog.gratefulness.me/tag/inspirational-stories/">Read gratitude stories</a>`, phone("daily-zen-cards", "Daily Zen cards with the affirmation I make space for things that delight me, and a thought switch")),
      band("vision-board", " home-feature--flip", "Vision boards", "Keep your goals where you can see them.", ["Build a board from photos, quotes and affirmations", "Organise it into sections with goal ideas", "Play your board as a video with music", "One board on the free plan, unlimited with Pro"], `<a href="../visionboard/">Try the free vision board maker on the web</a>`, phone("vision-board-home", "A vision board called Our first home together, with taped photo prints")),
      section("f-data", "Backup, sync and Apple Health", list(["Back up to your own Google Drive on iPhone and Android", "Sync across Apple devices with iCloud", "No account needed", "Your entries live on your device, so deleting the app without a backup deletes them", "On iPhone, you can choose to save mindful minutes to Apple Health"])),
      cta("Free to download.", `See <a href="../pricing/">what's free and what's in Pro</a>.`, "features"),
    ].join("\n"),
  },
  {
    slug: "pricing",
    title: "Gratitude App Pricing: Free and Gratitude Pro",
    description: "The Gratitude app is free to download and use. Gratitude Pro costs $39.99 a year or $6.99 a month in the US, with a free trial on the yearly plan for eligible users.",
    h1: "Gratitude pricing",
    intro: "Free to download and use. Gratitude Pro is optional.",
    extraSchema: [{ "@type": "SoftwareApplication", "@id": `${origin}/#app`, name: "Gratitude", operatingSystem: "Android, iOS", applicationCategory: "LifestyleApplication", aggregateRating: { "@type": "AggregateRating", ratingValue: "4.8", ratingCount: "260000", bestRating: "5" }, offers: [
      { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" },
      { "@type": "Offer", name: "Gratitude Pro yearly", price: "39.99", priceCurrency: "USD" },
      { "@type": "Offer", name: "Gratitude Pro monthly", price: "6.99", priceCurrency: "USD" },
    ] }],
    body: [
      plans,
      `    <section class="home-section" aria-labelledby="p-faq"><div class="auto__container"><h2 id="p-faq">Pricing questions</h2><div class="home-faq"><div><h3>Do prices change by country?</h3><p>Yes. The App Store or Google Play shows the price for your country before you pay.</p></div><div><h3>Is there a free trial?</h3><p>The yearly plan includes a free trial for eligible users. You aren't charged until the trial ends.</p></div><div><h3>How do I cancel?</h3><p>Turn off renewal in your App Store or Google Play account settings at least 24 hours before the current period ends.</p></div><div><h3>Do you store my card details?</h3><p>No. The App Store or Google Play handles your payment.</p></div></div></div></section>`,
      cta("Start for free.", "Free on iPhone and Android. No account needed.", "pricing"),
    ].join("\n"),
  },
  {
    slug: "download",
    title: "Download the Gratitude App for iPhone and Android",
    description: "Download Gratitude, the free journal, affirmations and vision board app for iPhone and Android. Rated 4.8 out of 5 from over 260,000 ratings.",
    h1: "Download Gratitude",
    intro: "Free on iPhone and Android, with no account needed.",
    headExtra: `${stores("download")}<p class="home-page-head__proof">Rated 4.8 out of 5 from over 260,000 ratings, with over 8 million downloads.</p>`,
    body: [
      `    <section class="home-gallery" aria-label="Inside the app"><div class="auto__container"><div class="home-gallery__row">${phone("gratitude-journal-sunset", "Gratitude journal entries: a rooftop at sunset, a voice note, and a list about market apples and hydrangeas with photos of them")}${phone("affirmations-folders", "Illustrated affirmation folders")}${phone("daily-zen-cards", "Daily Zen cards")}${phone("vision-board-home", "A vision board with taped photo prints")}</div></div></section>`,
      `    <section class="home-section" aria-labelledby="d-web"><div class="auto__container home-faq"><div><h2 id="d-web">On a computer?</h2><p>The journal is a phone app, but the <a href="../visionboard/">free vision board maker</a> runs in your browser.</p></div><div><h2>Before you download</h2><p>See <a href="../features/">what's in the app</a> and <a href="../pricing/">what's free</a>.</p></div></div></section>`,
    ].join("\n"),
  },
  {
    slug: "about",
    title: "About Gratitude and Hapjoy Technologies",
    description: "Gratitude is a self-care app made by Hapjoy Technologies Pvt. Ltd., a small team in India. It was founded by Pritesh Sankhe in 2018.",
    h1: "About Gratitude",
    intro: "We help people notice what's good in their lives.",
    type: "AboutPage",
    body: [
      `    <section class="home-maker" aria-label="How Gratitude started"><div class="auto__container"><img class="home-maker__photo" src="../images/pritesh-sankhe.webp" alt="Pritesh Sankhe, founder of Gratitude" width="480" height="480" /><blockquote>&ldquo;I built this app out of a personal need to cope with a tough time.&rdquo;</blockquote><p class="home-maker__name">Pritesh Sankhe, founder</p><p class="home-maker__team">Pritesh began a daily gratitude practice during a hard period in 2017, and founded Gratitude in 2018.</p><p class="home-maker__links"><a href="https://blog.gratefulness.me/pritesh-gratitude-story/">Read the story</a></p></div></section>`,
      `    <section class="home-privacy" aria-labelledby="a-facts"><div class="auto__container"><h2 id="a-facts">Gratitude at a glance</h2><div class="home-privacy__grid"><div><h3>8M+ downloads</h3><p>On iPhone and Android.</p></div><div><h3>4.8 out of 5</h3><p>From over 260,000 ratings.</p></div><div><h3>Since 2018</h3><p>Made by Hapjoy Technologies Pvt. Ltd., a small team in India.</p></div></div></div></section>`,
      `    <section class="home-section" aria-labelledby="a-recognition"><div class="auto__container"><h2 id="a-recognition">Recognition</h2><div class="home-faq"><div><h3>Google Play Editors' Choice</h3><p>Gratitude carries the Editors' Choice badge on <a href="${playHref("about-editors-choice")}&amp;hl=en_US&amp;gl=US">Google Play</a> in the US.</p></div><div><h3>Featured on the App Store</h3><p>The App Store told our story in <a href="https://apps.apple.com/us/story/id1818561810">Building a more resilient world</a>, a Meet the Developer feature from August 2025.</p></div></div></div></section>`,
      section("a-contact", "Get in touch", `<p>Email us at <a href="mailto:team@gratefulness.me">team@gratefulness.me</a>, or read the <a href="https://faqs.gratefulness.me/">FAQs</a>.</p>`),
    ].join("\n"),
  },
];

// What's new: /changelog/ plus one page per platform, built from scripts/changelog-data.mjs.
const platforms = {
  ios: { name: "iPhone", label: "iOS", storeName: "App Store", other: "android", releases: changelog.ios },
  android: { name: "Android", label: "Android", storeName: "Google Play", other: "ios", releases: changelog.android },
};
// "2026-01-28" → January 28, 2026; "2025-09" → September 2025. Ranges share the year when they can.
const dateParts = (d) => {
  const [y, m, day] = d.split("-").map(Number);
  return { y, day, month: new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" }) };
};
const dayMonth = ({ month, day }) => (day ? `${month} ${day}` : month);
const releaseDate = (from, until) => {
  const a = dateParts(from);
  if (!until) return a.day ? `${dayMonth(a)}, ${a.y}` : `${a.month} ${a.y}`;
  const b = dateParts(until);
  const end = b.day ? `${dayMonth(b)}, ${b.y}` : `${b.month} ${b.y}`;
  if (a.y === b.y && a.month === b.month && a.day && b.day) return `${a.month} ${a.day} – ${b.day}, ${b.y}`;
  if (a.y === b.y) return `${dayMonth(a)} – ${end}`;
  return `${a.day ? `${dayMonth(a)}, ${a.y}` : `${a.month} ${a.y}`} – ${end}`;
};
const versionId = (v) => `v${v.split(" ")[0].replace(/\./g, "-")}`;
// Stop the build on bad release data instead of shipping a broken page.
for (const [key, p] of Object.entries(platforms)) {
  const ids = new Set();
  for (const r of p.releases) {
    const where = `changelog ${key} ${r.version}`;
    const id = versionId(r.version);
    if (ids.has(id)) throw new Error(`${where}: duplicate anchor #${id}`);
    ids.add(id);
    for (const d of [r.date, r.until].filter(Boolean)) if (!/^\d{4}-\d{2}(-\d{2})?$/.test(d)) throw new Error(`${where}: date "${d}" isn't YYYY-MM or YYYY-MM-DD`);
    if (r.until && r.until < r.date) throw new Error(`${where}: until is before date`);
    if (!r.title || !r.summary || !Array.isArray(r.items)) throw new Error(`${where}: needs title, summary and items`);
    if (r.image && !r.alt) throw new Error(`${where}: image needs alt text`);
    if (r.image && !fs.existsSync(path.join(root, "images", "changelog", `${r.image}.webp`))) throw new Error(`${where}: images/changelog/${r.image}.webp not found`);
  }
}
const releaseMeta = (r) => `<p class="cl-meta"><span class="cl-version">${r.version}</span><time datetime="${r.date}">${releaseDate(r.date, r.until)}</time>${r.status ? `<span class="cl-status">${r.status}</span>` : ""}</p>`;
// The first image on a page is usually on screen at load, so only later ones are lazy.
const releaseShot = (r, eager) => (r.image ? `<figure class="cl-shot"><img src="../../images/changelog/${r.image}.webp" alt="${attr(r.alt)}" width="1600" height="1000"${eager ? "" : ' loading="lazy"'} decoding="async" /></figure>` : "");
const release = (r, eager) => `<article class="cl-release" id="${versionId(r.version)}">${releaseMeta(r)}<h2><a href="#${versionId(r.version)}">${r.title}</a></h2>${releaseShot(r, eager)}<p class="cl-summary">${r.summary}</p>${r.items.length ? `<ul>${r.items.map((i) => `<li>${i}</li>`).join("")}</ul>` : ""}</article>`;
const changelogCss = (prefix) => `<link rel="stylesheet" href="${prefix}css/changelog.css?v=4" />`;
const platformSwitch = (current) => `<nav class="cl-switch" aria-label="Platform">${Object.entries(platforms).map(([key, p]) => key === current ? `<span aria-current="page">${p.name}</span>` : `<a href="../${key}/">${p.name}</a>`).join("")}</nav>`;
const changelogPages = [
  {
    slug: "changelog",
    title: "What's New in Gratitude: iPhone and Android Updates",
    description: "Every update to the Gratitude app on iPhone and Android: new features, improvements and fixes, newest first.",
    h1: "What's new in Gratitude",
    intro: "Every update to the app, newest first.",
    crumb: "What's new",
    css: changelogCss("../"),
    body: `    <section class="home-section" aria-label="Platforms"><div class="auto__container"><div class="cl-platforms">${Object.entries(platforms).map(([key, p]) => {
      const latest = p.releases[0];
      return `<a class="cl-platform" href="${key}/"><span class="cl-platform__name">${p.name}</span>${releaseMeta(latest)}<span class="cl-platform__title">${latest.title}</span><span class="cl-platform__more">All ${p.name} updates <span aria-hidden="true">→</span></span></a>`;
    }).join("")}</div></div></section>`,
  },
  ...Object.entries(platforms).map(([key, p]) => ({
    slug: `changelog/${key}`,
    title: `What's New in Gratitude for ${p.name}: ${p.label === p.name ? "" : `${p.label} `}Release Notes`,
    description: `Every update to the Gratitude app on ${p.name}, newest first: new features, improvements and fixes, from version ${p.releases.at(-1).version.split(" ")[0]} to ${p.releases[0].version}.`,
    h1: `What's new on ${p.name}`,
    intro: `Every update to Gratitude on ${p.name}, newest first.`,
    headExtra: platformSwitch(key),
    crumb: p.name,
    parents: [["What's new", "changelog"]],
    type: "CollectionPage",
    css: changelogCss("../../"),
    body: [
      `    <section class="home-section cl-list" aria-label="${p.name} updates"><div class="auto__container home-narrow">${p.releases.map((r, i) => release(r, i === p.releases.findIndex((x) => x.image))).join("")}<p class="cl-note">Small updates with fixes only are grouped together. Looking for the ${platforms[p.other].name} app? See <a href="../${p.other}/">${platforms[p.other].name} updates</a>.</p></div></section>`,
      `    <section class="home-cta" aria-labelledby="cta"><div class="auto__container"><h2 id="cta">Get the latest version.</h2><p>Free on the ${p.storeName}.</p>${storeButtons("../../", [key], "", `changelog-${key}`)}</div></section>`,
    ].join("\n"),
  })),
];
pages.push(...changelogPages);

for (const p of pages) {
  const dir = path.join(root, p.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), page(p));
}

// The thin "Open app" bar for phone browsers that don't show Apple's banner (see js/app-banner.js).
function appBanner(line) {
  return `<script src="/js/app-banner.js" data-app="gratitude" data-icon="/images/logo.svg" data-line="${attr(line)}" defer></script>`;
}

// Shared footer on the homepage and on the generated affirmation pages.
const footerPattern = /<footer class="footer footer--home[\s\S]*?<\/footer>/;
const apply = (file, prefix) => {
  const html = fs.readFileSync(file, "utf8");
  if (!footerPattern.test(html)) throw new Error(`No footer in ${file}`);
  fs.writeFileSync(file, html.replace(footerPattern, () => siteFooter(prefix)));
};
// Brings the output of generate-affirmation-pages.mjs in line with the shared style. Safe to run repeatedly.
const FONTS = "family=Inter:wght@400;500;600;700;800&amp;family=Lora:wght@400..700&amp;display=swap";
const applyAffirmationStyle = (file, prefix, hub) => {
  let html = fs.readFileSync(file, "utf8");
  html = html.replace(/family=Inter:wght@[^"]*display=swap/, FONTS);
  html = html.replace(/\s*<link rel="stylesheet" href="[^"]*css\/site\.css[^"]*" \/>/, "");
  html = html.replace(/<script>\(function\(u\)\{var d=document[^<]*<\/script>/, "");
  html = html.replace("</head>", `<script>(function(u){var d=document.documentElement;if(/iPhone|iPad|iPod/.test(u))d.classList.add("is-ios");else if(/Android/.test(u))d.classList.add("is-android")})(navigator.userAgent)</script></head>`);
  html = html.replace(/(<link rel="stylesheet" href="[^"]*css\/main\.css[^"]*" \/>)/, `$1<link rel="stylesheet" href="${prefix}css/site.css?v=3" />`);
  html = html.replace(/css\/affirmations\.css\?v=\d+/, "css/affirmations.css?v=17").replace(/css\/affirmation-detail\.css\?v=\d+/, "css/affirmation-detail.css?v=12");
  html = html.replace(/\s*<div class="pageWrapper__(left|right)">.*?<\/div>/g, "");
  html = html.replace(/<nav class="header__nav" aria-label="Main navigation">[\s\S]*?<\/nav>/, `<nav class="header__nav" aria-label="Main navigation"><a href="${prefix}affirmations/">Affirmations</a><a href="${prefix}visionboard/">Vision board</a><a class="header__nav-cta" href="${prefix}download/">Get the app</a></nav>`);
  const folder = html.match(/class="detail-cover" style="--card-bg:(#[0-9A-Fa-f]{6})"/);
  html = html.replace(/<body class="[^"]*"[^>]*>/, hub ? `<body class="site-page affirmations-page">` : `<body class="site-page affirmations-page detail-page"${folder ? ` style="--folder:${folder[1]}"` : ""}>`);
  // Safari's App Store banner and the "Open app" bar for other phone browsers.
  html = html.replace(/\s*<meta name="apple-itunes-app"[^>]*>/, "").replace("</head>", `<meta name="apple-itunes-app" content="app-id=1372575227" /></head>`);
  html = html.replace(/<script src="\/js\/app-banner\.js"[^>]*><\/script>/, "").replace("</body>", `${appBanner("Gratitude: Self-Care Journal")}</body>`);
  if (!hub) {
    const slug = path.basename(path.dirname(file));
    html = html.replaceAll(`href="https://play.google.com/store/apps/details?id=com.northstar.gratitude"`, `href="${playHref("affirmations", { content: slug })}"`);
    html = html.replaceAll(`href="https://apps.apple.com/app/id1372575227"`, `href="${appStoreHref("affirmations")}"`);
  }
  if (hub) {
    html = html.replace(/<section class="aff-hero"[\s\S]*?<\/section>/, `<section class="aff-hero" aria-labelledby="page-title"><div class="auto__container aff-hero__inner"><div class="aff-hero__content"><h1 id="page-title">Positive affirmations for every part of you</h1><p class="aff-hero__intro">Choose what you need today, and take it at your own pace.</p><a class="aff-primary" href="#affirmation-library">Explore affirmations <span aria-hidden="true">↓</span></a></div><div class="aff-hero__phones" aria-hidden="true"><figure class="home-phone"><img src="${prefix}images/app/affirmations-folders.webp" alt="" width="603" height="1311" fetchpriority="high" /></figure><figure class="home-phone"><img src="${prefix}images/app/affirmations-sleep-better-folder.webp" alt="" width="603" height="1311" /></figure></div></div></section>`);
    html = html.replace(/<section class="(?:aff-cta|home-cta)"[\s\S]*?<\/section>/, `<section class="home-cta" aria-labelledby="aff-cta-title"><div class="auto__container"><h2 id="aff-cta-title">Carry these words with you.</h2><p>Listen, write your own and add music in the free app.</p>${storeButtons(prefix, undefined, ' loading="lazy"', "affirmations")}</div></section>`);
  }
  if (!hub) html = addMakeTheseYours(html, path.basename(path.dirname(file)));
  fs.writeFileSync(file, html);
};
// Each topic page links to its collection in the affirmation maker at /affirmations/. Safe to run repeatedly.
// The map is ALIASES in affirmations-web/scripts/collections_spec.py; keep the two in step.
const MAKER_COLLECTION = {"new-moon":"new-moon","new-month":"new-month","new-week":"monday","new-year":"new-year","root-chakra":"root-chakra","sacral-chakra":"sacral-chakra","solar-plexus-chakra":"solar-plexus-chakra","heart-chakra":"heart-chakra","throat-chakra":"throat-chakra","third-eye-chakra":"third-eye-chakra","crown-chakra":"crown-chakra","attract-money":"money","unfold-abundance":"money","grow-savings":"money","financial-freedom":"money","happy-marriage":"partner","loving-relationship":"love","manifest-love":"love","feel-hopeful":"happiness","feel-happy":"happiness","reduce-stress":"anxiety","feel-calmer":"calm","sleep-better":"sleep","let-go":"letting-go","forgive-others":"letting-go","for-forgiveness":"letting-go","realize-self-worth":"self-love","accept-yourself":"self-love","care-for-yourself":"self-love","feel-confident":"confidence","for-confidence":"confidence","be-successful":"success-at-work","growing-career":"success-at-work","feel-motivated":"motivation","express-gratitude":"gratitude","appreciate-body":"health","for-healing":"healing","heal-yourself":"healing","gentle-healing":"healing","for-mornings":"morning","daily-louise":"louise-hay","stronger-intuition":"spiritual","be-compassionate":"self-love","be-enthusiastic":"happiness","be-stronger":"confidence","cleanse-mind":"calm","embrace-emotions":"mental-health","embrace-inner-child":"healing","feel-fulfilled":"happiness","for-everyday":"today","for-happiness":"happiness","for-little-things":"gratitude","for-people":"gratitude","for-the-past":"letting-go","for-yourself":"self-love","gain-balance":"calm","happy-career":"success-at-work","healthy-family":"love","make-progress":"motivation","move-on-from-past":"letting-go","right-direction":"motivation","start-positively":"morning","supportive-friends":"positive-affirmations","team-harmony":"success-at-work","validate-yourself":"self-love","value-time":"motivation"};
const addMakeTheseYours = (html, slug) => {
  const id = MAKER_COLLECTION[slug];
  if (!id) return html;
  html = html.replace(/<div class="detail-make">[\s\S]*?<\/div><\/div>/, "");
  const block = `<div class="detail-make"><p>Pick the ones you like and save them as your lock screen, or print them as cards.</p><div><a class="aff-primary" href="../?c=${id}&amp;from=${slug}" data-maker-link="${id}">Make these yours</a></div></div>`;
  return html.replace(/(<ol class="detail-list">[\s\S]*?<\/ol>)/, `$1${block}`);
};
apply(path.join(root, "index.html"), "");
// /affirmations/index.html is the affirmation maker (affirmations-web repo, scripts/export.py). It has its own
// header and footer, so it is left alone here. Its files live in /affirmations/maker/, which has no index.html.
const affirmations = path.join(root, "affirmations");
for (const entry of fs.readdirSync(affirmations, { withFileTypes: true })) {
  const file = path.join(affirmations, entry.name, "index.html");
  if (entry.isDirectory() && fs.existsSync(file)) {
    apply(file, "../../");
    applyAffirmationStyle(file, "../../", false);
  }
}
console.log(`Built ${pages.length} pages and applied the shared footer.`);
