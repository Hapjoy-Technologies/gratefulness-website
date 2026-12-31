// POST /stories/api/thanks  { slug, tap: true }  counts a tap on "Thank <name>" (table taps)
// POST /stories/api/thanks  { slug, email, name?, note? }
// Records one thank-you with the reader's email (so Preeti can write back and ask what helped), an optional
// first name (shared with the storyteller, the form says so) and an optional note. Nothing is ever shown publicly: no counts, no notes, no emails. Preeti passes thank-yous
// and notes on to each storyteller once a month.
// slug is a story on www.gratefulness.me/stories/ ("goitse-job", listed in slugs.json) or a blog post tagged
// Inspirational Stories ("blog/trisha-story-small-acts-of-kindness", checked against the live post, so new posts need no redeploy).
// Each new thank-you is also posted to the private Slack channel #stories (secret SLACK_WEBHOOK), and a daily
// summary goes there at 09:00 IST (cron in wrangler.jsonc).
import { WorkerEntrypoint } from "cloudflare:workers";
import names from "./slugs.json";

const KNOWN = new Set(Object.keys(names));
const SITE = "https://www.gratefulness.me/stories/";
const MAX_NOTE = 1000;
const MAX_NAME = 60;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BLOG = "https://blog.gratefulness.me/";
const BLOG_SLUG = /^blog\/([a-z0-9][a-z0-9-]{0,190})$/;
const ALLOWED = /^https:\/\/(www|blog)\.gratefulness\.me$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

// Slack treats &, < and > as markup.
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
async function storyLink(slug) {
  const post = BLOG_SLUG.exec(slug);
  if (!post) return `<${SITE}${slug}/|${esc(names[slug] || slug)}>`;
  let title = "";
  try {
    title = await blogStory(post[1]);
  } catch {}
  return `<${BLOG}${post[1]}/|${esc(title || post[1])}>`;
}

// The title of a blog post tagged Inspirational Stories, or "" if there is no such post. Throws if the blog can't be reached.
// Cloudflare keeps the page for an hour, so a busy story doesn't load the blog on every tap.
async function blogStory(post) {
  const r = await fetch(`${BLOG}${post}/`, { redirect: "manual", cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 3600, "300-599": 0 } } });
  if (r.status >= 500 || r.status === 429 || r.status === 403) throw new Error(`blog ${r.status}`);
  if (r.status !== 200) return "";
  const html = await r.text();
  const body = /<body class="([^"]*)"/.exec(html);
  if (!body || !body[1].split(/\s+/).includes("tag-inspirational-stories")) return "";
  const t = /<h1 class="article-title">([^<]*)</.exec(html);
  const text = t ? t[1].replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim() : "";
  return text || post;
}

async function known(slug) {
  if (KNOWN.has(slug)) return true;
  const post = BLOG_SLUG.exec(slug);
  return post ? Boolean(await blogStory(post[1])) : false;
}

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
  const lines = await Promise.all(sent.map(async (r) => `${await storyLink(r.slug)} - ${r.n}`));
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

// Lets our my-letters Worker post in #stories when a storyteller writes back. Only our own Workers can call this; it has no web address.
export class Team extends WorkerEntrypoint {
  async post(text) {
    await slack(this.env, text);
  }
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
    // Only our own story pages and blog can send. Blocks other sites posting on a visitor's behalf.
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
    try {
      if (!(await known(slug))) return reply(400, { error: "unknown story" }, okOrigin);
    } catch (e) {
      // Never lose a thank-you because the blog is briefly down: the slug has the right shape, so save it.
      console.error("could not check blog story", slug, e);
    }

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

    // The storyteller sees the name, so an email or web address typed here by mistake is not kept.
    const typed = typeof data.name === "string" ? Array.from(data.name.replace(/\s+/g, " ").trim()).slice(0, MAX_NAME).join("").trim() : "";
    const name = /@|:\/\/|www\./i.test(typed) ? "" : typed;

    await env.DB.prepare("INSERT INTO thanks (slug, email, name, note, country) VALUES (?, ?, ?, ?, ?)")
      .bind(slug, email, name || null, note || null, country)
      .run();
    // Post it to #stories straight away. The reader's email is for Preeti; never pass it to the storyteller.
    ctx.waitUntil(
      storyLink(slug).then((link) => slack(env, `*New thank-you for ${link}*\nFrom ${name ? `${esc(name)}, ` : ""}${esc(email)}${country ? ` (${country})` : ""}\n${note ? `> ${esc(note).replace(/\n/g, "\n> ")}` : "_No note_"}`))
    );
    return reply(200, { ok: true }, okOrigin);
  },
};
