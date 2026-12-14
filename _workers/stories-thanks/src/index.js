// POST /stories/api/thanks  { slug, tap: true }  counts a tap on "Thank <name>" (table taps)
// POST /stories/api/thanks  { slug, email, note? }
// Records one thank-you with the reader's email (so Preeti can write back and ask what helped) and an
// optional note. Nothing is ever shown publicly: no counts, no notes, no emails. Preeti passes thank-yous
// and notes on to each storyteller once a month.
import slugs from "./slugs.json";

const KNOWN = new Set(slugs);
const MAX_NOTE = 1000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED = /^https:\/\/www\.gratefulness\.me$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

function reply(status, body, origin) {
  const headers = { "content-type": "application/json", "cache-control": "no-store" };
  if (origin) {
    headers["access-control-allow-origin"] = origin;
    headers["vary"] = "Origin";
  }
  return new Response(JSON.stringify(body), { status, headers });
}

export default {
  async fetch(request, env) {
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
    return reply(200, { ok: true }, okOrigin);
  },
};
