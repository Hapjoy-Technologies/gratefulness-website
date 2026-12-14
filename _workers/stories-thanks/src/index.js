// POST /stories/api/thanks  { slug, tap: true }  counts a tap on "Thank <name>" (table taps)
// POST /stories/api/thanks  { slug, email, note? }
// Records one thank-you with the reader's email (so Preeti can write back and ask what helped) and an
// optional note. Nothing is ever shown publicly: no counts, no notes, no emails. Preeti passes thank-yous
// and notes on to each storyteller once a month.
// Each new thank-you is also posted to the private Slack channel #stories (secret SLACK_WEBHOOK), and a daily
// summary goes there at 09:00 IST (cron in wrangler.jsonc).
import names from "./slugs.json";

const KNOWN = new Set(Object.keys(names));
const SITE = "https://www.gratefulness.me/stories/";
const MAX_NOTE = 1000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED = /^https:\/\/www\.gratefulness\.me$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

// Slack treats &, < and > as markup.
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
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

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(dailySummary(env));
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get("origin") || "";
    const okOrigin = ALLOWED.test(origin) ? origin : "";

    if (url.pathname !== "/stories/api/thanks") return reply(404, { error: "not found" });
    if (request.method === "OPTIONS") {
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
    if (request.method !== "POST") return reply(405, { error: "use POST" });
    // Only our own story pages can send. Blocks other sites posting on a visitor's behalf.
    if (!okOrigin) return reply(403, { error: "forbidden" });

    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    if (env.LIMIT) {
      const { success } = await env.LIMIT.limit({ key: ip });
      if (!success) return reply(429, { error: "slow down" }, okOrigin);
    }

    let data;
    try {
      data = await request.json();
    } catch {
      return reply(400, { error: "bad json" }, okOrigin);
    }
    const slug = typeof data.slug === "string" ? data.slug : "";
    if (!KNOWN.has(slug)) return reply(400, { error: "unknown story" }, okOrigin);

    const country = (request.cf && request.cf.country) || null;
    // { slug, tap: true }: the reader tapped "Thank <name>" and the form opened. Counted so we can see how
    // many who tap go on to send.
    if (data.tap === true) {
      await env.DB.prepare("INSERT INTO taps (slug, country) VALUES (?, ?)").bind(slug, country).run();
      return reply(200, { ok: true }, okOrigin);
    }

    const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
    if (email.length > 200 || !EMAIL.test(email)) return reply(400, { error: "email needed" }, okOrigin);
    const note = typeof data.note === "string" ? data.note.trim().slice(0, MAX_NOTE) : "";

    await env.DB.prepare("INSERT INTO thanks (slug, email, note, country) VALUES (?, ?, ?, ?)")
      .bind(slug, email, note || null, country)
      .run();
    // Post it to #stories straight away. The reader's email is for Preeti; never pass it to the storyteller.
    ctx.waitUntil(
      slack(env, `*New thank-you for ${storyLink(slug)}*\nFrom ${esc(email)}${country ? ` (${country})` : ""}\n${note ? `> ${esc(note).replace(/\n/g, "\n> ")}` : "_No note_"}`)
    );
    return reply(200, { ok: true }, okOrigin);
  },
};
