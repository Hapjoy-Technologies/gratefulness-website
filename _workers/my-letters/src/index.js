// GET /letters/<token>  one person's letters. First a greeting with two choices, then the letters received or the letters sent, newest first.
// POST /letters/<token>  { re, text }  a storyteller writes back to one reader's letter. It is saved in our own database (LETTERS) and we read it before passing it on.
// The token is the private link (one secret per person, PERSON_*). No email address is ever shown, and the thank-yous (DB) are only read.
import names from "../../stories-thanks/src/slugs.json";
import { MAILBOX, POSTBOX, stamp, postmark } from "./art.js";

const SITE = "https://www.gratefulness.me";
const BLOG = "https://blog.gratefulness.me";
// What we know about a letter's story. sentUntil: letters written before this time have been emailed to the storyteller.
// stamp + line: a picture from the story, and the storyteller's own words it comes from.
const STORIES = {
  "kim-tea": { sentUntil: "2026-12-20T05:35:47Z", stamp: "tea", line: "I’m grateful for tea." },
  "helen-redundant": { sentUntil: "2026-12-28T05:19:41Z", stamp: "journal", line: "Each journal entry became a step toward healing." },
  "amanda": { sentUntil: "2026-12-23T04:24:57Z", stamp: "flowers", line: "Every day is a gift." },
  "cori-heart": { sentUntil: "2026-12-28T05:19:39Z", stamp: "heart", line: "Flip it to the Positive" },
  "lisa-blessing": { sentUntil: "2026-12-28T08:47:42Z", stamp: "window", line: "I now look forward to each new day and all it has to offer." },
  "megha": { sentUntil: "2026-12-28T05:19:43Z", stamp: "star", line: "Gratitude has always been like the star which is guiding me all through this journey." },
  "liza": { sentUntil: "2026-12-28T05:19:48Z", stamp: "sprout", line: "just go outside and stick your hand in the dirt." },
  "maria-breakup": { sentUntil: "2026-12-29T14:33:31Z", stamp: "card", line: "My friends have appreciated receiving the cards" },
  "mary": { sentUntil: "2026-12-28T05:19:45Z", stamp: "photo", line: "Stay grateful. It’s two words, and it can sum up everything." },
  "gabriella": { sentUntil: "2026-12-29T14:36:36Z", stamp: "reminder", line: "Remind yourself you matter." },
  "louise-loss": { sentUntil: "2026-12-23T04:35:23Z", stamp: "path", line: "there is life after loss" },
  "blog/story-from-darkness-to-gratitude": { title: "From Darkness to Gratitude", unknownWriter: true, stamp: "sunrise", line: "like the sun rising after a long, stormy night" },
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const day = (at, tz, o) => new Intl.DateTimeFormat("en-US", { ...o, timeZone: tz }).format(new Date(at));

// One envelope with its letter. e: { id, label, name, foot, at, stamp, posted, read, status, quote, text, after }
// The big name is always the other person, so a stack still shows who each letter is from or to.
function envelope(e, tz) {
  return `<li class="item" data-at="${esc(e.at)}"${e.read ? " data-read" : ""}>
  <h3><button class="env" aria-expanded="true" aria-controls="${e.id}"><span class="to">${esc(e.label)}<b class="new" hidden> New</b></span> <span class="name${e.name.length > 14 ? " long" : ""}">${esc(e.name)}</span>${e.peek ? ` <span class="peek">${esc(e.peek)}</span>` : ""} <span class="from">${esc(e.foot)}</span>${stamp(e.stamp, e.id)}${e.posted ? postmark(day(e.at, tz, { month: "short", day: "numeric" }), day(e.at, tz, { year: "numeric" })) : ""}</button></h3>
  <div class="fold" id="${e.id}"><div class="clip"><div class="sheet">
    ${e.status ? `<p class="status">${esc(e.status)}</p>` : ""}
    ${e.quote || ""}
    <p class="small">${e.quote && !e.mine ? "We passed this on to you on " : e.id[0] === "s" ? "You wrote this on " : ""}${day(e.at, tz, { month: "long", day: "numeric" })}</p>
    <p class="note">${esc(e.text)}</p>
    ${e.write || ""}
    ${e.after ? `<div class="after small">${e.after}</div>` : ""}
  </div></div></div>
</li>`;
}

// x.re: the story a storyteller's letter is about. The reader's own letter to them is shown above it, so the reply makes sense on its own.
function received(x, i, person, rows) {
  const mine = x.re && rows.find((r) => r.slug === x.re && r.created_at < x.at);
  let status, quote;
  if (mine) {
    status = x.to ? `${x.from} wrote this to all the readers who sent a thank-you.` : `${x.from} wrote this in reply to your letter.`;
    const on = day(mine.created_at, person.tz, { month: "long", day: "numeric" }).replace(" ", "\u00a0");
    quote = `<div class="yours"><p class="small">${mine.note ? `You wrote to ${esc(x.from)} on ${on}` : `You sent ${esc(x.from)} a thank-you on ${on}.`}</p>${mine.note ? `<blockquote>${esc(mine.note)}</blockquote>` : ""}</div>`;
  }
  return envelope({ id: `r${i}`, label: "From", name: x.from, foot: x.to || (mine ? "In reply to your letter" : `To ${person.name || "you"}`), at: x.at, stamp: x.stamp, read: x.read, posted: true, status, quote, text: x.text }, person.tz);
}

function sent(row, i, person) {
  const known = STORIES[row.slug] || {};
  const to = known.title || names[row.slug] || "a storyteller";
  const url = row.slug.startsWith("blog/") ? `${BLOG}/${row.slug.slice(5)}/` : `${SITE}/stories/${row.slug}/`;
  const passedOn = !known.unknownWriter && known.sentUntil && row.created_at <= known.sentUntil;
  let status = "Someone from our team reads every letter before passing it on.";
  if (known.unknownWriter) status = `The writer didn’t leave a name or email with us, so we haven’t been able to send this one. We’ve kept it here for you.`;
  else if (passedOn) status = `We sent your letter to ${to} on ${day(known.sentUntil, person.tz, { month: "long", day: "numeric" })}.`;
  const whose = known.unknownWriter || !names[row.slug] ? "the" : `${to}’s`;
  const after = `${known.line ? `<p>The stamp is from ${esc(whose)} story: “${esc(known.line)}”</p>` : ""}<p><a href="${esc(url)}">Read the story again</a></p>`;
  return envelope({ id: `s${i}`, label: known.unknownWriter ? "To the writer of" : "To", name: to, foot: `From ${person.name || "you"}`, at: row.created_at, stamp: known.stamp, posted: passedOn, status, text: row.note, after }, person.tz);
}

// A storyteller's page (person.story): the letters readers wrote about their story, once we have emailed them to the storyteller, and the letters they wrote back.
// person.names: readers who signed or whose name we gave in the email, by letter id. person.replies: { at, passed?, to?, re?, text }, re is the letter it answers.
// The first name the reader gave on the Thank card, or the name we used in our email to the storyteller.
const readerName = (person, row) => (person.names || {})[row.id] || row.name;
function toStoryteller(row, i, person) {
  const known = STORIES[person.story];
  const reply = (person.replies || []).find((x) => x.re === row.id);
  return envelope({ id: `r${i}`, label: "From", name: readerName(person, row) || "A reader", peek: row.note.replace(/\s+/g, " ").slice(0, 90), foot: `To ${person.name}`, at: row.created_at, stamp: known.stamp, posted: true, read: row.created_at <= person.readUntil, status: reply && `You wrote back on ${day(reply.at, person.tz, { month: "long", day: "numeric" })}.`, mine: true, text: row.note, write: reply ? "" : writeBack(row, i, person), after: aboutStory(person) }, person.tz);
}
// "Write back" opens a small writing space under the letter. Hidden until the script runs, because sending needs it.
function writeBack(row, i, person) {
  const name = readerName(person, row), them = name ? esc(name) : "the reader";
  return `<div class="write" data-re="${row.id}" data-them="${them}"><button type="button" class="pill open">Write back</button>
<form hidden><label for="w${i}">Your letter to ${them}</label><textarea id="w${i}" rows="7" maxlength="${MAX_LETTER}" required></textarea>
<p class="small">Someone from our team reads every letter before passing it on. We won’t share your email.</p>
<p class="small oops" role="alert" hidden></p>
<button class="pill">Send letter</button><button type="button" class="later">Not now</button></form></div>`;
}
const MAX_LETTER = 4000;
const aboutStory = (person) => `<p>The stamp is from your story: “${esc(STORIES[person.story].line)}”</p><p><a href="${SITE}/stories/${person.story}/">Read your story</a></p>`;
function fromStoryteller(x, i, person, rows) {
  const on = (at) => day(at, person.tz, { month: "long", day: "numeric" }).replace(" ", "\u00a0");
  const theirs = rows.find((r) => r.id === x.re);
  const to = x.to || (theirs && readerName(person, theirs)) || "A reader", them = x.to ? "your readers" : to === "A reader" ? "the reader" : to;
  const quote = theirs && `<div class="yours"><p class="small">${esc(to)} wrote to you on ${on(theirs.created_at)}</p><blockquote>${esc(theirs.note)}</blockquote></div>`;
  return envelope({ id: `s${i}`, label: "To", name: to, foot: `From ${person.name}`, at: x.at, stamp: STORIES[person.story].stamp, posted: !!x.passed, status: x.passed ? `We sent your letter to ${them} on ${on(x.passed)}.` : `We have your letter and will pass it on to ${them}.`, quote, mine: true, text: x.text, after: aboutStory(person) }, person.tz);
}

// A thank-you sent without a note is not a letter, so it gets a line in a list and no envelope.
function thankYou(row, i, person) {
  const known = STORIES[row.slug] || {};
  const on = (at) => day(at, person.tz, { month: "long", day: "numeric" }).replace(" ", "\u00a0");
  const url = row.slug.startsWith("blog/") ? `${BLOG}/${row.slug.slice(5)}/` : `${SITE}/stories/${row.slug}/`;
  const passedOn = !known.unknownWriter && known.sentUntil && row.created_at <= known.sentUntil;
  const then = known.unknownWriter ? " The writer didn’t leave a name or email with us, so we haven’t been able to pass it on." : passedOn ? ` We passed it along on ${on(known.sentUntil)}.` : "";
  return `<li>${stamp(known.stamp, `t${i}`)}<div><h3>${esc(known.title || names[row.slug] || "A storyteller")}</h3><p class="small">You sent a thank-you on ${on(row.created_at)}.${then}</p><p class="small"><a href="${esc(url)}">Read the story again</a></p></div></li>`;
}

const CSS = `
:root { color-scheme: light dark; --ground: #fbeeee; --ink: #2e2440; --soft: #5d5470; --rasp: #a63c74; --card: #fffdfb; --w: min(100vw - 40px, 440px); --ease: cubic-bezier(.3,.8,.3,1); }
@media (prefers-color-scheme: dark) { :root { --ground: #1c1622; --ink: #ebe3dc; --soft: #b9aebf; --rasp: #e799bf; --card: #2a2131; } }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { background: var(--ground); color: var(--ink); font: 400 16px/1.5 Inter, system-ui, sans-serif; -webkit-text-size-adjust: 100%; overflow-x: hidden; }
main { width: var(--w); margin: 0 auto; padding: 44px 0 56px; }
h1, h2, h3 { font-family: Lora, Georgia, serif; font-weight: 500; line-height: 1.25; }
h1 { font-size: 34px; } h1, h2, .intro { text-align: center; } h2 { font-size: 28px; }
.intro { color: var(--soft); font-size: 17px; margin: 8px auto 0; max-width: 340px; text-wrap: balance; }
a { color: var(--rasp); text-underline-offset: 3px; }
:focus-visible { outline: 3px solid var(--rasp); outline-offset: 4px; border-radius: 7px; }
[hidden] { display: none !important; }
/* first page: a greeting and two choices */
.brand { display: flex; align-items: center; justify-content: center; gap: 9px; font-weight: 600; margin: -14px 0 34px; } .brand img { border-radius: 22%; }
#home h1 { font-size: 40px; }
.choices { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 36px; }
.none .mail, .bare .mail { display: none; } .intro.taps { margin-top: 36px; }
.choice { display: flex; flex-direction: column; align-items: center; text-align: center; background: var(--card); color: var(--ink); text-decoration: none; border-radius: 18px; padding: 26px 12px 22px; box-shadow: 0 0 0 1px #2e24400f, 0 8px 22px #2e244014; -webkit-tap-highlight-color: transparent; transition: translate .2s var(--ease); }
@media (hover: hover) { .choice:hover { translate: 0 -4px; } }
.pic { height: 142px; display: flex; align-items: flex-end; } .pic svg { display: block; overflow: visible; } .pic .mailbox { width: 142px; } .pic .postbox { height: 140px; }
.choice h2 { font-size: 20px; margin-top: 22px; text-wrap: balance; }
.choice p { font-size: 15px; color: var(--soft); margin-top: 6px; } .intro.fresh, .choice p.fresh { color: var(--rasp); font-weight: 600; }
#flag, #door, #doorb { transform-box: fill-box; }
/* flag: down when there is nothing new, up when a letter is waiting */
#flag { transform-origin: 6.5% 97%; transform: rotate(90deg); transition: transform .5s cubic-bezier(.4,1.25,.6,1); }
.up #flag { transform: none; transition: transform .6s cubic-bezier(.3,1.6,.5,1); }
#door, #doorb { transform-origin: 50% 100%; }
#door { transition: transform .2s ease-in; } #doorb { transform: scaleY(0); transition: transform .24s .2s cubic-bezier(.3,1.5,.5,1); }
.opening #door { transform: scaleY(0); } .opening #doorb { transform: scaleY(-.36); }
/* tap the postbox: its door swings open on the letters inside */
#pdoor { transform-box: fill-box; transform-origin: 0 50%; transition: transform .42s cubic-bezier(.4,0,.3,1); }
.posting #pdoor { transform: scaleX(-.26); }
/* second page: the letters */
.back { display: inline-block; padding: 8px 0; margin: -20px 0 20px; font-weight: 600; text-decoration: none; }
.view { scroll-margin-top: 60px; } .view h1 { font-size: 32px; } .view h1:focus { outline: 0; }
.view + .view { margin-top: 72px; } .js .view + .view { margin-top: 0; }
/* the envelopes: a stack, each with its name and stamp showing */
ul { list-style: none; margin-top: 28px; }
.item { position: relative; isolation: isolate; transition: margin-top .45s var(--ease); }
.js .item + .item { margin-top: calc(var(--w) * -.25); }
.item + .item, .js .item.out + .item { margin-top: 26px; }
.env { position: relative; z-index: 1; display: block; width: 100%; height: calc(var(--w) * .62); border: 0; border-radius: 7px; background: #fffdfb; color: #2e2440; box-shadow: 0 0 0 1px #2e244014, 0 8px 22px #2e244022; font: 400 16px/1.4 Lora, Georgia, serif; text-align: left; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: translate .2s var(--ease); }
.env > * { position: absolute; }
.new { font: 600 14px Inter, system-ui, sans-serif; color: #a63c74; margin-left: 6px; }
.to, .name, .from { left: 6.4%; } .to { top: 8.5%; } .from { bottom: 9.4%; }
.name { top: 18.5%; width: 56%; font-size: 28px; line-height: 1.25; font-weight: 500; overflow-wrap: anywhere; } .name.long { font-size: 22px; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.peek { left: 6.4%; top: 36.5%; width: 56%; font-size: 15px; line-height: 1.35; color: #5d5470; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.name.long + .peek { top: 45%; -webkit-line-clamp: 1; }
.stamp { right: 6.4%; top: 10.3%; width: 17%; } .mark { right: 5.8%; top: 14.5%; width: 32.2%; }
@media (hover: hover) { .js .item:not(.out) .env:hover { translate: 0 -6px; } }
/* thank-yous without a note: a plain list, nothing to open */
.view h2 { font-size: 22px; margin-top: 60px; } .view h2 + ul { margin-top: 18px; }
.thanks { background: var(--card); border-radius: 18px; padding: 4px 20px; box-shadow: 0 0 0 1px #2e24400f, 0 8px 22px #2e244014; }
.thanks li { display: flex; gap: 18px; padding: 20px 0; } .thanks li + li { border-top: 1px solid #2e24401a; }
.thanks .stamp { position: static; flex: none; width: 58px; height: 70px; } .thanks h3 { font-size: 20px; } .thanks p { color: var(--soft); margin-top: 4px; text-wrap: pretty; }
.fan { display: flex; align-items: center; height: 100%; } .fan .stamp { position: static; width: 62px; height: 74px; } .fan .stamp + .stamp { margin-left: -22px; }
.fan .stamp:nth-child(1) { rotate: -9deg; } .fan .stamp:nth-child(2) { z-index: 1; translate: 0 -8px; } .fan .stamp:nth-child(3) { rotate: 9deg; }
/* the letter slides out from under its envelope */
.fold { display: grid; grid-template-rows: 1fr; }
.js .fold { grid-template-rows: 0fr; visibility: hidden; transition: grid-template-rows .5s var(--ease), visibility 0s .5s; }
.js .out .fold { grid-template-rows: 1fr; visibility: visible; transition-delay: 0s; }
.clip { overflow: hidden; min-height: 0; margin: -10px 0 0; padding: 0 12px; }
.sheet { background: #fff; color: #2e2440; padding: 36px 20px 26px; border-radius: 0 0 7px 7px; border: 1px solid #2e244014; margin-bottom: 4px; }
.js .sheet { translate: 0 -60px; transition: translate .5s var(--ease); } .js .out .sheet { translate: none; }
.note { font: 400 19px/1.6 Lora, Georgia, serif; white-space: pre-line; overflow-wrap: anywhere; margin: 12px 0 24px; }
.status { font-weight: 600; padding-bottom: 16px; margin-bottom: 16px; border-bottom: 1px solid #eaded9; }
.yours { background: #fbeeee; border-radius: 10px; padding: 14px 16px; margin-bottom: 22px; }
.yours blockquote { font: 400 16px/1.55 Lora, Georgia, serif; white-space: pre-line; overflow-wrap: anywhere; margin-top: 6px; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 6; overflow: hidden; }
.small { color: #5d5470; font-size: 15px; text-wrap: balance; } .after { border-top: 1px solid #eaded9; padding-top: 18px; } .after p + p { margin-top: 10px; } .sheet a { color: #a63c74; }
/* write back */
.write { display: none; } .js .write { display: block; margin: 0 0 26px; } .small + .write { margin-top: 0; }
.pill { border: 0; border-radius: 99px; background: #2e2440; color: #fffdfb; font: 600 16px Inter, system-ui, sans-serif; padding: 13px 24px; cursor: pointer; } .pill:disabled { opacity: .55; cursor: default; }
.write form { background: #fbeeee; border-radius: 10px; padding: 18px 16px; } .write label { display: block; font-weight: 600; margin-bottom: 10px; }
.write textarea { display: block; width: 100%; min-height: 190px; field-sizing: content; resize: vertical; border: 1px solid #5d547066; border-radius: 8px; background: #fff; color: #2e2440; padding: 14px; font: 400 19px/1.6 Lora, Georgia, serif; }
.write .small { margin: 12px 0 16px; } .write .oops { color: #a63c74; font-weight: 600; } .later { border: 0; background: none; color: #a63c74; font: 600 16px Inter, system-ui, sans-serif; padding: 13px 16px; cursor: pointer; }
.write .done { background: #dcf4e3; border-radius: 10px; padding: 16px; font-weight: 600; } .write .done:focus { outline: 0; }
.end { margin-top: 44px; text-align: center; color: var(--soft); font-size: 15px; } .end p + p { margin-top: 10px; }
@keyframes rise { from { opacity: 0; transform: translateY(28px); } }
.js .view .item { animation: rise .4s calc(var(--i) * .07s) var(--ease) backwards; }
@media (prefers-reduced-motion: reduce) { *, *::before { animation: none !important; transition: none !important; } }
`;

const JS = `
const root = document.documentElement, $ = (i) => document.getElementById(i);
root.classList.add("js");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
// Letters opened on this device, so we know which ones are new.
let opened = [];
const preview = "preview" in document.body.dataset;
if (!preview) try { opened = JSON.parse(localStorage.getItem("opened")) || []; } catch {}
const inbox = [...document.querySelectorAll("#received .item")];
const words = ["", "one new letter", "two new letters", "three new letters", "four new letters", "five new letters"];
let waiting = false, timers = [];
function news() {
  const fresh = inbox.filter((it) => !("read" in it.dataset) && !opened.includes(it.dataset.at));
  inbox.forEach((it) => (it.querySelector(".new").hidden = !fresh.includes(it)));
  waiting = !!fresh.length;
  const n = fresh.length, c = $("count");
  if (inbox.length) { c.textContent = n ? n + " new" : c.dataset.all; c.classList.toggle("fresh", !!n); }
  $("hello").hidden = !n;
  $("hello").textContent = "You have " + (words[n] || n + " new letters") + ".";
}
document.querySelectorAll("ul:not(.thanks)").forEach((ul) => [...ul.children].forEach((it, i) => {
  const b = it.querySelector(".env");
  it.style.setProperty("--i", i);
  b.setAttribute("aria-expanded", "false");
  b.onclick = () => {
    const out = it.classList.toggle("out");
    b.setAttribute("aria-expanded", out);
    if (!out) return;
    if (inbox.includes(it) && !opened.includes(it.dataset.at)) {
      opened.push(it.dataset.at);
      if (!preview) try { localStorage.setItem("opened", JSON.stringify(opened)); } catch {}
      news();
    }
    // once the letter is out there is room to bring its envelope to the top
    setTimeout(() => scrollTo({ top: it.getBoundingClientRect().top + scrollY - 20, behavior: still ? "auto" : "smooth" }), still ? 0 : 480);
  };
}));
// Write back: the words are kept on this device until they are sent, so nothing is lost if the page closes.
let stale = false;
const keep = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} };
document.querySelectorAll(".write").forEach((w) => {
  const open = w.querySelector(".open"), form = w.querySelector("form"), area = form.querySelector("textarea"), oops = form.querySelector(".oops"), send = form.querySelector(".pill"), key = "letter-" + w.dataset.re;
  try { area.value = localStorage.getItem(key) || ""; } catch {}
  if (area.value) open.textContent = "Finish your letter";
  const toggle = (on) => { open.hidden = on; form.hidden = !on; (on ? area : open).focus(); };
  open.onclick = () => toggle(true);
  form.querySelector(".later").onclick = () => { open.textContent = area.value.trim() ? "Finish your letter" : "Write back"; toggle(false); };
  area.oninput = () => keep(key, area.value);
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!area.value.trim()) return area.focus();
    send.disabled = true; send.textContent = "Sending"; oops.hidden = true;
    let ok = false;
    try { ok = (await fetch(location.pathname, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ re: +w.dataset.re, text: area.value }) })).ok; } catch {}
    if (!ok) { send.disabled = false; send.textContent = "Send letter"; oops.textContent = "Your letter didn’t send. It’s still here, so please try again."; oops.hidden = false; return; }
    keep(key); stale = true;
    const done = document.createElement("p");
    done.className = "done"; done.tabIndex = -1; done.textContent = "Thank you. We have your letter and will pass it on to " + w.dataset.them + ".";
    w.replaceChildren(done); done.focus();
  };
});
let cameFromHome = false;
function show(first) {
  // after a letter is sent, load the page again so it is in "Letters you've sent"
  if (stale && first !== true) return location.reload();
  const id = ["received", "sent"].find((x) => "#" + x === location.hash) || "home";
  ["home", "received", "sent"].forEach((x) => ($(x).hidden = x !== id));
  // The mailbox changes only while it can be seen: the door shuts, then the flag goes up or down.
  timers.forEach(clearTimeout);
  const set = () => root.classList.toggle("up", waiting), shut = () => root.classList.remove("opening", "posting");
  if (still) { shut(); set(); }
  else if (id === "home") timers = [setTimeout(shut, 300), setTimeout(set, first === true ? 500 : 850)];
  if (first !== true) { scrollTo(0, 0); $(id).querySelector("h1").focus({ preventScroll: true }); }
}
history.scrollRestoration = "manual";
addEventListener("hashchange", show);
// the mailbox door opens, then the letters
document.querySelectorAll(".choice").forEach((a) => (a.onclick = (e) => {
  cameFromHome = true;
  if (still || e.metaKey || e.ctrlKey || a.querySelector(".fan")) return;
  e.preventDefault();
  if (root.matches(".opening, .posting")) return;
  const mailbox = a.hash === "#received";
  root.classList.add(mailbox ? "opening" : "posting");
  timers.forEach(clearTimeout);
  setTimeout(() => (location.hash = a.hash), mailbox ? 460 : 600);
}));
document.querySelectorAll(".back").forEach((a) => (a.onclick = (e) => {
  if (cameFromHome) { e.preventDefault(); cameFromHome = false; history.back(); }
}));
news(); show(true);
`;

function page(title, body, nonce, preview) {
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
<body${preview ? " data-preview" : ""}><main>
${body}
</main>${nonce ? `<script nonce="${nonce}">${JS}</script>` : ""}</body></html>`;
}

function html(status, title, body, preview) {
  const nonce = body.includes('id="home"') ? crypto.randomUUID() : "";
  return new Response(page(title, body, nonce, preview), {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "private, no-store, no-transform",
      "x-robots-tag": "noindex, nofollow",
      "referrer-policy": "no-referrer",
      "x-content-type-options": "nosniff",
      "content-security-policy": `default-src 'none'; ${nonce ? `script-src 'nonce-${nonce}'; ` : ""}${nonce ? "connect-src 'self'; " : ""}img-src https://www.gratefulness.me; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
    },
  });
}

