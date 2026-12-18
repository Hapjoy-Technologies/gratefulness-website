// Consent gate for Google Analytics (G-5B0WGJZT0D).
// Load this before the gtag snippet. Until the visitor taps "Yes", gtag() calls only queue in
// window.dataLayer: gtag.js is not fetched (its <script> uses data-consent-src instead of src).
// "Yes" loads gtag.js, which then sends the queued calls. "No" keeps everything in the browser.
// The choice is kept in localStorage, shared by every page on www.gratefulness.me.
// window.gratitudeConsent.open() shows the banner again so the visitor can change it.
// A page with its own tools (the courses add Mixpanel) names them in data-tools on this script tag,
// for the banner text, and listens for the "gratitude-consent" event to start them after Yes.
// Inside the Gratitude app: it opens our pages with ?open=InApp, and those readers already have the app.
// Hide "Get the app", the Open app bar and the app card. Only when the link says so: links they tap on our sites
// carry ?open=InApp along. Nothing is stored, so a later visit without the app looks normal. Runs here because this file loads early on every page.
(function () {
  var a = /[?&]open=inapp(&|$)/i.test(location.search);
  // Earlier versions remembered this in sessionStorage, which outlived the app (Open in Chrome, restored tabs).
  try { sessionStorage.removeItem("gratitude-in-app"); } catch (e) {}
  if (!a) return;
  var d = document;
  d.documentElement.classList.add("in-app");
  var st = d.createElement("style");
  st.textContent = ".in-app .header__nav-cta,.in-app .app-banner,.in-app .app-card{display:none!important}";
  (d.head || d.documentElement).appendChild(st);
  d.addEventListener("click", function (e) {
    var l = e.target.closest && e.target.closest("a[href]");
    if (!l || !/(^|\.)gratefulness\.me$/.test(l.hostname)) return;
    try { var u = new URL(l.href); u.searchParams.set("open", "InApp"); l.href = u.href; } catch (e2) {}
  }, true);
})();

(function () {
  var KEY = "gr-consent-v1";
  var GTAG_SRC = "https://www.googletagmanager.com/gtag/js?id=G-5B0WGJZT0D";
  var w = window, d = document;
  var me = d.currentScript;
  var TOOLS = (me && me.getAttribute("data-tools")) || "Google Analytics";

  w.dataLayer = w.dataLayer || [];
  function gtag() { w.dataLayer.push(arguments); }
  w.gtag = w.gtag || gtag;
  // Belt and braces: even if gtag.js were loaded some other way, it starts with storage denied.
  // Ads storage stays denied after Yes too: the banner only asks about counting visits.
  gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
  });

  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  var loaded = false;
  function addScript(src) {
    var s = d.createElement("script");
    s.async = true; s.src = src;
    d.head.appendChild(s);
  }
  function load() {
    if (loaded) return;
    loaded = true;
    gtag("consent", "update", { analytics_storage: "granted" });
    var tags = d.querySelectorAll("script[data-consent-src]");
    if (tags.length) {
      for (var i = 0; i < tags.length; i++) addScript(tags[i].getAttribute("data-consent-src"));
    } else {
      addScript(GTAG_SRC);
    }
    try { w.dispatchEvent(new Event("gratitude-consent")); } catch (e) {}
  }

  var CSS =
    "#gr-consent{position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483000;max-width:560px;margin:0 auto;" +
    "background:var(--card,#fff);color:var(--ink,#2e2440);border:1px solid var(--line,#eaded9);border-radius:16px;" +
    "box-shadow:0 8px 30px var(--shadow,rgba(46,36,64,.16));padding:16px 18px;font:15px/1.5 Inter,system-ui,-apple-system,sans-serif}" +
    "#gr-consent p{margin:0 0 12px}#gr-consent a{color:var(--raspberry,#a63c74)}" +
    "#gr-consent .gr-c-row{display:flex;gap:8px;flex-wrap:wrap}" +
    "#gr-consent button{font:inherit;font-weight:600;border-radius:999px;padding:8px 20px;cursor:pointer;" +
    "border:1px solid var(--raspberry,#a63c74)}" +
    "#gr-consent .gr-c-yes{background:var(--raspberry,#a63c74);color:var(--on-ink,#fff)}" +
    "#gr-consent .gr-c-no{background:transparent;color:var(--raspberry,#a63c74)}" +
    "@media (prefers-color-scheme:dark){#gr-consent{background:var(--card,#2a2131);color:var(--ink,#ebe3dc);border-color:var(--line,#3a2f42)}}";

  function show() {
    if (d.getElementById("gr-consent")) return;
    var st = d.createElement("style");
    st.textContent = CSS;
    d.head.appendChild(st);
    var box = d.createElement("div");
    box.id = "gr-consent";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Cookies");
    box.innerHTML =
      "<p>Can we count your visit? If you say yes, this site uses " + TOOLS + " to see which pages people read and how they found Gratitude. " +
      '<a href="/privacy-policy#website">Privacy policy</a></p>' +
      '<div class="gr-c-row"><button type="button" class="gr-c-yes">Yes</button>' +
      '<button type="button" class="gr-c-no">No</button></div>';
    box.querySelector(".gr-c-yes").onclick = function () { save("yes"); box.remove(); load(); };
    box.querySelector(".gr-c-no").onclick = function () {
      var was = read();
      save("no");
      box.remove();
      // gtag.js can't be unloaded in place; reload so this page runs without it.
      if (was === "yes" && loaded) location.reload();
    };
    d.body.appendChild(box);
  }

  w.gratitudeConsent = { open: function () { d.body ? show() : d.addEventListener("DOMContentLoaded", show); } };

  var choice = read();
  // Wait for the page to be parsed, so load() finds the data-consent-src tags that follow this script.
  if (choice === "yes") d.readyState === "loading" ? d.addEventListener("DOMContentLoaded", load) : load();
  else if (choice !== "no") {
    if (d.body) show();
    else d.addEventListener("DOMContentLoaded", show);
  }
})();
