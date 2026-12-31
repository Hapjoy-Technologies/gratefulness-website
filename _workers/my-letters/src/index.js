// GET /<token>  one person's letters, newest first: letters to them wait in the garden mailbox, letters they sent are below it.
// The token is the private link (secret PEOPLE). No email address is ever shown, and nothing here writes to the database.
import names from "../../stories-thanks/src/slugs.json";
import { MAILBOX, POSTBOX, stamp, postmark } from "./art.js";

const SITE = "https://www.gratefulness.me";
const BLOG = "https://blog.gratefulness.me";
// What we know about a letter's story. sentUntil: letters written before this time have been emailed to the storyteller.
// stamp + line: a picture from the story, and the storyteller's own words it comes from.
const STORIES = {
  "kim-tea": { sentUntil: "2026-12-20T05:35:47Z", stamp: "tea", line: "I’m grateful for tea." },
  "helen-redundant": { sentUntil: "2026-12-28T05:19:41Z", stamp: "journal", line: "Each journal entry became a step toward healing." },
  "blog/story-from-darkness-to-gratitude": { title: "From Darkness to Gratitude", unknownWriter: true, stamp: "sunrise", line: "like the sun rising after a long, stormy night" },
};
const COUNT = ["", "one letter", "two letters", "three letters", "four letters", "five letters", "six letters", "seven letters", "eight letters", "nine letters"];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const day = (at, tz, o) => new Intl.DateTimeFormat("en-US", { ...o, timeZone: tz }).format(new Date(at));

// One envelope with its letter. e: { id, toLabel, to, from, at, stamp, posted, text, after }
function envelope(e, tz) {
  return `<li class="item">
  <h3><button class="env" aria-expanded="true" aria-controls="${e.id}"><span class="to">${esc(e.toLabel || "To")}</span> <span class="name${e.to.length > 14 ? " long" : ""}">${esc(e.to)}</span> <span class="from">From ${esc(e.from)}</span>${stamp(e.stamp, e.id)}${e.posted ? postmark(day(e.at, tz, { month: "short", day: "numeric" }), day(e.at, tz, { year: "numeric" })) : ""}</button></h3>
  <div class="fold" id="${e.id}"><div class="clip"><div class="sheet">
    <p class="small">${day(e.at, tz, { month: "long", day: "numeric" })}</p>
    <p class="note">${esc(e.text)}</p>
    ${e.after ? `<div class="after small">${e.after}</div>` : ""}
  </div></div></div>
</li>`;
}

const received = (x, i, person) => envelope({ id: `r${i}`, to: person.name, from: x.from, at: x.at, posted: true, text: x.text }, person.tz);

function sent(row, i, person) {
  const known = STORIES[row.slug] || {};
  const to = known.title || names[row.slug] || "a storyteller";
  const url = row.slug.startsWith("blog/") ? `${BLOG}/${row.slug.slice(5)}/` : `${SITE}/stories/${row.slug}/`;
  const passedOn = !known.unknownWriter && known.sentUntil && row.created_at <= known.sentUntil;
  let status = "Someone from our team reads every letter before passing it on.";
  if (known.unknownWriter) status = "The writer didn’t leave a name or email with us, so we can’t send this one on. We’ve kept it here for you.";
  else if (passedOn) status = `We’ve sent your letter to ${to}.`;
  const whose = known.unknownWriter || !names[row.slug] ? "the" : `${to}’s`;
  const after = `<p>${esc(status)}</p>${known.line ? `<p>The stamp is from ${esc(whose)} story: “${esc(known.line)}”</p>` : ""}<p><a href="${esc(url)}">Read the story again</a></p>`;
  return envelope({ id: `s${i}`, toLabel: known.unknownWriter ? "To the writer of" : "To", to, from: person.name, at: row.created_at, stamp: known.stamp, posted: passedOn, text: row.note || "You sent a thank-you.", after }, person.tz);
}