const count = (n) => (n === 1 ? "1 letter" : n ? `${n} letters` : "No letters yet");
const view = (id, title, list, empty, more = "", how = "Tap a letter to open it.") => `<section class="view" id="${id}"><a class="back" href="#">← Back</a><h1 tabindex="-1">${title}</h1>
<p class="intro">${list.length ? how : empty}</p>
<ul>${list.join("\n")}</ul>${more}</section>`;

// The first screen (the mailbox and the postbox), then the two views.
const home = (person, intro, inboxCount, sentPic, sentTitle, sentCount) => `<section id="home"><p class="brand"><img src="${SITE}/images/logo.svg" alt="" width="30" height="30" />Gratitude</p><h1 tabindex="-1">Hi ${esc(person.name || "there")}</h1>
<p class="intro">${intro}</p>
<p class="intro fresh" id="hello" hidden></p>
<nav class="choices" aria-label="Your letters">
<a class="choice${inboxCount ? "" : " none"}" href="#received"><span class="pic">${MAILBOX}</span><h2>Letters you’ve received</h2><p id="count" data-all="${count(inboxCount)}">${count(inboxCount)}</p></a>
<a class="choice" href="#sent"><span class="pic">${sentPic}</span><h2>${sentTitle}</h2><p>${sentCount}</p></a>
</nav>
<div class="end"><p>This page was made for you. Your letters are personal, so please keep the link to yourself.</p></div></section>`;

