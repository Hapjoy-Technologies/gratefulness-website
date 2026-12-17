// Consent gate for Google Analytics, Google Ads and the Meta pixel.
// Load this before any tracking snippet. Until the visitor taps "Yes":
//  - gtag() calls only queue in window.dataLayer (gtag.js is not fetched; its <script> uses data-consent-src)
//  - fbq() calls only queue in a stub (fbevents.js is not fetched)
// "Yes" loads both libraries, which then send the queued calls. "No" keeps everything local.
// The choice is kept in localStorage. window.gratitudeConsent.open() shows the banner again to change it.
(function () {
  var KEY = "gr-consent-v1";
  var GTAG_SRC = "https://www.googletagmanager.com/gtag/js?id=G-5B0WGJZT0D";
  var FB_SRC = "https://connect.facebook.net/en_US/fbevents.js";
  var w = window, d = document;

  w.dataLayer = w.dataLayer || [];
  function gtag() { w.dataLayer.push(arguments); }
  w.gtag = w.gtag || gtag;
  // Belt and braces: even if gtag.js were loaded some other way, it starts with storage denied.
  gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
  });

  // Standard Meta pixel stub. The page's own pixel snippet sees fbq exists and skips loading fbevents.js.
  if (!w.fbq) {
    var n = (w.fbq = function () {
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
    });
    if (!w._fbq) w._fbq = n;
    n.push = n; n.loaded = true; n.version = "2.0"; n.queue = [];
  }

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
    gtag("consent", "update", {
      ad_storage: "granted",
      ad_user_data: "granted",
      ad_personalization: "granted",
      analytics_storage: "granted",
    });
    var tags = d.querySelectorAll("script[data-consent-src]");
    if (tags.length) {
      for (var i = 0; i < tags.length; i++) addScript(tags[i].getAttribute("data-consent-src"));
    } else {
      addScript(GTAG_SRC);
    }
    if (w.fbq && w.fbq.queue && w.fbq.queue.length) addScript(FB_SRC);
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
      "<p>Can we count your visit? If you say yes, this site sends it to Google and Meta so we can see which pages and ads bring people to Gratitude. " +
      '<a href="/privacy/">Privacy policy</a></p>' +
      '<div class="gr-c-row"><button type="button" class="gr-c-yes">Yes</button>' +
      '<button type="button" class="gr-c-no">No</button></div>';
    box.querySelector(".gr-c-yes").onclick = function () { save("yes"); box.remove(); load(); };
    box.querySelector(".gr-c-no").onclick = function () {
      var was = read();
      save("no");
      box.remove();
      // Already-loaded trackers can't be unloaded in place; reload so this page runs without them.
      if (was === "yes" && loaded) location.reload();
    };
    d.body.appendChild(box);
  }

  w.gratitudeConsent = { open: function () { d.body ? show() : d.addEventListener("DOMContentLoaded", show); } };

  var choice = read();
  if (choice === "yes") load();
  else if (choice !== "no") {
    if (d.body) show();
    else d.addEventListener("DOMContentLoaded", show);
  }
})();