const CSS = `
:root { color-scheme: light dark; --ground: #fbeeee; --ink: #2e2440; --soft: #5d5470; --rasp: #a63c74; --pill: #2e2440; --on: #fff; --w: min(100vw - 40px, 440px); --ease: cubic-bezier(.3,.8,.3,1); }
@media (prefers-color-scheme: dark) { :root { --ground: #1c1622; --ink: #ebe3dc; --soft: #b9aebf; --rasp: #e799bf; --pill: #ebe3dc; --on: #1c1622; } }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { background: var(--ground); color: var(--ink); font: 400 16px/1.5 Inter, system-ui, sans-serif; -webkit-text-size-adjust: 100%; overflow-x: hidden; }
main { width: var(--w); margin: 0 auto; padding: 44px 0 56px; }
h1, h2, h3 { font-family: Lora, Georgia, serif; font-weight: 500; line-height: 1.25; }
h1 { font-size: 34px; } h1, h2, .intro { text-align: center; } h2 { font-size: 28px; }
.intro { color: var(--soft); font-size: 17px; margin: 8px auto 0; max-width: 340px; text-wrap: balance; }
a { color: var(--rasp); text-underline-offset: 3px; }
:focus-visible { outline: 3px solid var(--rasp); outline-offset: 4px; border-radius: 7px; }
[hidden] { display: none !important; }
/* the mailbox */
#box { display: block; margin: 40px auto 0; border: 0; background: none; width: min(78%, 40vh); cursor: pointer; transition: width .5s var(--ease), margin .5s var(--ease); -webkit-tap-highlight-color: transparent; }
#box svg { display: block; width: 100%; overflow: visible; }
#flag, #door, #doorb { transform-box: fill-box; }
#flag { transform-origin: 6.5% 97%; transition: transform .4s ease-in-out; }
#door, #doorb { transform-origin: 50% 100%; }
#door { transition: transform .22s ease-in; }
#doorb { transform: scaleY(0); transition: transform .28s .22s cubic-bezier(.3,1.5,.5,1); }
#peek { transition: opacity .3s .5s; } .open #peek { opacity: 0; }
.open #flag { transform: rotate(90deg); } .open #door { transform: scaleY(0); } .open #doorb { transform: scaleY(-.36); }
.open #box { width: 150px; margin-top: 24px; cursor: default; transition-delay: .3s; }
#go { display: block; margin: 32px auto 0; border: 0; border-radius: 999px; background: var(--pill); color: var(--on); font: 600 17px Inter, system-ui, sans-serif; padding: 15px 28px; cursor: pointer; }
/* letters sent: the postbox, then the envelopes */
.sent { margin-top: 72px; } .postbox { display: block; width: 84px; margin: 0 auto 18px; }
/* the envelopes: a stack, each with its name and stamp showing */
ul { list-style: none; margin-top: 28px; }
.item { position: relative; isolation: isolate; transition: margin-top .45s var(--ease); }
.js .item + .item { margin-top: calc(var(--w) * -.25); }
.item + .item, .js .item.out + .item { margin-top: 26px; }
.js #in .item + .item { margin-top: 18px; } /* letters to you: always show who each one is from */
.env { position: relative; z-index: 1; display: block; width: 100%; height: calc(var(--w) * .62); border: 0; border-radius: 7px; background: #fffdfb; color: #2e2440; box-shadow: 0 0 0 1px #2e244014, 0 8px 22px #2e244022; font: 400 16px/1.4 Lora, Georgia, serif; text-align: left; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: translate .2s var(--ease); }
.env > * { position: absolute; }
.to, .name, .from { left: 6.4%; } .to { top: 8.5%; } .from { bottom: 9.4%; }
.name { top: 18.5%; width: 56%; font-size: 28px; line-height: 1.25; font-weight: 500; overflow-wrap: anywhere; } .name.long { font-size: 22px; }
.stamp { right: 6.4%; top: 10.3%; width: 17%; } .mark { right: 5.8%; top: 14.5%; width: 32.2%; }
@media (hover: hover) { .js .item:not(.out) .env:hover { translate: 0 -6px; } }
/* the letter slides out from under its envelope */
.fold { display: grid; grid-template-rows: 1fr; }
.js .fold { grid-template-rows: 0fr; visibility: hidden; transition: grid-template-rows .5s var(--ease), visibility 0s .5s; }
.js .out .fold { grid-template-rows: 1fr; visibility: visible; transition-delay: 0s; }
.clip { overflow: hidden; min-height: 0; margin: -10px 0 0; padding: 0 12px; }
.sheet { background: #fff; color: #2e2440; padding: 36px 20px 26px; border-radius: 0 0 7px 7px; border: 1px solid #2e244014; margin-bottom: 4px; }
.js .sheet { translate: 0 -60px; transition: translate .5s var(--ease); } .js .out .sheet { translate: none; }
.note { font: 400 19px/1.6 Lora, Georgia, serif; white-space: pre-line; overflow-wrap: anywhere; margin: 12px 0 24px; }
.small { color: #5d5470; font-size: 15px; } .after { border-top: 1px solid #eaded9; padding-top: 18px; } .after p + p { margin-top: 10px; } .sheet a { color: #a63c74; }
.end { margin-top: 44px; text-align: center; color: var(--soft); font-size: 15px; } .end p + p { margin-top: 10px; }
@keyframes post { from { opacity: 0; transform: translateY(-150px) scale(.35); } 40% { opacity: 1; } }
.open #in .item { animation: post .6s calc(.45s + var(--i) * .1s) var(--ease) backwards; }
@media (prefers-reduced-motion: reduce) { *, *::before { animation: none !important; transition: none !important; } }
`;