// Save a storyteller's letter and tell the team in Slack (#stories).
async function saveReply(request, person, env, ctx) {
  const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  if (!person || !person.story) return answer(404, { error: "not found" });
  // Another site can't send this content type without asking first, and we never say yes.
  if (!(request.headers.get("content-type") || "").startsWith("application/json")) return answer(415, { error: "json only" });
  if (env.LIMIT && !(await env.LIMIT.limit({ key: person.box || person.story })).success) return answer(429, { error: "slow down" });
  const data = await request.json().catch(() => null);
  const text = data && typeof data.text === "string" ? data.text.trim() : "", re = data && Number.isInteger(data.re) ? data.re : 0;
  if (!text || text.length > MAX_LETTER) return answer(400, { error: "letter needed" });
  const row = person.letters ? person.letters.find((x) => x.id === re) : await env.DB.prepare("SELECT id, name, note FROM thanks WHERE id = ? AND slug = ? AND note IS NOT NULL AND status != 'held' AND created_at <= ?").bind(re, person.story, STORIES[person.story].sentUntil).first();
  if (!row) return answer(400, { error: "unknown letter" });
  const before = (await env.LETTERS.prepare("SELECT text FROM replies WHERE story = ? AND thank_id = ?").bind(person.box || person.story, re).all()).results;
  if (before.some((x) => x.text === text)) return answer(200, { ok: true });
  if (before.length >= 3) return answer(409, { error: "already answered" });
  await env.LETTERS.prepare("INSERT INTO replies (story, thank_id, text) VALUES (?, ?, ?)").bind(person.box || person.story, re, text).run();
  const s = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"), quote = (t) => `> ${s(t).replace(/\n/g, "\n> ")}`;
  const message = `${person.letters ? "*Test, please ignore*\n" : ""}*${s(person.name)} wrote back to ${s(readerName(person, row) || "a reader")}* (letter ${re})\n${quote(text)}\nThe reader had written:\n${quote(row.note)}`;
  ctx.waitUntil(env.TEAM.post(message).catch((e) => console.error("slack post failed", e)));
  return answer(200, { ok: true });
}

