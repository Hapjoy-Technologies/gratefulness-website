/* Tagged store links for every channel. Loaded (blocking, it is tiny) by /app/ and /app/visionboard/.

   Query params on the page:
     s = channel      site, blog, web-vb, ig-organic, share, ordinarygold, email, pinterest, classroom, meta-paid ...
     c = campaign     free text, e.g. footer, get-app, bio
     p = store page   vb (2027 vision board custom product page), journal (journaling page), default
     m = medium       Play utm_medium (optional)
   Old-style utm_source / utm_medium / utm_campaign / utm_content / utm_term still work and fill the same slots.

   iPhone  -> https://apps.apple.com/app/apple-store/id1372575227?pt=119056784&ct=<s>-<c>[&ppid=...]
   Android -> Play listing with referrer utm_source=<s>&utm_medium=<m>&utm_campaign=<c>[&utm_content&utm_term]

   window.GratitudeStore.resolve(defaults) returns { ios, android, channel, campaign, page, platform }. */
(function () {
  var APP_ID = "1372575227";
  var PROVIDER = "119056784";
  var PLAY = "https://play.google.com/store/apps/details?id=com.northstar.gratitude";
  /* Play utm_medium when the link does not name one. */
  var MEDIUM = { "meta-paid": "paid", "share": "share", "email": "email", "ig-organic": "social", "pinterest": "social" };
  var PAGES = {
    vb: "3c3a0ec1-3e9d-4a01-83c0-16a43aa0359c",
    journal: "314e360b-2a4a-4c4e-9ec7-1f8c203534b8"
  };

  /* App Store Connect campaign tokens: lowercase, hyphens, 40 chars max. */
  function slug(v) {
    return String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  function resolve(defaults) {
    defaults = defaults || {};
    var q = new URLSearchParams(location.search);
    var channel = slug(q.get("s") || q.get("utm_source")) || defaults.channel || "site";
    var campaign = slug(q.get("c") || q.get("utm_campaign")) || defaults.campaign || "app";
    var medium = slug(q.get("m") || q.get("utm_medium")) || MEDIUM[channel] || "web";
    var page = slug(q.get("p")) || defaults.page || "default";
    if (!PAGES[page]) page = "default";

    var ct = (campaign.indexOf(channel + "-") === 0 ? campaign : channel + "-" + campaign)
      .slice(0, 40).replace(/-+$/, "");
    var ios = "https://apps.apple.com/app/apple-store/id" + APP_ID + "?pt=" + PROVIDER + "&ct=" + ct +
      (PAGES[page] ? "&ppid=" + PAGES[page] : "");

    var ref = new URLSearchParams();
    ref.set("utm_source", channel);
    ref.set("utm_medium", medium);
    ref.set("utm_campaign", campaign);
    ["utm_content", "utm_term"].forEach(function (k) {
      if (q.get(k)) ref.set(k, q.get(k));
    });
    var android = PLAY + "&referrer=" + encodeURIComponent(ref.toString());

    var u = navigator.userAgent || "";
    var platform = /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? "ios"
      : /Android/.test(u) ? "android" : "desktop";

    return { ios: ios, android: android, channel: channel, campaign: campaign, ct: ct, page: page, platform: platform };
  }

  window.GratitudeStore = { resolve: resolve, slug: slug };
})();