const JS = `
const root = document.documentElement, $ = (i) => document.getElementById(i);
root.classList.add("js");
const items = [...document.querySelectorAll(".item")], still = matchMedia("(prefers-reduced-motion: reduce)").matches;
items.forEach((it, i) => {
  const b = it.querySelector(".env");
  it.style.setProperty("--i", i);
  b.setAttribute("aria-expanded", "false");
  b.onclick = () => {
    const out = it.classList.toggle("out");
    b.setAttribute("aria-expanded", out);
    // once the letter is out there is room to bring its envelope to the top
    if (out) setTimeout(() => scrollTo({ top: it.getBoundingClientRect().top + scrollY - 20, behavior: still ? "auto" : "smooth" }), still ? 0 : 480);
  };
});
const inbox = $("in");
if (inbox) {
  inbox.hidden = true; $("go").hidden = false;
  $("go").onclick = $("box").onclick = () => {
    if (root.classList.contains("open")) return;
    root.classList.add("open");
    $("go").hidden = true; inbox.hidden = false; $("box").disabled = true;
    $("intro").textContent = "Tap a letter to open it.";
    inbox.querySelector(".env").focus({ preventScroll: true });
  };
}
`;

function page(title, body, nonce) {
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
<style>${CSS}</style>
</head>
<body><main>
${body}
</main>${nonce ? `<script nonce="${nonce}">${JS}</script>` : ""}</body></html>`;
}

function html(status, title, body) {
  const nonce = status === 200 ? crypto.randomUUID() : "";
  return new Response(page(title, body, nonce), {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex, nofollow",
      "referrer-policy": "no-referrer",
      "x-content-type-options": "nosniff",
      "content-security-policy": `default-src 'none'; ${nonce ? `script-src 'nonce-${nonce}'; ` : ""}img-src https://www.gratefulness.me; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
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
    const count = (n) => COUNT[n] || `${n} letters`;
    const inbox = person.received || [];
    const from = [...new Set(inbox.map((x) => x.from))];
    const mail = inbox.length ? `<p class="intro" id="intro" role="status">You have ${count(inbox.length)}${from.length === 1 ? ` from ${esc(from[0])}` : ""}.</p>
<button id="box" tabindex="-1" aria-hidden="true">${MAILBOX}</button>
<button id="go" hidden>Open mailbox</button>
<ul id="in">${inbox.map((x, i) => received(x, i, person)).join("\n")}</ul>` : "";
    return html(200, `Your letters, ${person.name}`, `<h1>Your letters, ${esc(person.name)}</h1>
${mail}
<section class="sent">${POSTBOX}<h2>Letters you’ve sent</h2>
<p class="intro">${rows.length ? `You’ve written ${count(rows.length)} to people who shared their stories.` : "When you thank someone for their story, your letter will be here."}</p>
<ul>${rows.map((r, i) => sent(r, i, person)).join("\n")}</ul></section>
<div class="end"><p>Anyone with this link can open this page, so keep it to yourself.</p></div>`);
  },
};