async function storyteller(person, env) {
  const all = person.letters || (await env.DB.prepare("SELECT id, name, note, created_at FROM thanks WHERE slug = ? AND status != 'held' AND created_at <= ? ORDER BY created_at DESC, id DESC").bind(person.story, STORIES[person.story].sentUntil).all()).results;
  const rows = all.filter((x) => x.note), taps = all.length - rows.length;
  const written = (await env.LETTERS.prepare("SELECT thank_id AS re, text, created_at AS at, passed_at AS passed FROM replies WHERE story = ?").bind(person.box || person.story).all()).results;
  person.replies = [...(person.replies || []), ...written];
  const replies = [...person.replies].sort((a, b) => (a.at < b.at ? 1 : -1));
  const more = taps ? `<p class="intro taps">${taps === 1 ? "One more reader" : `${["", "", "Two", "Three", "Four", "Five"][taps] || taps} more readers`} thanked you without writing a note.</p>` : "";
  return html(200, `Your letters, ${person.name}`, `${home(person, "Here are all your letters, in one place.", rows.length, replies.length ? POSTBOX : POSTBOX.replace('class="postbox"', 'class="postbox bare"'), "Letters you’ve sent", count(replies.length))}
${view("received", "Letters you’ve received", rows.map((x, i) => toStoryteller(x, i, person)), "When a reader writes to you, you’ll find their letter here.", more, "Tap a letter to open it. You can write back too.")}
${view("sent", "Letters you’ve sent", replies.map((x, i) => fromStoryteller(x, i, person, rows)), "To write back to a reader, open their letter and tap Write back. You’ll find your letter here too.")}`);
}

