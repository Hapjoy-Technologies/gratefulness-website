// /stories/: theme filter (also reads ?theme=) and the Copy link button on story pages.
(function () {
  var buttons = document.querySelectorAll(".st-filter button");
  var cards = document.querySelectorAll(".st-list:not(.st-list--more) .st-card");
  var empty = document.querySelector(".st-empty");
  function show(theme) {
    var shown = 0;
    buttons.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.theme === theme)); });
    cards.forEach(function (c) {
      var on = theme === "all" || (" " + c.dataset.themes + " ").indexOf(" " + theme + " ") > -1;
      c.hidden = !on;
      if (on) shown++;
    });
    if (empty) empty.hidden = shown > 0;
  }
  buttons.forEach(function (b) {
    b.addEventListener("click", function () {
      show(b.dataset.theme);
      var u = new URL(location.href);
      if (b.dataset.theme === "all") u.searchParams.delete("theme"); else u.searchParams.set("theme", b.dataset.theme);
      history.replaceState(null, "", u);
    });
  });
  var start = new URLSearchParams(location.search).get("theme");
  if (buttons.length && start && document.querySelector('.st-filter [data-theme="' + start + '"]')) show(start);

  document.querySelectorAll("[data-copy]").forEach(function (b) {
    b.addEventListener("click", function () {
      var done = function () { b.textContent = "Link copied"; setTimeout(function () { b.textContent = "Copy link"; }, 2000); };
      if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copy).then(done, function () {});
    });
  });
})();
