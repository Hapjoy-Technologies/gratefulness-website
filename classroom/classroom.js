/* Daily classroom prompts: the /classroom card and the /classroom/today class-screen view share this file. */
(function () {
  "use strict";

  var BANDS = [
    { id: "k", label: "PreK–K" },
    { id: "12", label: "Grades 1–2" },
    { id: "35", label: "Grades 3–5" },
    { id: "68", label: "Grades 6–8" }
  ];
  var KEY = "classroomBand";

  function track(name, props) {
    try { if (window.gtag) window.gtag("event", name, props || {}); } catch (e) {}
    try { if (window.plausible) window.plausible(name, { props: props || {} }); } catch (e) {}
  }

  function getBand() {
    var q = new URLSearchParams(location.search).get("band");
    if (q && BANDS.some(function (b) { return b.id === q; })) return q;
    try { var s = localStorage.getItem(KEY); if (s) return s; } catch (e) {}
    return "35";
  }
  function saveBand(id) { try { localStorage.setItem(KEY, id); } catch (e) {} }
  function bandLabel(id) { return BANDS.filter(function (b) { return b.id === id; })[0].label; }

  function isoToday() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  // Today's school day, or the next one (weekends, before January). After the last day, the last one.
  function pickIndex(days, wanted) {
    var target = wanted || isoToday();
    for (var i = 0; i < days.length; i++) if (days[i].date >= target) return i;
    return days.length - 1;
  }
  function longDate(iso) {
    var p = iso.split("-");
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  }
  function dayName(day, band) { return band === "68" ? day.label68 : day.name; }
  // After the date, grades 6–8 show only the part after "Thursday: ".
  function dayTag(day, band) { return band === "68" ? (function (t) { return t.charAt(0).toUpperCase() + t.slice(1); })(day.label68.replace(/^\w+day: /, "")) : day.name; }

  function afterLast(data) { return isoToday() > data.days[data.days.length - 1].date; }
  var DONE_TEXT = "January’s prompts are done. Here is the last one.";

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function bandPicker(current, onPick) {
    var wrap = el("div", "cr-bands");
    wrap.setAttribute("role", "group");
    wrap.setAttribute("aria-label", "Grade");
    BANDS.forEach(function (b) {
      var btn = el("button", "cr-band", b.label);
      btn.type = "button";
      btn.setAttribute("aria-pressed", String(b.id === current));
      btn.addEventListener("click", function () {
        saveBand(b.id);
        track("classroom_grade", { band: b.id });
        onPick(b.id);
      });
      wrap.appendChild(btn);
    });
    return wrap;
  }

  // One prompt with its three ways in, word bank and share line.
  function promptBlock(day, band) {
    var p = day.bands[band];
    var box = el("div", "cr-prompt");
    if (day.intro) box.appendChild(el("p", "cr-intro", day.intro));
    if (p.options) {
      if (p.options.length > 1) {
        box.appendChild(el("p", "cr-prompt__pick", "Pick one:"));
        var ol = el("ol", "cr-prompt__options");
        p.options.forEach(function (o) { ol.appendChild(el("li", "", o)); });
        box.appendChild(ol);
      } else {
        box.appendChild(el("p", "cr-prompt__text", p.options[0]));
      }
    } else {
      box.appendChild(el("p", "cr-prompt__text", p.prompt));
    }

    if (day.image && day.image.src) {
      box.classList.add("has-img");
      var img = el("img", "cr-prompt__img");
      img.src = day.image.src;
      img.alt = day.image.alt;
      box.appendChild(img);
    }

    var ways = el("div", "cr-ways");
    if (band !== "68" && !/(^|\. )Draw /.test(p.prompt || "")) {
      var w1 = el("div", "cr-way");
      w1.appendChild(el("span", "cr-way__label", "Draw it"));
      w1.appendChild(el("span", "cr-way__text", "Draw your answer and add a label."));
      ways.appendChild(w1);
    }
    var w2 = el("div", "cr-way");
    w2.appendChild(el("span", "cr-way__label", band === "68" ? "Need a start?" : "Finish the sentence"));
    w2.appendChild(el("span", "cr-way__text", p.starter));
    ways.appendChild(w2);
    var w3 = el("div", "cr-way");
    w3.appendChild(el("span", "cr-way__label", band === "68" ? "Done early?" : "Write more"));
    w3.appendChild(el("span", "cr-way__text", p.more));
    ways.appendChild(w3);
    box.appendChild(ways);

    if (p.words) {
      var bank = el("ul", "cr-words");
      bank.setAttribute("aria-label", "Word bank");
      p.words.forEach(function (w) {
        var li = el("li", "cr-word");
        var pic = el("span", "cr-word__pic", w[1]);
        pic.setAttribute("aria-hidden", "true");
        li.appendChild(pic);
        li.appendChild(el("span", "cr-word__text", w[0]));
        bank.appendChild(li);
      });
      box.appendChild(bank);
    }
    if (band === "68") box.appendChild(el("p", "cr-private", "You can keep this one private."));
    box.appendChild(el("p", "cr-share", "Share: " + (p.share || day.share)));
    return box;
  }

  function noteFor(day, band) {
    var extra = day.bands[band].note;
    return extra ? day.note + " " + extra : day.note;
  }

  function todayUrl(base, band, date, extra) {
    return base + "?band=" + band + "&date=" + date + (extra || "");
  }

  /* ---------- /classroom card ---------- */
  function renderCard(data, root) {
    var band = getBand();
    var idx = pickIndex(data.days);
    var weekIdx = idx;
    function draw() {
      var day = data.days[idx];
      root.innerHTML = "";
      root.appendChild(bandPicker(band, function (b) { band = b; draw(); drawWeek(); }));
      var head = el("p", "cr-day");
      var started = isoToday() >= data.days[0].date;
      if (afterLast(data)) root.appendChild(el("p", "cr-note", DONE_TEXT));
      head.textContent = (started ? "" : "First prompt: ") + longDate(day.date) + " · " + dayTag(day, band);
      root.appendChild(head);
      root.appendChild(promptBlock(day, band));
      var actions = el("div", "cr-actions");
      var show = el("a", "cr-btn", "Show on class screen");
      show.href = todayUrl("today/", band, day.date);
      show.addEventListener("click", function () { track("classroom_open_screen", { band: band, from: "card" }); });
      actions.appendChild(show);
      if (day.firstDayBack) {
        var r = el("a", "cr-link", "First day back? Show our morning routine first");
        r.href = todayUrl("today/", band, day.date, "&routine=1");
        actions.appendChild(r);
      }
      root.appendChild(actions);
      root.appendChild(el("p", "cr-note", "Teacher note: " + noteFor(day, band)));
    }
    function drawWeek() {
      var list = document.getElementById("cr-week");
      if (!list) return;
      list.innerHTML = "";
      // The school days in the same Monday–Friday week as the shown day.
      var shown = new Date(data.days[weekIdx].date + "T12:00");
      var monday = new Date(shown); monday.setDate(shown.getDate() - ((shown.getDay() + 6) % 7));
      var friday = new Date(monday); friday.setDate(monday.getDate() + 4);
      data.days.filter(function (d) {
        var t = new Date(d.date + "T12:00");
        return t >= monday && t <= friday;
      }).forEach(function (d) {
        var li = el("li", "cr-week__day");
        var a = el("a", "", longDate(d.date));
        a.href = todayUrl("today/", band, d.date);
        a.addEventListener("click", function () { track("classroom_open_screen", { band: band, from: "week" }); });
        li.appendChild(a);
        var p = d.bands[band];
        li.appendChild(el("span", "cr-week__name", dayName(d, band)));
        li.appendChild(el("span", "cr-week__prompt", p.prompt || p.options.join(" Or: ")));
        list.appendChild(li);
      });
      var title = document.getElementById("cr-week-title");
      if (title) title.textContent = "The week of " + monday.toLocaleDateString("en-US", { month: "long", day: "numeric" }) + " for " + bandLabel(band).replace("Grades", "grades");
      var nav = document.getElementById("cr-week-nav");
      if (nav) {
        nav.innerHTML = "";
        var before = -1, after = -1;
        data.days.forEach(function (d, i) {
          var t = new Date(d.date + "T12:00");
          if (t < monday) before = i;
          if (t > friday && after < 0) after = i;
        });
        if (before >= 0) {
          var b = el("button", "cr-bar__btn", "‹ Earlier week");
          b.type = "button";
          b.addEventListener("click", function () { weekIdx = before; drawWeek(); });
          nav.appendChild(b);
        }
        if (after >= 0) {
          var n = el("button", "cr-bar__btn", "Later week ›");
          n.type = "button";
          n.addEventListener("click", function () { weekIdx = after; track("classroom_week_nav", {}); drawWeek(); });
          nav.appendChild(n);
        }
      }
    }
    draw();
    drawWeek();
  }

  /* ---------- /classroom/today class-screen view ---------- */
  function renderScreen(data, root) {
    var q = new URLSearchParams(location.search);
    var band = getBand();
    var idx = pickIndex(data.days, q.get("date"));
    var showRoutine = q.get("routine") === "1";
    var showHundred = q.get("day") === "100" && !!data.hundredth;
    var timer = { left: 0, id: null };

    track("classroom_screen_view", { band: band });

    function draw() {
      var day = showHundred ? Object.assign({ date: data.days[idx].date, name: "100th day of school", label68: "100th day of school" }, data.hundredth) : data.days[idx];
      root.innerHTML = "";
      var bar = el("div", "cr-bar");
      var back = el("a", "cr-bar__home", "Gratitude for classrooms");
      back.href = "../";
      bar.appendChild(back);
      bar.appendChild(bandPicker(band, function (b) { band = b; draw(); }));
      var nav = el("div", "cr-bar__nav");
      var prev = el("button", "cr-bar__btn", "‹ Previous day");
      prev.type = "button";
      prev.disabled = idx === 0;
      prev.addEventListener("click", function () { idx--; showRoutine = false; showHundred = false; draw(); });
      var next = el("button", "cr-bar__btn", "Next day ›");
      next.type = "button";
      next.disabled = idx === data.days.length - 1;
      next.addEventListener("click", function () { idx++; showRoutine = false; showHundred = false; draw(); });
      var hundred = el("button", "cr-bar__btn", showHundred ? "Today’s prompt" : "100th day");
      hundred.type = "button";
      hundred.addEventListener("click", function () { showHundred = !showHundred; showRoutine = false; track("classroom_100th", { shown: showHundred }); draw(); });
      var routine = el("button", "cr-bar__btn", showRoutine ? "Show the prompt" : "Our routine");
      routine.type = "button";
      routine.addEventListener("click", function () { showRoutine = !showRoutine; track("classroom_routine", { shown: showRoutine }); draw(); });
      var print = el("button", "cr-bar__btn", "Print");
      print.type = "button";
      print.addEventListener("click", function () { track("classroom_print", { band: band }); window.print(); });
      var full = el("button", "cr-bar__btn", "Full screen");
      full.type = "button";
      full.addEventListener("click", function () {
        track("classroom_fullscreen", { band: band });
        if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
      });
      [prev, next, hundred, routine, print].concat(document.documentElement.requestFullscreen ? [full] : []).forEach(function (b) { nav.appendChild(b); });
      bar.appendChild(nav);
      root.appendChild(bar);

      var stage = el("main", "cr-stage");
      if (showRoutine) {
        stage.appendChild(el("h1", "cr-stage__title", data.routine.title));
        var ol = el("ol", "cr-routine");
        data.routine.steps.forEach(function (s) { ol.appendChild(el("li", "", s)); });
        stage.appendChild(ol);
        stage.appendChild(teacherNote(data.routine.note));
      } else {
        stage.appendChild(el("p", "cr-day", showHundred ? "100th day of school" : longDate(day.date) + " · " + dayTag(day, band)));
        stage.appendChild(promptBlock(day, band));
        stage.appendChild(timerBlock(data.timers[band]));
        if (afterLast(data) && !showHundred && idx === data.days.length - 1) stage.appendChild(el("p", "cr-note", DONE_TEXT));
        stage.appendChild(teacherNote(noteFor(day, band)));
      }
      root.appendChild(stage);
      root.appendChild(printSheet(day, band));
    }

    // Students can read the projected screen, so the teacher note stays folded until opened.
    function teacherNote(text) {
      var d = el("details", "cr-note cr-note--screen");
      d.appendChild(el("summary", "", "Teacher note"));
      d.appendChild(el("p", "", text));
      return d;
    }

    function timerBlock(minutes) {
      var wrap = el("div", "cr-timer");
      var face = el("span", "cr-timer__face");
      var btn = el("button", "cr-timer__btn");
      btn.type = "button";
      function show() {
        var s = timer.left;
        face.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
        btn.textContent = timer.id ? "Pause" : (s === minutes * 60 ? "Start timer" : (s === 0 ? "Restart" : "Resume"));
        wrap.classList.toggle("is-done", s === 0);
      }
      if (!timer.id) timer.left = minutes * 60;
      btn.addEventListener("click", function () {
        if (timer.id) { clearInterval(timer.id); timer.id = null; show(); return; }
        if (timer.left === 0) timer.left = minutes * 60;
        track("classroom_timer", { minutes: minutes });
        timer.id = setInterval(function () {
          timer.left = Math.max(0, timer.left - 1);
          if (timer.left === 0) { clearInterval(timer.id); timer.id = null; }
          show();
        }, 1000);
        show();
      });
      show();
      wrap.appendChild(face);
      wrap.appendChild(btn);
      return wrap;
    }

    // Two half-page strips per sheet: name, date, prompt, starter and lines.
    function printSheet(day, band) {
      var sheet = el("div", "cr-print");
      var p = day.bands[band];
      for (var i = 0; i < 2; i++) {
        var strip = el("section", "cr-print__strip");
        strip.appendChild(el("p", "cr-print__meta", "Name ______________________   Date ______________"));
        strip.appendChild(el("p", "cr-print__prompt", p.prompt || ("Pick one: " + p.options.map(function (o, j) { return "ABCD"[j] + ". " + o; }).join("  "))));
        strip.appendChild(el("p", "cr-print__starter", p.starter));
        if (day.image && day.image.src) {
          var pimg = el("img", "cr-print__img");
          pimg.src = day.image.src;
          pimg.alt = day.image.alt;
          strip.appendChild(pimg);
        }
        if (p.words) strip.appendChild(el("p", "cr-print__words", p.words.map(function (w) { return w[1] + "\u00a0" + w[0]; }).join("  ·  ")));
        if (band === "k" || band === "12") strip.appendChild(el("div", "cr-print__draw cr-print__draw--" + band));
        var lines = el("div", "cr-print__lines");
        var count = { k: 2, "12": 3, "35": 7, "68": 7 }[band] - (day.image && day.image.src ? 2 : 0);
        for (var l = 0; l < Math.max(count, 2); l++) lines.appendChild(el("span"));
        strip.appendChild(lines);
        sheet.appendChild(strip);
      }
      return sheet;
    }

    document.addEventListener("keydown", function (e) {
      if (e.target.closest && e.target.closest("button, a, input")) return;
      var k = e.key;
      if ((k === "ArrowRight" || k === "PageDown") && idx < data.days.length - 1) { idx++; showRoutine = false; showHundred = false; draw(); e.preventDefault(); }
      if ((k === "ArrowLeft" || k === "PageUp") && idx > 0) { idx--; showRoutine = false; showHundred = false; draw(); e.preventDefault(); }
    });
    draw();
  }

  // Pack downloads on /classroom.
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest(".cr-pack-list a");
    if (a) track("classroom_pack_download", { band: a.getAttribute("data-band") });
  });

  function start() {
    var card = document.getElementById("cr-card");
    var screen = document.getElementById("cr-screen");
    var root = card || screen;
    if (!root) return;
    var src = root.getAttribute("data-src");
    fetch(src).then(function (r) { return r.json(); }).then(function (data) {
      if (card) renderCard(data, card); else renderScreen(data, screen);
    }).catch(function () {
      root.textContent = "Today’s prompt didn’t load. Please refresh the page.";
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