export default {
  async fetch(request, env, ctx) {
    if (!["GET", "HEAD", "POST"].includes(request.method)) return new Response("Use GET", { status: 405, headers: { allow: "GET, HEAD, POST" } });
    const token = new URL(request.url).pathname.replace(/^\/letters\/?/, "").replace(/\/$/, "");
    if (!token) return html(200, "Your letters", `<h1>Your letters</h1><p class="intro">Your letters have their own private link. Please open the one in our email.</p>`);
    const person = Object.keys(env).filter((k) => k.startsWith("PERSON_")).map((k) => JSON.parse(env[k])).find((p) => p.token === token);
    if (request.method === "POST") return saveReply(request, person, env, ctx);
    if (!person) return html(404, "Your letters", `<h1>This link doesn’t work</h1><p class="intro">Please open the link from our email again. If it still doesn’t work, write to team@gratefulness.me.</p>`);

    if (person.story) return storyteller(person, env);
    const rows = person.letters || (await env.DB.prepare("SELECT id, slug, note, created_at FROM thanks WHERE email = ? AND status != 'held' ORDER BY created_at DESC, id DESC").bind(person.email).all()).results;
    // Only letters from storytellers. Our own emails to a reader are not shown. The mailbox is always there, so a reader knows where a letter would arrive.
    // A storyteller's reply written on their page shows here once we have passed it on (passed_at).
    const passed = rows.length ? await env.LETTERS.prepare(`SELECT thank_id, text, passed_at FROM replies WHERE passed_at IS NOT NULL AND thank_id IN (${rows.map(() => "?")})`).bind(...rows.map((x) => x.id)).all().then((x) => x.results, () => []) : [];
    const answers = passed.map((x) => ({ slug: rows.find((y) => y.id === x.thank_id).slug, ...x })).map((x) => ({ from: names[x.slug] || "The storyteller", re: x.slug, at: x.passed_at, text: x.text, stamp: (STORIES[x.slug] || {}).stamp }));
    const inbox = [...(person.received || []), ...answers].sort((a, b) => (a.at < b.at ? 1 : -1));
    // some people only tap the thank-you button, without writing a note
    const letters = rows.filter((x) => x.note), thanks = rows.filter((x) => !x.note);
    const thanked = thanks.length === 1 ? "1 thank-you" : `${thanks.length} thank-yous`;
    const onlyThanks = thanks.length && !letters.length;
    const sentTitle = onlyThanks ? "Thank-yous you’ve sent" : "Letters you’ve sent";
    const sentCount = onlyThanks ? thanked : count(letters.length) + (thanks.length ? `, ${thanked}` : "");
    const thanksList = thanks.length ? `<ul class="thanks">${thanks.map((x, i) => thankYou(x, i, person)).join("\n")}</ul>` : "";
    // the postbox opens on letters, so someone who sent only thank-yous sees the stamps of those stories
    const sentPic = onlyThanks ? `<span class="fan">${thanks.slice(0, 3).map((x, i) => stamp((STORIES[x.slug] || {}).stamp, `f${i}`)).join("")}</span>` : POSTBOX;
    return html(200, person.name ? `Your letters, ${person.name}` : "Your letters", `${home(person, onlyThanks ? "Here are your letters and thank-yous, in one place." : "Here are all your letters, in one place.", inbox.length, sentPic, sentTitle, sentCount)}
${view("received", "Letters you’ve received", inbox.map((x, i) => received(x, i, person, rows)), "If a storyteller writes back to you, you’ll find their letter here.")}
${onlyThanks ? `<section class="view" id="sent"><a class="back" href="#">← Back</a><h1 tabindex="-1">${sentTitle}</h1>
<p class="intro">These are the stories you said thank you for.</p>${thanksList}</section>` : view("sent", sentTitle, letters.map((x, i) => sent(x, i, person)), "When you thank someone for their story, your letter will be here.", thanksList && `<h2>Thank-yous you’ve sent</h2>${thanksList}`)}`, person.preview);
  },
};
