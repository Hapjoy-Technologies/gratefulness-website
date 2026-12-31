import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const BLOG = "https://blog.gratefulness.me";
const env = { ORIGINS: BLOG, TURNSTILE_SECRET: "t", SENDY_API_KEY: "k" };
const good = { success: true, action: "worksheet", hostname: "blog.gratefulness.me" };

// Runs one request with Turnstile and Sendy faked. Returns the reply and what reached Sendy.
async function run(body, { check = good, sendy = "1", origin = BLOG, extra = {}, method = "POST", path = "subscribe" } = {}) {
  const real = globalThis.fetch;
  let toSendy = null;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("siteverify")) {
      if (check === "down") throw new Error("down");
      return Response.json(check);
    }
    toSendy = Object.fromEntries(init.body);
    return new Response(sendy, { status: sendy === "" ? 500 : 200 });
  };
  try {
    const r = await worker.fetch(new Request(`https://www.gratefulness.me/newsletter/api/${path}`, {
      method, headers: { origin, "cf-connecting-ip": "1.2.3.4" }, body: method === "POST" ? JSON.stringify(body) : undefined,
    }), { ...env, ...extra });
    return { status: r.status, cors: r.headers.get("access-control-allow-origin"), json: r.status === 204 ? null : await r.json(), toSendy };
  } finally {
    globalThis.fetch = real;
  }
}
const ask = { list: "worksheet", email: " a@b.co ", token: "x", page: `${BLOG}/april-quotes/?utm=1` };

test("a person is added to the right list", async () => {
  const r = await run(ask);
  assert.deepEqual([r.status, r.json, r.cors], [200, { ok: true }, BLOG]);
  assert.deepEqual(r.toSendy, { api_key: "k", email: "a@b.co", list: "ByStIFBn7IWNwqdORY3Bkw", boolean: "true", ipaddress: "1.2.3.4", referrer: `${BLOG}/april-quotes/` });
});
test("the newsletter form uses the newsletter list", async () => {
  const r = await run({ ...ask, list: "newsletter" }, { check: { ...good, action: "newsletter" } });
  assert.equal(r.toSendy.list, "6Ss763yz0u6BqypzyIY763892aOw");
});
test("already on the list counts as fine", async () => assert.equal((await run(ask, { sendy: "Already subscribed." })).json.ok, true));

for (const [name, body, opts, status, error] of [
  ["no token", { ...ask, token: undefined }, {}, 403, "check"],
  ["failed check", ask, { check: { success: false, "error-codes": ["timeout-or-duplicate"] } }, 403, "check"],
  ["token made for the other form", ask, { check: { ...good, action: "newsletter" } }, 403, "check"],
  ["token made on another site", ask, { check: { ...good, hostname: "evil.example" } }, 403, "check"],
  ["Turnstile down", ask, { check: "down" }, 502, "failed"],
  ["hidden field filled in", { ...ask, hp: "x" }, {}, 403, "check"],
  ["bad email", { ...ask, email: "nope" }, {}, 400, "email"],
  ["unknown list", { ...ask, list: "constructor" }, {}, 400, "failed"],
  ["another website", ask, { origin: "https://evil.example" }, 403, "failed"],
  ["too many tries", ask, { extra: { LIMIT: { limit: async () => ({ success: false }) } } }, 429, "busy"],
  ["wrong path", ask, { path: "other" }, 404, "failed"],
]) {
  test(`${name}: nothing reaches Sendy`, async () => {
    const r = await run(body, opts);
    assert.deepEqual([r.status, r.json.error, r.toSendy], [status, error, null]);
  });
}
test("Sendy refusing or failing is reported, never shown as success", async () => {
  for (const [sendy, error] of [["Invalid API key", "failed"], ["", "failed"], ["Invalid email address.", "email"], ["Email is suppressed.", "email"]]) {
    const r = await run(ask, { sendy });
    assert.deepEqual([r.json.ok, r.json.error], [false, error]);
  }
});
test("the browser's permission request is answered for the blog only", async () => {
  assert.equal((await run(null, { method: "OPTIONS" })).status, 204);
  assert.equal((await run(null, { method: "OPTIONS", origin: "https://evil.example" })).status, 403);
});
