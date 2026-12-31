// POST /newsletter/api/subscribe  { list: "worksheet" | "newsletter", email, token, hp?, page? }
// Replies { ok: true } or { ok: false, error: "email" | "check" | "busy" | "failed" }.
// The blog page turns those codes into words. Emails are never logged.
const LISTS = {
  worksheet: "ByStIFBn7IWNwqdORY3Bkw",
  newsletter: "6Ss763yz0u6BqypzyIY763892aOw",
};
const SENDY = "https://gratitude.sendybay.com/subscribe";
const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const EMAIL = /^[^\s@,;"<>]+@[^\s@,;"<>]+\.[^\s@,;"<>]+$/;

const origins = (env) => (env.ORIGINS || "").split(",").map((o) => o.trim()).filter(Boolean);

function reply(status, body, origin) {
  const headers = { "content-type": "application/json", "cache-control": "no-store", vary: "Origin" };
  if (origin) headers["access-control-allow-origin"] = origin;
  return new Response(JSON.stringify(body), { status, headers });
}

// True only for a fresh token from our widget, made for this list on one of our pages.
async function isPerson(env, token, list, ip) {
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  const r = await fetch(SITEVERIFY, {
    method: "POST",
    body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) throw new Error(`siteverify ${r.status}`);
  const result = await r.json();
  const hosts = origins(env).map((o) => new URL(o).hostname);
  const ok = result.success === true && result.action === list && hosts.includes(result.hostname);
  if (!ok) console.log("check failed", list, result["error-codes"], result.action, result.hostname);
  return ok;
}

// Sendy answers in plain text: "1" when added, otherwise a sentence.
async function addToSendy(env, { email, list, ip, country, page }) {
  const body = new URLSearchParams({ api_key: env.SENDY_API_KEY, email, list: LISTS[list], boolean: "true" });
  if (ip) body.set("ipaddress", ip);
  if (/^[A-Z]{2}$/.test(country || "")) body.set("country", country);
  if (page) body.set("referrer", page);
  const r = await fetch(SENDY, { method: "POST", body, signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`sendy ${r.status}`);
  return (await r.text()).trim();
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const sent = request.headers.get("origin") || "";
    const origin = origins(env).includes(sent) ? sent : "";

    if (url.pathname !== "/newsletter/api/subscribe") return reply(404, { ok: false, error: "failed" });
    if (!origin) return reply(403, { ok: false, error: "failed" });
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": origin,
          "access-control-allow-methods": "POST",
          "access-control-allow-headers": "content-type",
          "access-control-max-age": "86400",
          vary: "Origin",
        },
      });
    }
    if (request.method !== "POST") return reply(405, { ok: false, error: "failed" }, origin);

    const ip = request.headers.get("cf-connecting-ip") || "";
    if (env.LIMIT && !(await env.LIMIT.limit({ key: ip || "unknown" })).success) {
      return reply(429, { ok: false, error: "busy" }, origin);
    }

    let data;
    try {
      data = await request.json();
    } catch {
      return reply(400, { ok: false, error: "failed" }, origin);
    }
    const list = data?.list;
    const email = typeof data?.email === "string" ? data.email.trim() : "";
    if (!Object.hasOwn(LISTS, list)) return reply(400, { ok: false, error: "failed" }, origin);
    if (email.length > 254 || !EMAIL.test(email)) return reply(400, { ok: false, error: "email" }, origin);
    // The hidden "hp" field: people never see it, simple bots fill it in.
    if (data.hp) return reply(403, { ok: false, error: "check" }, origin);

    // Keep only the page address, and only when it is on our blog.
    let page = "";
    try {
      const p = new URL(data.page);
      if (origins(env).includes(p.origin)) page = p.origin + p.pathname;
    } catch {}

    try {
      if (!(await isPerson(env, data.token, list, ip))) return reply(403, { ok: false, error: "check" }, origin);
      const answer = await addToSendy(env, { email, list, ip, country: request.cf?.country, page });
      if (answer === "1" || answer === "Already subscribed.") return reply(200, { ok: true }, origin);
      console.log("sendy said", list, answer.slice(0, 80));
      if (/^(Invalid email address|Bounced email address|Email address is bounced|Email is suppressed)/.test(answer)) {
        return reply(400, { ok: false, error: "email" }, origin);
      }
      return reply(502, { ok: false, error: "failed" }, origin);
    } catch (e) {
      console.error("sign-up failed", list, String(e));
      return reply(502, { ok: false, error: "failed" }, origin);
    }
  },
};
