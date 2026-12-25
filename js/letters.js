// Letters between readers and storytellers. On a story, the Thank box becomes the letter, the envelope and the postbox
// (scripts/stories/letter.html). /stories/mailbox/#<private token> is where letters are opened, read and answered; it
// uses the same letter plus scripts/stories/mailbox.html.
(() => {
  const $ = (i) => document.getElementById(i),
    stage = $("stage"),
    thanks = document.querySelector(".st-thanks[data-thanks]"), // the box on a story; the mailbox page has none
    calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const text = $("text"),
    name = $("name"),
    email = $("email"),
    env = $("env");
  const out = "cubic-bezier(.2,.8,.2,1)",
    io = "cubic-bezier(.6,0,.3,1)",
    spring = "cubic-bezier(.3,1.5,.5,1)";
  const see = (v, a) => a.forEach((i) => $(i) && ($(i).style.visibility = v)),
    show = (...a) => see("visible", a),
    hide = (...a) => see("hidden", a);
  const go = (el, kf, ms, ease = io, delay = 0) =>
    el.animate(kf, { duration: calm ? 1 : ms, delay: calm ? 0 : delay, easing: ease, fill: "both" }).finished;
  // swap the two sides halfway through a turn (Safari does not hide backs reliably)
  const turn = (f, b, ms) => {
    go(f, [{ opacity: 1 }, { opacity: 1, offset: 0.499 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }], ms);
    go(b, [{ opacity: 0 }, { opacity: 0, offset: 0.499 }, { opacity: 1, offset: 0.5 }, { opacity: 1 }], ms);
  };
  const rise = (i) => {
    show(i);
    return go(
      $(i),
      [
        { opacity: 0, translate: "0 12px" },
        { opacity: 1, translate: "0 0" },
      ],
      420,
      out,
    );
  };
  const fall = async (i) => {
    await go($(i), [{ opacity: 1 }, { opacity: 0 }], 180);
    hide(i);
  };
  const buzz = (n) => {
    try {
      navigator.vibrate?.(n);
    } catch {}
  };
  let H,
    eh,
    top,
    slotY,
    state = "write";
  const LETTER = !!thanks; // writing to a storyteller, on their story
  const API = "/stories/api/";
  const cap = (t) => t[0].toUpperCase() + t.slice(1);
  const possessive = (n) => (n.endsWith("s") ? `${n}’` : `${n}’s`);
  // Someone who gave no name is "the writer" or "this reader" in a sentence.
  const person = (n, noun) => ({
    name: n,
    noun: n || `${noun === "writer" ? "the" : "this"} ${noun}`,
    dear: n || noun,
    letter: n ? `${possessive(n)} letter` : "The letter",
  });
  const signed = (x) => x.from || (LETTER || !me.reader ? "a reader" : "the writer");
  let me = { name: "", reader: LETTER }, // whose page this is
    to = person("", "writer"), // who the letter being written goes to
    letters = [], // in this mailbox, oldest first
    reply = false,
    reading = null,
    slug = "",
    token = "",
    letterId = ""; // one per letter, so trying again never posts it twice

  const api = async (path, body) => {
    const headers = {};
    if (body) headers["content-type"] = "application/json";
    if (token) headers.authorization = `Bearer ${token}`;
    const res = await fetch(API + path, {
      method: body ? "POST" : "GET",
      headers,
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout?.(15000),
    });
    if (!res.ok) throw Object.assign(new Error(path), { status: res.status });
    return res.json();
  };
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");

  // Keep an unfinished letter if the page is closed or reloaded. It stays in this tab only.
  const draft = {
    key: () => `letter:${LETTER ? slug : reading?.id}`,
    get() {
      try {
        return JSON.parse(sessionStorage.getItem(this.key())) || {};
      } catch {
        return {};
      }
    },
    set() {
      try {
        sessionStorage.setItem(this.key(), JSON.stringify({ text: text.value, name: name.value }));
      } catch {}
    },
    clear() {
      try {
        sessionStorage.removeItem(this.key());
      } catch {}
    },
  };

  // stamp: hills and a sun, with a perforated edge
  {
    let c = "";
    for (let i = 0; i <= 7; i++) c += `<circle cx="${(i * 100) / 7}" cy="0" r="4.4"/><circle cx="${(i * 100) / 7}" cy="120" r="4.4"/>`;
    for (let i = 0; i <= 8; i++) c += `<circle cx="0" cy="${i * 15}" r="4.4"/><circle cx="100" cy="${i * 15}" r="4.4"/>`;
    $("stamp").innerHTML =
      `<svg viewBox="0 0 100 120"><defs><mask id="m"><rect width="100" height="120" fill="#fff"/><g fill="#000">${c}</g></mask><clipPath id="p"><rect x="11" y="11" width="78" height="98"/></clipPath></defs><rect width="100" height="120" fill="#ece6ff" mask="url(#m)"/><g clip-path="url(#p)"><rect width="100" height="120" fill="#fbeeee"/><circle cx="62" cy="44" r="14" fill="#ffc81a"/><path d="M0 74Q34 48 100 74V120H0Z" fill="#cfeeda"/><path d="M0 94Q62 64 100 88V120H0Z" fill="#b7e4c6"/></g></svg>`;
  }

  // postmark with the day the letter was posted
  const markFor = (date) => {
    const d = date ? new Date(date) : new Date(),
      w = (y) => `M80 ${y}q9-6 18 0t18 0 18 0 18 0`;
    return `<svg viewBox="0 0 156 80" fill="none" stroke="#2e2440" stroke-width="1.8" opacity=".62"><circle cx="40" cy="40" r="36"/><circle cx="40" cy="40" r="28"/><path d="${w(22)}${w(34)}${w(46)}${w(58)}"/><g fill="#2e2440" stroke="none" text-anchor="middle" font-family="Inter,sans-serif" font-weight="600" font-size="12"><text x="40" y="38">${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</text><text x="40" y="52">${d.getFullYear()}</text></g></svg>`;
  };

  const fit = (el, n) => {
    const s = LETTER ? (n < 60 ? 32 : n < 140 ? 27 : n < 320 ? 22 : 18) : n < 90 ? 42 : n < 170 ? 33 : n < 320 ? 26 : n < 560 ? 21 : 18;
    el.style.fontSize = s + "px";
    el.style.lineHeight = ((s * 1.3) | 0) + "px";
  };
  const size = () => {
    fit(text, text.value.length);
    $("send").disabled = !text.value.trim() || !name.value.trim();
    grow();
  };
  // on a story the box is as tall as the letter in it
  const grow = () => {
    if (!LETTER || state !== "write") return;
    text.style.height = "auto";
    text.style.height = text.scrollHeight + "px";
    stage.style.height = $("write").offsetHeight + "px";
  };
  let bh, bt, k, g, ph; // ph: how tall the letter is
  const measure = () => {
    // On a story the envelope and postbox get a box that fits on the screen. Read the size once the keyboard is away.
    if (LETTER && state !== "write") H = Math.max(450, Math.min(530, document.documentElement.clientHeight - 80));
    else H = stage.clientHeight;
    const W = stage.clientWidth,
      ew = LETTER ? Math.min(W * 0.86, 340) : W * 0.86,
      ah = LETTER ? $("ask").offsetHeight : 87;
    stage.style.setProperty("--ew", ew + "px");
    eh = (ew * 212) / 340;
    g = Math.min(LETTER ? 24 : 44, Math.max(16, (H - eh - 250) / 4));
    top = Math.round((H - (ah + g + eh + g + 98)) / 2 + ah + g);
    for (const i of ["flap", "inn", "pocket"]) $(i).style.top = top + "px";
    env.style.top = top + "px";
    if (LETTER) bh = Math.min(H - $("done").offsetTop - $("done").offsetHeight - 40, (W * 0.7 * 432) / 240);
    else bh = Math.min(H * 0.61, H * 0.965 - 212, (W * 0.7 * 432) / 240);
    bt = LETTER ? H - 20 - bh : H * 0.965 - bh;
    slotY = bt + (bh * 131) / 432;
    k = (bh * 116) / 432 / ew;
    $("box").style.setProperty("--bw", (bh * 240) / 432 + "px");
    $("box").style.top = bt + "px";
  };
  const inBox = () => (stage.style.height = H + "px");
  // bring the whole box into view, if it isn't already
  const settle = () => {
    const { top: y, bottom } = stage.getBoundingClientRect(),
      h = document.documentElement.clientHeight,
      end = Math.max(bottom, y + H);
    if (y >= 0 && end <= h) return;
    window.scrollBy({ top: y - (h - H) / 2, behavior: calm ? "auto" : "smooth" });
  };

  // the letter as three folding panels
  const paper = (t, n) => {
    const sh = $("sheet");
    sh.style.bottom = "auto";
    sh.style.height = ph + "px";
    sh.innerHTML = [0, 1, 2]
      .map(
        (i) =>
          `<div class="third"><div class="side"><div class="copy" style="height:${ph}px;top:${(-i * ph) / 3}px"><div></div><span></span></div></div><div class="side b"></div></div>`,
      )
      .join("");
    sh.querySelectorAll(".copy").forEach((c) => {
      const d = c.firstChild;
      d.textContent = t;
      fit(d, t.length);
      c.lastChild.textContent = n;
    });
  };

  // the part of the screen the keyboard leaves free
  const vv = window.visualViewport,
    room = () => {
      const y = vv ? Math.max(0, vv.offsetTop - stage.getBoundingClientRect().top) : 0,
        h = vv ? Math.min(H, vv.height) : H;
      return { y, h, kb: h < Math.min(H, document.documentElement.clientHeight) * 0.8 };
    };
  function place() {
    if (LETTER) {
      // the page scrolls to the field by itself, so nothing here has to move for the keyboard
      env.style.top = top + "px";
      $("ask").style.bottom = H - top + g + "px";
      $("act").style.top = top + eh + g + "px";
      return;
    }
    const { y, h, kb } = room(),
      w = $("write"),
      ask = $("ask"),
      act = $("act");
    const typing = kb && document.activeElement === email,
      _ = ask.classList.toggle("kb", typing),
      ah = ask.offsetHeight,
      all = ah + 8 + eh + 8 + 46;
    let t = top,
      gap = g,
      fits = true;
    if (typing) {
      fits = all + 8 <= h;
      gap = 8;
      t = fits ? y + (h - all) / 2 + ah + 8 : y + Math.max(Math.min(6, h - eh), h - eh - 46 - 20);
    }
    env.style.top = t + "px";
    ask.style.bottom = H - t + gap + "px";
    act.style.top = t + eh + gap + "px";
    ask.style.clipPath = typing && !fits ? "inset(100%)" : "";
    $("edit").style.visibility = typing ? "hidden" : "";
    if (kb && w.contains(document.activeElement)) {
      w.style.bottom = "auto";
      w.style.top = y + "px";
      w.style.height = h + "px";
      w.classList.add("kb");
    } else {
      w.style.top = w.style.bottom = w.style.height = "";
      w.classList.remove("kb");
    }
  }
  const closeKeyboard = () => {
    const { kb } = room();
    document.activeElement?.blur();
    if (kb && !LETTER) window.scrollTo(0, 0);
    return new Promise((r) => setTimeout(r, kb && !calm ? 280 : 0));
  };
  // Safari scrolls the page by itself while the keyboard moves, so follow it until the field loses focus
  let watch = 0,
    seen = "",
    last = "";
  const follow = () => {
    const a = document.activeElement;
    if (!(state === "write" || state === "address") || !(a === email || a === text || a === name)) {
      clearInterval(watch);
      watch = 0;
      if (state === "write" || state === "address") place();
      return;
    }
    const { y, h, kb } = room();
    if (kb && scrollY) {
      window.scrollTo(0, 0);
      return;
    }
    const now = [y | 0, h | 0, a.id].join(),
      still = now === last;
    last = now;
    if (now !== seen && (still || !y)) {
      seen = now;
      place();
    }
  };
  document.addEventListener("focusin", () => {
    if (LETTER) return;
    seen = "";
    if (!watch) watch = setInterval(follow, 60);
  });
  if (vv)
    vv.addEventListener("resize", () => {
      if (watch) follow();
    });

  async function fold() {
    if (state !== "write") return;
    state = "busy";
    await closeKeyboard();
    const sh = $("sheet"),
      w = $("write");
    $("from").textContent = "From " + name.value.trim();
    $("to").textContent = cap(to.noun);
    $("mark").innerHTML = markFor();
    email.hidden = reply;
    $("qp").innerHTML = "<span></span><span></span>";
    const [q1, q2] = $("qp").children;
    q1.textContent = reply ? `Your letter to ${to.noun} is ready to post.` : `Put your email in case ${to.noun} replies.`;
    q2.textContent = reply ? "" : `We won’t share your email with ${to.noun} or show it anywhere.`;
    doneText();
    measure();
    ph = LETTER ? Math.min(w.offsetHeight, H) : H;
    paper(text.value, name.value.trim());
    place();
    $("stick").disabled = !ok();
    show("sheet");
    if (LETTER) {
      inBox();
      settle();
    }
    const [a, , c] = sh.children,
      k = Math.min(0.74, (eh - 16) / (ph / 3), (env.offsetWidth - 14) / stage.clientWidth),
      mid = (H - ph) / 2, // the letter's place in the middle of the box
      up = mid - H * 0.16,
      inY = top + eh / 2 - ph / 2 + 3;
    go(w.querySelector(".bar"), [{ opacity: 1 }, { opacity: 0 }], 160);
    await go(w, [{ opacity: 1 }, { opacity: 0 }], 160);
    w.style.visibility = "hidden";
    await go(sh, [{ transform: "none" }, { transform: `translateY(${mid}px) scale(${k})` }], 620);
    turn(...c.children, 480);
    await go(c, [{ transform: "none" }, { transform: "rotateX(179.9deg)" }], 480);
    buzz(8);
    turn(...a.children, 480);
    await go(a, [{ transform: "none" }, { transform: "rotateX(-179.8deg)" }], 480);
    sh.children[1].querySelector(".copy").style.visibility = "hidden";
    buzz(8);
    show("flap", "inn", "pocket");
    const from = [{ translate: `0 ${H}px` }, { translate: "0 0" }];
    go(sh, [{ transform: `translateY(${mid}px) scale(${k})` }, { transform: `translateY(${up}px) scale(${k})` }], 520, out);
    await Promise.all(["flap", "inn", "pocket"].map((i) => go($(i), from, 620, out)));
    await go(sh, [{ transform: `translateY(${up}px) scale(${k})` }, { transform: `translateY(${inY}px) scale(${k})` }], 560);
    $("flap").style.zIndex = 4;
    await go($("flap"), [{ transform: "scaleY(-1)" }, { transform: "scaleY(1)" }], 380);
    buzz(12);
    env.style.transform = "none";
    show("env");
    hide("flap", "inn", "pocket", "sheet");
    turn($("back"), $("front"), 700);
    await go(
      env,
      [{ transform: "rotateY(0) scale(1)" }, { transform: "rotateY(90deg) scale(1.05)" }, { transform: "rotateY(180deg) scale(1)" }],
      700,
    );
    rise("ask");
    rise("act");
    state = "address";
    if (!reply && matchMedia("(hover:hover)").matches) email.focus({ preventScroll: true });
  }
  function doneText() {
    $("dh").textContent = "Your letter is in the post";
    $("dp").textContent = `We read each letter before we deliver it. If ${to.noun} replies, we’ll email you.`;
    $("back2").hidden = LETTER; // still on the story
  }
  const ok = () => reply || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
  // one tap: stamp, postmark, postbox, in it goes
  async function stick() {
    if (state !== "address" || !ok()) return;
    state = "busy";
    email.readOnly = true;
    const sending = send().then(
      (res) => ({ res }),
      () => ({ failed: true }),
    );
    await closeKeyboard();
    place();
    show("stamp");
    await go(
      $("stamp"),
      [
        { opacity: 0, transform: "translateY(-90px) scale(2.1) rotate(-16deg)" },
        { opacity: 1, offset: 0.3 },
        { opacity: 1, transform: "scale(1)" },
      ],
      420,
      "cubic-bezier(.6,0,.9,.5)",
    );
    buzz(25);
    $("spot").style.visibility = "hidden";
    await go(
      env,
      [{ transform: "rotateY(180deg) scale(1)" }, { transform: "rotateY(180deg) scale(.965)" }, { transform: "rotateY(180deg) scale(1)" }],
      240,
      out,
    );
    fall("ask");
    fall("act");
    show("mark");
    await go(
      $("mark"),
      [
        { opacity: 0, transform: "scale(1.5) rotate(-14deg)" },
        { opacity: 1, transform: "scale(1)" },
      ],
      260,
      "cubic-bezier(.6,0,.9,.5)",
      180,
    );
    buzz(18);
    await go(
      env,
      [{ transform: "rotateY(180deg) scale(1)" }, { transform: "rotateY(180deg) scale(.98)" }, { transform: "rotateY(180deg) scale(1)" }],
      220,
      out,
    );
    // only a letter we have goes into the postbox
    const { res, failed } = await sending;
    if (failed) return notSent();
    $("test").hidden = !res.mailbox; // only the test copy sends this
    if (res.mailbox) $("test").firstElementChild.onclick = () => (location.href = res.mailbox);
    if (LETTER) {
      measure(); // the postbox takes the space under the words
      settle();
    }
    // the postbox rises while the envelope lifts out of the way
    const at = (y, z, turn = 0) => ({ transform: `translateY(${y}px) rotate(${turn}deg) rotateY(180deg) scale(${z})` }),
      hover = Math.max((eh * k) / 2 + 12, bt * 0.52) - top - eh / 2,
      inside = slotY + (eh * k) / 2 + 8 - top - eh / 2;
    show("box");
    go(env, [at(0, 1), at(hover, k, -5)], 900, io);
    await go($("box"), [{ translate: "0 112%" }, { translate: "0 0" }], 820, "cubic-bezier(.3,1.25,.5,1)", 130);
    // slot opens, a small lift, then down it goes
    go($("slot"), [{ transform: "scaleY(1)" }, { transform: "scaleY(1.6)" }], 260, out);
    await go(env, [at(hover, k, -5), at(hover - 14, k, 0)], 300, out);
    $("clip").style.height = slotY + "px";
    await go(env, [at(hover - 14, k), at(inside, k)], 620, "cubic-bezier(.55,0,.7,.6)");
    hide("env");
    buzz([30, 40, 15]);
    go($("slot"), [{ transform: "scaleY(1.6)" }, { transform: "scaleY(1)" }], 300, spring);
    await go(
      $("box"),
      [
        { transform: "none" },
        { transform: "scale(1.035,.955)" },
        { transform: "translateY(-9px) scale(.985,1.02)" },
        { transform: "scale(1.012,.988)" },
        { transform: "none" },
      ],
      560,
      "ease-out",
    );
    if (!LETTER) window.scrollTo({ top: 0, behavior: "smooth" });
    await rise("done");
    state = "done";
  }

  // Post it to the Worker. The same id goes with every try.
  async function send() {
    const note = text.value.trim(),
      from = name.value.trim();
    const res = reply
      ? await api("mailbox/reply", { id: reading.id, name: from, note, client: letterId })
      : await api("thanks", { slug, email: email.value.trim(), name: from, note, id: letterId });
    draft.clear();
    letterId = newId();
    if (reply) reading.replied = true;
    return res;
  }
  // The stamp comes off and the same button tries again.
  function notSent() {
    hide("stamp", "mark");
    $("spot").style.visibility = "";
    email.readOnly = false;
    $("qp").innerHTML = "<span>That didn’t send. Your letter is still here, so please try again.</span>";
    place();
    rise("ask");
    rise("act");
    state = "address";
  }

  const STAMP = $("stamp").innerHTML;
  let mh, mt, low, gap, ys, many;
  // lay out the mailbox and the stack of letters, newest in front
  function lay() {
    measure();
    const W = stage.clientWidth,
      l = letters,
      n = l.length,
      mb = $("mb");
    mh = Math.min((W * 0.76 * 230) / 268, H * 0.4);
    mb.style.width = (mh * 268) / 230 + "px";
    mb.style.left = (W - (mh * 268) / 230) / 2 - 6 + "px";
    mb.style.height = mh + "px";
    mt = H * 0.36;
    mb.style.top = mt + "px";
    const t0 = Math.max(98, H * 0.15);
    gap = n > 1 ? Math.min(66, (H * 0.77 - t0 - eh) / (n - 1)) : 0;
    many = gap > 0 && gap < 50; // too many to fit: the stack scrolls and the mailbox moves out of the way
    if (many) gap = 58;
    const t1 = n > 1 ? t0 : Math.max(t0, H * 0.24);
    ys = l.map((_, i) => t1 + (n - 1 - i) * gap);
    low = many ? H - mt + 20 : n ? Math.max(ys[0] + eh + 30, H * 0.81) - (mh * 48) / 230 - mt : 0;
    const box = $("list"),
      from = many ? t0 - 12 : 0;
    box.className = many ? "many" : "";
    box.style.top = from + "px";
    box.innerHTML = l
      .map(
        (x, i) =>
          `<button class="let" data-i="${i}" style="top:${ys[i] - from}px;z-index:${i + 1}"><span class="f"></span><span class="s">${STAMP.replace(/id="([mp])"/g, `id="$1${i}"`).replace(/#([mp])\)/g, `#$1${i})`)}</span><span class="m">${markFor(x.date)}</span><span class="tl">To</span><span class="t"></span></button>`,
      )
      .reverse()
      .join("");
    if (many) box.insertAdjacentHTML("beforeend", `<i style="top:${ys[0] - from + eh}px"></i>`);
    document.querySelectorAll(".let").forEach((b) => {
      const x = l[b.dataset.i];
      b.querySelector(".f").textContent = "From " + signed(x);
      b.querySelector(".t").textContent = cap(myName());
      b.setAttribute("aria-label", (x.isNew ? "Open the new letter from " : "Open the letter from ") + signed(x));
      b.onclick = () => unfold(b);
    });
    $("peek").innerHTML = l
      .slice(-3)
      .map((_, i, a) => {
        const j = a.length - 1 - i;
        return `<rect x="${58 + j * 3}" y="${200 - j * 13}" width="${80 - j * 6}" height="${58 + j * 13}" rx="3" fill="#fffdfb" stroke="#eaded9"/>`;
      })
      .join("");
  }
  const myName = () => me.name || (me.reader ? "you" : "the writer");
  // at the mailbox: the flag is up when there are new letters
  async function arrive() {
    clean();
    state = "busy";
    lay();
    $("write").style.visibility = "hidden";
    const fresh = letters.filter((x) => x.isNew),
      n = fresh.length || letters.length,
      hi = (t) => (me.name ? `${me.name}, ${t}` : cap(t)),
      last = letters.length ? signed(letters.findLast((x) => x.isNew) || letters.at(-1)) : "";
    $("hh").textContent = !letters.length
      ? hi("your mailbox is empty")
      : fresh.length && fresh.length < letters.length
        ? hi(n > 1 ? `you have ${n} new letters` : "you have a new letter")
        : hi(n > 1 ? `you have ${n} letters` : "you have a letter");
    $("hp").textContent = !letters.length
      ? "When a letter arrives, we’ll email you."
      : !fresh.length
        ? "You’ve opened them all."
        : n > 1
          ? `The newest is from ${last}.`
          : `It’s from ${last}.`;
    if (letters.length === 1 && !fresh.length) $("hp").textContent = `It’s from ${last}.`;
    show("home");
    await go($("home"), [{ opacity: 0 }, { opacity: 1 }], 320);
    if (fresh.length) {
      await go($("flag"), [{ transform: "rotate(90deg)" }, { transform: "rotate(0deg)" }], 560, spring, 350);
      buzz(15);
      go($("mb"), [{ transform: "none" }, { transform: "translateY(-7px)" }, { transform: "none" }], 320, out);
    }
    rise("hello");
    if (!letters.length) return (state = "empty");
    state = "arrived"; // a quick tap counts while the button is still fading in
    rise("openb");
  }
  async function openBox() {
    if (state !== "arrived") return;
    state = "busy";
    fall("hello");
    fall("openb");
    await go($("door"), [{ transform: "scaleY(1)" }, { transform: "scaleY(0)" }], 240, "ease-in");
    await go($("doorb"), [{ transform: "scaleY(0)" }, { transform: "scaleY(-.36)" }], 300, spring);
    buzz(12);
    if (letters.some((x) => x.isNew)) go($("flag"), [{ transform: "rotate(0deg)" }, { transform: "rotate(90deg)" }], 420, io);
    const W = stage.clientWidth,
      mx = (W - (mh * 268) / 230) / 2 - 6 + (mh * 78) / 230,
      my = mt + (mh * 175) / 230,
      ls = [...document.querySelectorAll(".let")];
    go($("peek"), [{ opacity: 1 }, { opacity: 0 }], 260, "linear", 60);
    go($("mb"), [{ transform: "none" }, { transform: `translateY(${low}px)` }], 760, io, 260);
    await Promise.all(
      ls.map((b, j) => {
        const y = ys[b.dataset.i] + eh / 2;
        b.style.visibility = "visible";
        return go(
          b,
          [
            { opacity: 0, transform: `translate(${mx - W / 2}px,${my - y}px) scale(.2)` },
            { opacity: 1, offset: 0.12 },
            { transform: `translate(${(mx - W / 2) * 0.5}px,${(my - y) * 0.35 - 40}px) scale(.6) rotate(${j % 2 ? 5 : -5}deg)`, offset: 0.55 },
            { opacity: 1, transform: "none" },
          ],
          820,
          out,
          Math.min(j, 6) * 130,
        );
      }),
    );
    $("list").classList.add("still");
    state = "list";
    rise("mine");
  }
  // the list again, without the arrival
  function list() {
    clean();
    lay();
    show("home", "mine");
    $("write").style.visibility = "hidden";
    $("mb").style.transform = `translateY(${low}px)`;
    $("door").style.transform = "scaleY(0)";
    $("peek").innerHTML = "";
    $("doorb").style.transform = "scaleY(-.36)";
    document.querySelectorAll(".let").forEach((b) => (b.style.visibility = "visible"));
    $("list").classList.add("still");
    $("list").scrollTop = scrolled;
    state = "list";
  }
  let scrolled = 0;
  // folding, backwards
  async function unfold(b) {
    if (state !== "list") return;
    state = "busy";
    reading = letters[b.dataset.i];
    scrolled = $("list").scrollTop;
    const x = reading;
    if (x.isNew) {
      x.isNew = false;
      api("mailbox/open", { id: x.id }).catch(() => {});
    }
    fall("mine");
    document.querySelectorAll(".let").forEach(
      (o) =>
        o !== b &&
        go(
          o,
          [
            { opacity: 1, translate: "0 0" },
            { opacity: 0, translate: "0 40px" },
          ],
          260,
        ),
    );
    go($("mb"), [{ translate: "0 0" }, { translate: `0 ${H * 0.4}px` }], 420, io);
    await go(b, [{ translate: "0 0" }, { translate: `0 ${top - ys[b.dataset.i] + scrolled}px` }], 480, io);
    $("from").textContent = "From " + signed(x);
    $("to").textContent = cap(myName());
    $("mark").innerHTML = markFor(x.date);
    email.hidden = true;
    $("spot").style.visibility = "hidden";
    env.style.transform = "rotateY(180deg)";
    show("env", "stamp", "mark");
    $("home").style.visibility = "hidden";
    hide("mb");
    b.style.visibility = "hidden";
    turn($("front"), $("back"), 620);
    await go(
      env,
      [{ transform: "rotateY(180deg) scale(1)" }, { transform: "rotateY(90deg) scale(1.05)" }, { transform: "rotateY(0) scale(1)" }],
      620,
    );
    ph = H;
    paper(x.text, cap(signed(x)));
    const sh = $("sheet"),
      [a, m, c] = sh.children,
      k = Math.min(0.74, (eh - 16) / (ph / 3), (env.offsetWidth - 14) / stage.clientWidth),
      mid = (H - ph) / 2, // the letter's place in the middle of the box
      up = mid - H * 0.16,
      inY = top + eh / 2 - ph / 2 + 3,
      copy = m.querySelector(".copy");
    a.style.transform = "rotateX(-179.8deg)";
    c.style.transform = "rotateX(179.9deg)";
    for (const p of [a, c]) {
      p.children[0].style.opacity = 0;
      p.children[1].style.opacity = 1;
    }
    copy.style.visibility = "hidden";
    sh.style.transform = `translateY(${inY}px) scale(${k})`;
    $("flap").style.zIndex = 4;
    $("flap").style.transform = "scaleY(1)";
    show("sheet", "flap", "inn", "pocket");
    hide("env", "stamp", "mark");
    buzz(12);
    await go($("flap"), [{ transform: "scaleY(1)" }, { transform: "scaleY(-1)" }], 380);
    $("flap").style.zIndex = "";
    await go(sh, [{ transform: `translateY(${inY}px) scale(${k})` }, { transform: `translateY(${up}px) scale(${k})` }], 560);
    for (const i of ["flap", "inn", "pocket"]) go($(i), [{ translate: "0 0" }, { translate: `0 ${H}px` }], 520, "cubic-bezier(.6,0,.9,.6)");
    await go(sh, [{ transform: `translateY(${up}px) scale(${k})` }, { transform: `scale(${k})` }], 420, out);
    copy.style.visibility = "";
    buzz(8);
    turn(a.children[1], a.children[0], 440);
    await go(a, [{ transform: "rotateX(-179.8deg)" }, { transform: "none" }], 440);
    buzz(8);
    turn(c.children[1], c.children[0], 440);
    await go(c, [{ transform: "rotateX(179.9deg)" }, { transform: "none" }], 440);
    await go(sh, [{ transform: `scale(${k})` }, { transform: "none" }], 560);
    fill();
    show("read");
    go($("read").querySelector(".bar"), [{ opacity: 0 }, { opacity: 1 }], 260);
    state = "read";
  }
  function fill() {
    $("rt").textContent = reading.text;
    fit($("rt"), reading.text.length);
    $("rt").scrollTop = 0;
    $("rn").textContent = cap(signed(reading));
    $("reply").textContent = reading.replied ? "Write again" : "Write back";
  }
  // write back: the same editor, already addressed
  function writeBack() {
    if (state !== "read") return;
    clean();
    reply = true;
    to = person(reading.from, me.reader ? "writer" : "reader");
    letterId = newId();
    address();
    $("bto").hidden = true;
    $("tolet").hidden = false;
    $("tolet").textContent = `← ${to.letter}`;
    $("write").style.visibility = "";
    state = "write";
    size();
    text.focus({ preventScroll: true });
  }
  // who the letter is to, and anything already written
  function address() {
    const d = draft.get();
    text.value = d.text || "";
    name.value = d.name || me.name || "";
    $("bto").textContent = "To " + to.noun;
    text.placeholder = `Dear ${to.dear},`;
    text.setAttribute("aria-label", "Your letter to " + to.noun);
  }
  function backToLetter() {
    clean();
    $("write").style.visibility = "hidden";
    fill();
    show("read");
    state = "read";
  }
  function clean() {
    document.getAnimations().forEach((a) => {
      if (!(a instanceof CSSAnimation)) a.cancel();
    });
    hide("flap", "inn", "pocket", "sheet", "env", "stamp", "mark", "box", "ask", "act", "done", "home", "hello", "openb", "mine", "read");
    for (const i of ["flap", "sheet", "mb", "stamp", "mark", "door", "doorb"]) if ($(i)) $(i).style.transform = "";
    if (!LETTER) {
      $("list").innerHTML = "";
      $("list").className = "";
      $("mb").style.visibility = "";
    }
    $("flap").style.zIndex = "";
    $("spot").style.visibility = "";
    env.style.transform = "";
    $("clip").style.height = "";
    email.readOnly = false;
  }
  // "We couldn't open it" and "try again", in place of the mailbox
  function problem(title, line, again) {
    clean();
    $("write").style.visibility = "hidden";
    $("oh").textContent = title;
    $("op").textContent = line;
    $("retry").hidden = !again;
    rise("oops");
    state = "oops";
  }
  async function openMailbox() {
    token = location.hash.slice(1);
    $("write").style.visibility = "hidden";
    hide("oops");
    try {
      const box = await api("mailbox");
      me = { name: box.name, reader: box.reader };
      letters = box.letters;
      await arrive();
    } catch (e) {
      if (e.status === 404)
        problem("We can’t find this mailbox", "Please open it from the link in our email. If that doesn’t work, write to team@gratefulness.me.");
      else problem("Your mailbox didn’t open", "Please check your connection and try again.", true);
    }
  }
  function edit() {
    clean();
    $("stick").disabled = !ok();
    $("write").style.visibility = "";
    state = "write";
    size();
  }
  $("send").onclick = fold;
  $("stick").onclick = stick;
  $("edit").onclick = () => state === "address" && edit();
  text.oninput = name.oninput = () => {
    size();
    draft.set();
  };
  email.oninput = () => ($("stick").disabled = !ok());
  email.onkeydown = (e) => {
    if (e.key === "Enter") stick();
  };
  let width = innerWidth;
  addEventListener("resize", () => {
    if (LETTER) {
      // phones also send this when the keyboard or the address bar moves
      if (innerWidth === width || stage.hidden) return;
      width = innerWidth;
      if (state === "write") return grow();
    }
    if (state === "write") measure();
    else if (state === "address") {
      measure();
      if (LETTER) inBox();
      place();
    } else if (state === "list") list();
  });
  // "Thank <name>": the box opens into the letter, with the keyboard ready
  function start() {
    slug = thanks.dataset.thanks;
    to = person(thanks.dataset.name, "writer");
    letterId = newId();
    // Count the tap, so we can compare taps with letters sent. Nothing waits on it.
    fetch(API + "thanks", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug, tap: true }),
      keepalive: true,
    }).catch(() => {});
    const from = thanks.offsetHeight;
    for (const el of thanks.children) el.hidden = el !== stage;
    thanks.classList.add("is-open");
    stage.style.height = from + "px";
    address();
    $("write").style.visibility = "";
    text.focus();
    stage.offsetHeight; // so the box grows from the size it had
    size();
    go($("write"), [{ opacity: 0 }, { opacity: 1 }], 320, out);
  }
  if (LETTER) {
    name.after($("send"));
    // Going from the letter to the name, Safari would scroll the letter away. The name is already on the screen, so stay put.
    name.addEventListener("touchend", (e) => {
      if (document.activeElement !== text) return;
      e.preventDefault();
      name.focus({ preventScroll: true });
    });
    thanks.hidden = false;
    thanks.querySelector(".st-thanks__btn").onclick = start;
  } else {
    measure();
    $("open").onclick = $("mb").onclick = openBox;
    $("tolist").onclick = () => state === "read" && list();
    $("reply").onclick = writeBack;
    $("tolet").onclick = () => state === "write" && backToLetter();
    $("retry").onclick = () => openMailbox();
    $("back2").onclick = () => state === "done" && list();
    openMailbox();
    addEventListener("hashchange", () => openMailbox());
  }
})();
