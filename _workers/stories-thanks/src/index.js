// Letters between readers and storytellers on www.gratefulness.me/stories/.
//
// POST /stories/api/thanks           { slug, tap: true }                 counts a tap on "Thank <name>" (table taps)
// POST /stories/api/thanks           { slug, email, name?, note?, id? }  a reader posts a letter
// GET  /stories/api/mailbox                                              the letters in one mailbox
// POST /stories/api/mailbox/open     { id }                              marks a letter as opened
// POST /stories/api/mailbox/reply    { id, name, note, client }          writes back
// GET|POST /stories/api/review/<letter>/<signature>                      our team reads a letter, then delivers or holds it
//
// Nothing is delivered until someone on our team has read it. Nothing is shown publicly: no counts, letters or emails.
// A mailbox opens with its private token (Authorization: Bearer). A reader's email is never sent to a mailbox.
// Each letter is also posted to the private Slack channel #stories (secret SLACK_WEBHOOK) with its review link
// (signed with the secret REVIEW_SECRET). A daily summary goes there at 09:00 IST (cron in wrangler.jsonc).
import names from "./slugs.json";
import { reviewPage } from "./review.js";

const KNOWN = new Set(Object.keys(names));
const SITE = "https://www.gratefulness.me/stories/";
const MAX_NOTE = 2000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED = /^https:\/\/www\.gratefulness\.me$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const API = "/stories/api/";

const storyteller = (slug) => (names[slug] && names[slug] !== "Anonymous" ? names[slug] : null);
const clean = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const oneLine = (v, max) => clean(typeof v === "string" ? v.replace(/\s+/g, " ") : "", max);
const clientId = (v) => (typeof v === "string" && /^[\w-]{8,64}$/.test(v) ? v : null);

// Slack treats &, < and > as markup.
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const quote = (note) => `> ${esc(note).replace(/\n/g, "\n> ")}`;
const storyLink = (slug) => `<${SITE}${slug}/|${esc(names[slug] || slug)}>`;

async function slack(env, text) {
  if (!env.SLACK_WEBHOOK) return;
  try {
    await fetch(env.SLACK_WEBHOOK, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, unfurl_links: false }) });
  } catch (e) {
    console.error("slack post failed", e);
  }
}

// Daily: "<story> - <number of thank-yous>" for the last 24 hours, plus taps for context.
async function dailySummary(env) {
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString().slice(0, 19) + "Z";
  const sent = (await env.DB.prepare("SELECT slug, COUNT(*) AS n FROM thanks WHERE created_at >= ? GROUP BY slug ORDER BY n DESC").bind(since).all()).results;
  const taps = (await env.DB.prepare("SELECT COUNT(*) AS n FROM taps WHERE created_at >= ?").bind(since).first()).n;
  const total = sent.reduce((a, r) => a + r.n, 0);
  if (!total) return slack(env, `No thank-yous in the last 24 hours. ${taps} ${taps === 1 ? "tap" : "taps"} on Thank.`);
  const lines = sent.map((r) => `${storyLink(r.slug)} - ${r.n}`);
  await slack(env, `*Thank-yous in the last 24 hours: ${total}* (${taps} ${taps === 1 ? "tap" : "taps"} on Thank)\n${lines.join("\n")}`);
}

function reply(status, body, origin) {
  const headers = { "content-type": "application/json", "cache-control": "no-store" };
  if (origin) {
    headers["access-control-allow-origin"] = origin;
    headers["vary"] = "Origin";
  }
  return new Response(JSON.stringify(body), { status, headers });
}

// ---------- review links ----------
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const reviewKey = (env, use) => crypto.subtle.importKey("raw", new TextEncoder().encode(env.REVIEW_SECRET), { name: "HMAC", hash: "SHA-256" }, false, [use]);

async function reviewLink(env, base, letter) {
  if (!env.REVIEW_SECRET) return "";
  const sig = await crypto.subtle.sign("HMAC", await reviewKey(env, "sign"), new TextEncoder().encode(letter));
  return `${base}${API}review/${letter}/${b64url(sig)}`;
}

