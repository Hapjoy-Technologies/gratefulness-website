// GET /<token>  every letter one person has written to storytellers, newest first.
// The token is the private link (secret PEOPLE). No email address is ever shown, and nothing here writes to the database.
import names from "../../stories-thanks/src/slugs.json";

const SITE = "https://www.gratefulness.me";
const BLOG = "https://blog.gratefulness.me";
// What we know about a letter's story. sentUntil: letters written before this time have been emailed to the storyteller.
const STORIES = {
  "kim-tea": { title: "Kim was in debt and close to quitting school", sentUntil: "2026-12-20T05:35:47Z" },
  "helen-redundant": { title: "In a few months, Helen faced a breakup, a car accident and redundancy", sentUntil: "2026-12-28T05:19:41Z" },
  "blog/story-from-darkness-to-gratitude": { to: "the writer of “From Darkness to Gratitude”", title: "From Darkness to Gratitude", unknownWriter: true },
};
const COUNT = ["", "one letter", "two letters", "three letters", "four letters", "five letters", "six letters", "seven letters", "eight letters", "nine letters"];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function letter(row, tz) {
  const known = STORIES[row.slug] || {};
  const blog = row.slug.startsWith("blog/");
  const to = known.to || names[row.slug] || "a storyteller";
  const url = blog ? `${BLOG}/${row.slug.slice(5)}/` : `${SITE}/stories/${row.slug}/`;
  const date = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone: tz }).format(new Date(row.created_at));
  let status = "Someone from our team reads every letter before passing it on.";
  if (known.unknownWriter) status = "The writer didn’t leave a name or email with us, so we can’t send this one on. We’ve kept it here for you.";
  else if (known.sentUntil && row.created_at <= known.sentUntil) status = `We’ve sent your letter to ${to}.`;
  return `<article>
  <h2>To ${esc(to)}</h2>
  <p class="meta">${esc(date)} · <a href="${esc(url)}">${known.unknownWriter || !known.title ? "Read the story again" : esc(known.title)}</a></p>
  <p class="note">${row.note ? esc(row.note) : "You sent a thank-you."}</p>
  <p class="status">${esc(status)}</p>
</article>`;
}

function page(title, body) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>${esc(title)}</title>
<link rel="icon" type="image/png" href="${SITE}/favicon.png" />
<link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Lora:wght@400;500&display=swap" rel="stylesheet" />
<style>
:root { color-scheme: light dark; --paper: #fffdfb; --ink: #2e2440; --soft: #5d5470; --rasp: #a63c74; --blush: #fbeeee; --mint: #dcf4e3; --lilac: #ece6ff; --butter: #fff5cc; }
@media (prefers-color-scheme: dark) { :root { --paper: #1c1622; --ink: #ebe3dc; --soft: #b9aebf; --rasp: #e799bf; --blush: #271e2d; --mint: #1b2b25; --lilac: #282139; --butter: #33271c; } }
* { box-sizing: border-box; margin: 0; }
body { background: var(--paper); color: var(--ink); font: 400 16px/1.5 Inter, system-ui, sans-serif; -webkit-text-size-adjust: 100%; }
main { max-width: 640px; margin: 0 auto; padding: 28px 20px 64px; }
.brand { display: inline-flex; align-items: center; gap: 10px; color: var(--ink); font-weight: 600; text-decoration: none; }
h1, h2 { font-family: Lora, Georgia, serif; font-weight: 500; line-height: 1.25; overflow-wrap: anywhere; }
h1 { font-size: 36px; margin: 40px 0 8px; }
.intro { color: var(--soft); font-size: 17px; }
article { border-radius: 18px; padding: 24px 22px; margin-top: 20px; background: var(--blush); }
article:nth-of-type(4n+2) { background: var(--mint); } article:nth-of-type(4n+3) { background: var(--lilac); } article:nth-of-type(4n+4) { background: var(--butter); }
h2 { font-size: 24px; }
.meta, .status { color: var(--soft); font-size: 15px; }
.meta { margin-top: 6px; }
.note { font: 400 19px/1.6 Lora, Georgia, serif; white-space: pre-line; overflow-wrap: anywhere; margin: 18px 0; }
a { color: var(--rasp); text-underline-offset: 3px; } a:focus-visible { outline: 2px solid var(--rasp); outline-offset: 3px; border-radius: 4px; }
.end { margin-top: 36px; color: var(--soft); } .end p + p { margin-top: 10px; }
</style>
</head>
<body><main><a class="brand" href="${SITE}/"><img src="${SITE}/images/logo.svg" alt="" width="36" height="36" />Gratitude</a>
${body}
</main></body></html>`;
}

function html(status, title, body) {
  return new Response(page(title, body), {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex, nofollow",
      "referrer-policy": "no-referrer",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; img-src https://www.gratefulness.me; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    },
  });
}

export default {
  async fetch(request, env) {
    if (request.method !== "GET" && request.method !== "HEAD") return new Response("Use GET", { status: 405, headers: { allow: "GET, HEAD" } });
    const token = new URL(request.url).pathname.slice(1).replace(/\/$/, "");
    const people = JSON.parse(env.PEOPLE || "{}");
    const person = /^[\w-]{24,64}$/.test(token) && Object.hasOwn(people, token) ? people[token] : null;
    if (!person) return html(404, "Your letters", `<h1>This link doesn’t work</h1><p class="intro">Please open the link from our email again. If it still doesn’t work, write to team@gratefulness.me.</p>`);

    const rows = (await env.DB.prepare("SELECT slug, note, created_at FROM thanks WHERE email = ? AND status != 'held' ORDER BY created_at DESC, id DESC").bind(person.email).all()).results;
    const intro = rows.length ? `You’ve written ${COUNT[rows.length] || `${rows.length} letters`} to people who shared their stories. They’re all here.` : "When you thank someone for their story, your letter will be here.";
    return html(200, `Your letters, ${person.name}`, `<h1>Your letters, ${esc(person.name)}</h1>
<p class="intro">${intro}</p>
${rows.map((r) => letter(r, person.tz)).join("\n")}
<div class="end"><p><a href="${SITE}/stories/">Read more stories</a></p><p>Anyone with this link can open this page, so keep it to yourself.</p></div>`);
  },
};
