// /stories/: theme filter (also reads ?theme=), "Show more" paging, and the Copy link button on story pages.
(function () {
  var PAGE = 24;
  var buttons = document.querySelectorAll(".st-filter button");
  var cards = document.querySelectorAll(".st-list:not(.st-list--more) .st-card");
  var empty = document.querySelector(".st-empty");
  var more = document.querySelector(".st-more");
  var theme = "all";
  var limit = PAGE;
  function render() {
    var matched = 0;
    buttons.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.theme === theme)); });
    cards.forEach(function (c) {
      var on = theme === "all" || (" " + c.dataset.themes + " ").indexOf(" " + theme + " ") > -1;
      if (on) matched++;
      c.hidden = !on || matched > limit;
    });
    if (empty) empty.hidden = matched > 0;
    if (more) more.hidden = matched <= limit;
  }
  buttons.forEach(function (b) {
    b.addEventListener("click", function () {
      theme = b.dataset.theme;
      limit = PAGE;
      render();
      var u = new URL(location.href);
      if (theme === "all") u.searchParams.delete("theme"); else u.searchParams.set("theme", theme);
      history.replaceState(null, "", u);
    });
  });
  if (more) more.addEventListener("click", function () { limit += PAGE; render(); });
  var start = new URLSearchParams(location.search).get("theme");
  if (start && document.querySelector('.st-filter [data-theme="' + start + '"]')) theme = start;
  if (cards.length) render();

  // Phones: one Share button that opens the phone's own share sheet (Messages, WhatsApp, Instagram and the rest).
  document.querySelectorAll("[data-share]").forEach(function (b) {
    if (!navigator.share) return;
    b.hidden = false;
    b.addEventListener("click", function () {
      navigator.share({ title: b.dataset.title, url: b.dataset.share }).catch(function () {});
    });
  });

  // "Thank <name>": the tap opens a form with the reader's email (required) and an optional note.
  // Nothing is counted on the page.
  var box = document.querySelector("[data-thanks]");
  if (box && window.fetch) {
    var API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? "http://127.0.0.1:8787/stories/api/thanks" : "/stories/api/thanks";
    var btn = box.querySelector(".st-thanks__btn");
    var form = box.querySelector(".st-thanks__form");
    var sent = box.querySelector(".st-thanks__sent");
    var first = form.elements.first_name; // missing on a saved copy of the page from before 31 Dec 2026
    box.hidden = false;
    btn.addEventListener("click", function () {
      // Count the tap, so we can compare taps with thank-yous sent. Nothing waits on it.
      fetch(API, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug: box.dataset.thanks, tap: true }),
        keepalive: true,
      }).catch(function () {});
      btn.hidden = true;
      form.hidden = false;
      (first || form.email).focus();
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var submit = form.querySelector("[type=submit]");
      submit.disabled = true;
      fetch(API, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug: box.dataset.thanks, name: first ? first.value.trim() : "", email: form.email.value.trim(), note: form.note.value.trim() }),
      }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        form.hidden = true;
        sent.hidden = false;
      }).catch(function () {
        submit.disabled = false;
        submit.textContent = "That didn’t send. Try again";
      });
    });
  }

  document.querySelectorAll("[data-copy]").forEach(function (b) {
    b.addEventListener("click", function () {
      var done = function () { b.textContent = "Link copied"; setTimeout(function () { b.textContent = "Copy link"; }, 2000); };
      if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copy).then(done, function () {});
    });
  });
})();