async function signedOk(env, letter, sig) {
  if (!env.REVIEW_SECRET) return false;
  try {
    const raw = Uint8Array.from(atob(sig.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    return await crypto.subtle.verify("HMAC", await reviewKey(env, "verify"), raw, new TextEncoder().encode(letter));
  } catch {
    return false;
  }
}

// ---------- letters and mailboxes ----------
// Letters are named t<id> (reader to storyteller, table thanks) or r<id> (storyteller to reader, table replies).
function letterRow(env, letter) {
  const id = Number(letter.slice(1));
  return letter[0] === "t"
    ? env.DB.prepare("SELECT id, slug, email, name, note, status FROM thanks WHERE id = ?").bind(id).first()
    : env.DB.prepare("SELECT r.id, t.slug, t.email, t.name AS reader, r.name, r.note, r.status FROM replies r JOIN thanks t ON t.id = r.thanks_id WHERE r.id = ?").bind(id).first();
}

// The mailbox a letter goes to, made the first time it is needed.
async function mailboxFor(env, letter, row) {
  const [column, value] = letter[0] === "t" ? ["slug", row.slug] : ["email", row.email];
  const token = b64url(crypto.getRandomValues(new Uint8Array(24)));
  await env.DB.prepare(`INSERT OR IGNORE INTO mailboxes (token, ${column}) VALUES (?, ?)`).bind(token, value).run();
  return (await env.DB.prepare(`SELECT token FROM mailboxes WHERE ${column} = ?`).bind(value).first()).token;
}

const setStatus = (env, letter, status) =>
  env.DB.prepare(`UPDATE ${letter[0] === "t" ? "thanks" : "replies"} SET status = ? WHERE id = ?`).bind(status, Number(letter.slice(1))).run();

// On the test copy (PREVIEW) a letter is delivered at once and the page gets the link to the other person's mailbox.
async function previewDelivery(env, letter) {
  if (env.PREVIEW !== "1") return {};
  await setStatus(env, letter, "passed_on");
  return { mailbox: `/stories/mailbox/#${await mailboxFor(env, letter, await letterRow(env, letter))}` };
}

async function postLetter(env, ctx, base, { slug, email, name, note, country, client }) {
  const added = await env.DB.prepare("INSERT OR IGNORE INTO thanks (slug, email, name, note, country, client_id) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(slug, email, name || null, note || null, country, client)
    .run();
  if (!added.meta.changes) return {}; // the same letter, sent again after a lost connection
  const letter = `t${added.meta.last_row_id}`;
  const link = note ? await reviewLink(env, base, letter) : "";
  // The reader's email is for our team; never pass it to the storyteller.
  const from = `${name ? `${esc(name)}, ` : ""}${esc(email)}${country ? ` (${country})` : ""}`;
  ctx.waitUntil(slack(env, `*New letter for ${storyLink(slug)}*\nFrom ${from}\n${note ? quote(note) : "_No note_"}${link ? `\n<${link}|Read and deliver>` : ""}`));
  return previewDelivery(env, letter);
}

const lettersIn = (env, box) =>
  box.slug
    ? env.DB.prepare("SELECT 't' || id AS id, name, note, created_at, opened_at, EXISTS (SELECT 1 FROM replies r WHERE r.thanks_id = thanks.id) AS replied FROM thanks WHERE slug = ? AND status = 'passed_on' AND note IS NOT NULL ORDER BY created_at, id").bind(box.slug)
    : env.DB.prepare("SELECT 'r' || r.id AS id, r.name, r.note, r.created_at, r.opened_at, 0 AS replied FROM replies r JOIN thanks t ON t.id = r.thanks_id WHERE t.email = ? AND r.status = 'passed_on' ORDER BY r.created_at, r.id").bind(box.email);

async function mailbox(request, env, ctx, url) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer /, "");
  const box = /^[\w-]{20,64}$/.test(token) && (await env.DB.prepare("SELECT slug, email FROM mailboxes WHERE token = ?").bind(token).first());
  if (!box) return reply(404, { error: "no mailbox" });

  const action = url.pathname.slice(`${API}mailbox`.length);
  if (request.method === "GET" && !action) {
    const letters = (await lettersIn(env, box).all()).results;
    const owner = box.slug ? storyteller(box.slug) : (await env.DB.prepare("SELECT name FROM thanks WHERE email = ? AND name IS NOT NULL ORDER BY id DESC LIMIT 1").bind(box.email).first())?.name || null;
    return reply(200, {
      name: owner,
      reader: !!box.email,
      letters: letters.map((l) => ({ id: l.id, from: l.name, text: l.note, date: l.created_at, isNew: !l.opened_at, replied: !!l.replied })),
    });
  }
  if (request.method !== "POST") return reply(405, { error: "use GET or POST" });

  const data = await request.json().catch(() => null);
  if (!data) return reply(400, { error: "bad json" });
  // Only letters delivered to this mailbox can be opened or answered from it.
  const id = /^[tr]\d{1,12}$/.test(data.id) ? data.id : "";
  if (!id || !(await lettersIn(env, box).all()).results.some((l) => l.id === id)) return reply(404, { error: "no letter" });
  const row = Number(id.slice(1));

  if (action === "/open") {
    await env.DB.prepare(`UPDATE ${id[0] === "t" ? "thanks" : "replies"} SET opened_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = ? AND opened_at IS NULL`).bind(row).run();
    return reply(200, { ok: true });
  }
  if (action === "/reply") {
    const note = clean(data.note, MAX_NOTE);
    const name = oneLine(data.name, 30);
    const client = clientId(data.client);
    if (!note || !name) return reply(400, { error: "letter and name needed" });
    if (box.email) {
      // A reader writes to the storyteller again: a new letter, from the same email.
      const { slug } = await letterRow(env, id);
      const country = (request.cf && request.cf.country) || null;
      return reply(200, { ok: true, ...(await postLetter(env, ctx, url.origin, { slug, email: box.email, name, note, country, client })) });
    }
    const added = await env.DB.prepare("INSERT OR IGNORE INTO replies (thanks_id, name, note, client_id) VALUES (?, ?, ?, ?)").bind(row, name, note, client).run();
    if (!added.meta.changes) return reply(200, { ok: true });
    const letter = `r${added.meta.last_row_id}`;
    const link = await reviewLink(env, url.origin, letter);
    ctx.waitUntil(slack(env, `*${storyLink(box.slug)} wrote back to a reader*\n${quote(note)}${link ? `\n<${link}|Read and deliver>` : ""}`));
    return reply(200, { ok: true, ...(await previewDelivery(env, letter)) });
  }
  return reply(404, { error: "not found" });
}

async function review(request, env, url) {
  const [letter, sig, extra] = url.pathname.slice(`${API}review/`.length).split("/");
  if (extra !== undefined || !/^[tr]\d{1,12}$/.test(letter) || !(await signedOk(env, letter, sig || ""))) return reply(404, { error: "not found" });
  let row = await letterRow(env, letter);
  if (!row) return reply(404, { error: "not found" });
  if (request.method === "POST") {
    if (request.headers.get("origin") !== url.origin) return reply(403, { error: "forbidden" });
    const choice = (await request.formData()).get("do");
    if (choice !== "deliver" && choice !== "hold") return reply(400, { error: "deliver or hold" });
    await setStatus(env, letter, choice === "deliver" ? "passed_on" : "held");
    return new Response(null, { status: 303, headers: { location: url.pathname } });
  }
  if (request.method !== "GET") return reply(405, { error: "use GET or POST" });
  const link = row.status === "passed_on" ? `${url.origin}/stories/mailbox/#${await mailboxFor(env, letter, row)}` : "";
  return reviewPage({ toStoryteller: letter[0] === "t", storyteller: storyteller(row.slug), row, link });
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(dailySummary(env));
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get("origin") || "";
    const okOrigin = ALLOWED.test(origin) || origin === url.origin ? origin : "";
    const isThanks = url.pathname === `${API}thanks`;

    if (!url.pathname.startsWith(API)) return reply(404, { error: "not found" });
    if (request.method === "OPTIONS" && isThanks) {
      if (!okOrigin) return new Response(null, { status: 403 });
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": okOrigin,
          "access-control-allow-methods": "POST",
          "access-control-allow-headers": "content-type",
          "access-control-max-age": "86400",
          vary: "Origin",
        },
      });
    }
    if (isThanks && request.method !== "POST") return reply(405, { error: "use POST" });
    // Only our own pages can send. Blocks other sites posting on a visitor's behalf.
    if (request.method !== "GET" && !okOrigin) return reply(403, { error: "forbidden" });

    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    if (env.LIMIT) {
      const { success } = await env.LIMIT.limit({ key: ip });
      if (!success) return reply(429, { error: "slow down" }, okOrigin);
    }

    if (url.pathname.startsWith(`${API}review/`)) return review(request, env, url);
    if (url.pathname === `${API}mailbox` || url.pathname.startsWith(`${API}mailbox/`)) return mailbox(request, env, ctx, url);
    if (!isThanks) return reply(404, { error: "not found" });

    const data = await request.json().catch(() => null);
    if (!data) return reply(400, { error: "bad json" }, okOrigin);
    const slug = typeof data.slug === "string" ? data.slug : "";
    if (!KNOWN.has(slug)) return reply(400, { error: "unknown story" }, okOrigin);

    const country = (request.cf && request.cf.country) || null;
    // { slug, tap: true }: the reader tapped "Thank <name>" and the letter opened. Counted so we can see how
    // many who tap go on to send.
    if (data.tap === true) {
      await env.DB.prepare("INSERT INTO taps (slug, country) VALUES (?, ?)").bind(slug, country).run();
      return reply(200, { ok: true }, okOrigin);
    }

    const email = clean(data.email, 201).toLowerCase();
    if (email.length > 200 || !EMAIL.test(email)) return reply(400, { error: "email needed" }, okOrigin);
    const sent = await postLetter(env, ctx, url.origin, { slug, email, name: oneLine(data.name, 30), note: clean(data.note, MAX_NOTE), country, client: clientId(data.id) });
    return reply(200, { ok: true, ...sent }, okOrigin);
  },
};
