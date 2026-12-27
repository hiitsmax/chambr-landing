import { Face, GRAIN, ground, wall } from "./dither.js";

// The page is a story that the scroll tells. Each scene is a pure function of p, from 0 (it takes the screen) to 1 (it lets it go):
// to scroll back plays it backwards, and that is the exit of each thing. One gesture of the reader goes to the next of the STOPS.
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const out = (x) => 1 - (1 - x) ** 3, into = (x) => x ** 3;
const still = document.documentElement.classList.contains("play") === false;
const small = () => innerWidth <= 1180;
const icon = (el, name) => $("use", el).setAttribute("href", `#i-${name}`);
const on = (el, yes) => el.toggleAttribute("data-on", !!yes);
const set = (el, text) => { if (el.textContent !== text) el.textContent = text; };

const faces = new Map($$("canvas[data-face]").map((el) => [el, new Face(el, el.parentElement.clientWidth > 44 ? GRAIN : 1)]));
const faceIn = (el) => faces.get($("canvas[data-face]", el));

// The words of an answer, one by one. A mark shows only when its first word is there.
function words(take) {
  take.before(Object.assign(document.createElement("span"), { className: "sr", textContent: take.textContent })); // the whole answer, for who listens
  take.setAttribute("aria-hidden", "true");
  const walk = document.createTreeWalker(take, NodeFilter.SHOW_TEXT), nodes = [];
  while (walk.nextNode()) nodes.push(walk.currentNode);
  const all = nodes.flatMap((n) => {
    const made = (n.data.match(/\s*\S+\s*/g) ?? []).map((w) => Object.assign(document.createElement("span"), { textContent: w, className: "w" }));
    n.replaceWith(...made);
    return made;
  });
  const caret = Object.assign(document.createElement("i"), { className: "caret" });
  take.append(caret);
  let shown = -1;
  return (f) => {
    const n = Math.round(f * all.length);
    caret.hidden = f <= 0 || f >= 1;
    if (n === shown) return;
    shown = n;
    all.forEach((w, i) => { w.hidden = i >= n; if (w.parentElement !== take && w === w.parentElement.firstChild) w.parentElement.hidden = i >= n; });
  };
}
// A message takes its place and leaves it with a move: it needs a box around it that can close.
function row(el) {
  const box = document.createElement("div"), inner = document.createElement("div");
  box.className = "row"; el.replaceWith(box); box.append(inner); inner.append(el);
  return box;
}

/* 1. The table: a question, and who sits down. Each trio is a real pick of chambr for that question and that kind of minds. */
const PEOPLE = {
  Q319331: ["Josiah Wedgwood", "Potter and manufacturer"], Q446490: ["Hetty Green", "Gilded Age financier"], Q313744: ["Auguste Escoffier", "French chef"],
  Q5586: ["Katsushika Hokusai", "Edo painter"], Q6527: ["Jean-Jacques Rousseau", "Genevan philosopher"], Q7186: ["Marie Curie", "Physicist and chemist"],
  Q313348: ["Jean-Henri Fabre", "Observer of insects"], Q193871: ["Marshall McLuhan", "Media theorist"], Q11641: ["Grace Hopper", "Computer pioneer"],
  Q4604: ["Confucius", "Teacher of ritual"], Q101638: ["Mary Wollstonecraft", "Radical writer"], Q191004: ["Carl Rogers", "Therapist"],
};
const TABLES = [
  { ask: "Is it too late to learn to paint?", kind: ["Deep", "anchor"], ids: ["Q5586", "Q6527", "Q7186"], star: "Hokusai." },
  { ask: "Should I quit my job to open a bakery?", kind: ["Pragmatic", "hammer"], ids: ["Q319331", "Q446490", "Q313744"], star: "Escoffier." },
  { ask: "I can't stop checking my phone.", kind: ["Strange", "orbit"], ids: ["Q313348", "Q193871", "Q11641"], star: "Grace Hopper." },
  { ask: "How do I tell my father he is wrong?", kind: ["Deep", "anchor"], ids: ["Q4604", "Q101638", "Q191004"], star: "Confucius." },
].map((s) => {
  const sent = 500 + s.ask.length * 48, here = sent + 500, bye = here + 5200, erased = bye + 500 + s.ask.length * 16;
  return { ...s, sent, here, bye, erased, end: erased + 500 };
});
const LOOP = TABLES.reduce((sum, s) => sum + s.end, 0);
function intro(root) {
  const guests = $$(".guest", root), portraits = guests.map((g) => new Face($("canvas", g))), typed = $(".typed", root), go = $(".go", root), kind = $(".kind", root), who = $(".who", root);
  let table = null, star = TABLES[0].star, thinking = 0;
  const name = (text) => {
    if (text === star) return;
    star = text;
    const old = $("b:last-child", who), next = Object.assign(document.createElement("b"), { textContent: text });
    who.append(next);
    if (still) return old.remove();
    next.animate([{ clipPath: "inset(0 0 100% 0)", translate: "0 60%" }, { clipPath: "inset(-10% -5% -25% -5%)", translate: "0 0" }], { duration: 620, easing: "cubic-bezier(.16,1,.3,1)" });
    old.animate([{ clipPath: "inset(-10% -5% -25% -5%)", translate: "0 0" }, { clipPath: "inset(100% 0 0 0)", translate: "0 -60%" }], { duration: 300, easing: "ease-in", fill: "forwards" }).finished.then(() => old.remove());
  };
  return {
    measure() { portraits.forEach((f) => f.measure()); },
    get heat() { return thinking; },
    render(p, ms) {
      let t = ms % LOOP, s = TABLES[0];
      for (s of TABLES) { if (t < s.end) break; t -= s.end; }
      if (table !== s) {
        table = s;
        s.ids.forEach((id, i) => { portraits[i].show(id); $("b", guests[i]).textContent = PEOPLE[id][0]; $("span", guests[i]).textContent = PEOPLE[id][1]; });
        if ($("span", kind).textContent !== s.kind[0]) {
          set($("span", kind), s.kind[0]); icon(kind, s.kind[1]);
          if (!still) for (const el of [$("span", kind), $("svg", kind)]) el.animate([{ opacity: 0, translate: "0 8px" }, {}], { duration: 250, easing: "cubic-bezier(.16,1,.3,1)" });
        }
      }
      const letters = t < s.bye + 500 ? seg(t, 500, s.sent) : 1 - seg(t, s.bye + 500, s.erased);
      set(typed, s.ask.slice(0, Math.round(letters * s.ask.length)));
      on(go, letters === 1); go.toggleAttribute("data-press", t > s.sent + 260 && t < s.sent + 460);
      thinking = t > s.sent + 300 && t < s.here + 1600 ? 1 : 0;
      if (t > s.here + 700 && t < s.end) name(s.star);
      guests.forEach((g, i) => {
        const come = seg(t, s.here + i * 220, s.here + i * 220 + 700), gone = Math.max(seg(t, s.bye + i * 90, s.bye + i * 90 + 420), seg(p, .25 + i * .12, .7 + i * .12));
        g.style.translate = `0 ${((1 - out(come)) + into(gone)) * 102}%`;
        portraits[i].draw(seg(t, s.here + i * 220 + 150, s.here + i * 220 + 1500) * (1 - gone), ms, !still);
      });
    },
  };
}

/* 2. The wall: the scroll prints the same faces again and again, each time in another way. */
function minds(root) {
  const el = $(".wall", root), art = wall(el), notes = $$(".notes article", root), tag = $(".nametag", root), stage = $(".stage", root), pointer = [-9, -9];
  const END = 4, IDS = ["Q237173", "Q6512", "Q9387"];
  let ready = false, was = 0, here = null;
  if (!art) el.classList.add("plain");
  else Promise.all([fetch("assets/faces.json").then((r) => r.json()), new Promise((done, no) => { const img = new Image(); img.onload = () => done(img); img.onerror = no; img.src = "assets/faces.webp"; })])
    .then(([data, img]) => { art.load(img, data); ready = true; measure(); wake(); }).catch(() => el.classList.add("plain"));
  const measure = () => ready && art.size(stage.clientWidth, stage.clientHeight, END, IDS);
  const hide = () => { here = null; pointer[0] = pointer[1] = -9; on(tag, false); };
  const label = () => {
    if (!here) return;
    const name = here.note ? "" : art.who(here.x, here.y);
    if (name) { set(tag, name); tag.style.left = `${Math.min(here.x, stage.clientWidth - tag.offsetWidth - 24)}px`; tag.style.top = `${here.y}px`; }
    on(tag, name);
  };
  stage.addEventListener("pointermove", (e) => {
    if (!ready || e.pointerType === "touch") return;
    const box = stage.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
    here = { x, y, note: !!e.target.closest(".notes article") };
    pointer[0] = x / el.clientWidth; pointer[1] = y / el.clientHeight;
    label();
  });
  stage.addEventListener("pointerleave", hide);
  return {
    measure,
    render(p, ms, raw) {
      const now = p < .33 ? 0 : p < .7 ? 1 : 2;
      notes.forEach((n, i) => on(n, i === now));
      if (ready) art.paint({ t: still ? 0 : ms / 1000, pan: END * seg(p, 0, .82), stage: 4 * seg(p, .06, .74), come: still ? 1 : seg(raw, -.14, .05), leave: seg(p, .8, .95), pointer });
      if (ready && p !== was) { was = p; label(); } // the faces move under a pointer that rests
    },
  };
}

/* 3. One question, two ways to talk. What they say is what chambr answered. */
function talk(root) {
  const windows = $$(".window", root).map((el) => ({ el, write: words($(".take", el)), face: faceIn(el) }));
  const messages = $$(".group .msg", root).map((el) => ({ el, write: words($(".take", el)), face: faceIn(el), row: row(el) }));
  const mine = $$(".group .you", root).map(row), seats = $$(".seat", root), typed = $(".typed", root), go = $(".go", root), pair = $(".pair", root), thread = $(".thread", root);
  const ONE = "My best friend owes me money. Do I ask for it back?", NAME = "@Max Weber", TWO = " and if he says no?";
  const SPAN = [[.30, .40], [.425, .505], [.51, .58], [.74, .81], [.85, .94]], WHO = [0, 1, 2, 2, 0];
  return {
    measure() {},
    render(p, ms) {
      const first = seg(p, .01, .13), second = seg(p, .62, .70), sent = [.16, .725];
      const text = p < sent[0] ? ONE.slice(0, Math.round(first * ONE.length)) : p < .62 || p >= sent[1] ? "" : (NAME + TWO).slice(0, Math.max(1, Math.round(second * (NAME + TWO).length)));
      if (typed.textContent !== text) {
        const cut = text.startsWith("@") ? Math.min(NAME.length, text.length) : 0, at = document.createElement("span");
        at.className = cut === NAME.length ? "at" : ""; at.textContent = text.slice(0, cut);
        typed.replaceChildren(at, text.slice(cut));
      }
      const leave = p < .62 ? seg(p, .152, sent[0]) : seg(p, .717, sent[1]), line = typed.parentElement;
      line.style.opacity = text ? 1 - leave : ""; line.style.translate = text ? `0 ${-8 * leave}px` : "";
      go.toggleAttribute("data-press", (p > .148 && p < sent[0]) || (p > .713 && p < sent[1]));
      on(go, (p > .13 && p < sent[0]) || (p > .70 && p < sent[1]));
      windows.forEach(({ el, write, face }, i) => {
        const f = small() ? seg(p, .175 + i * .01, .24 + i * .08) : seg(p, .19 + i * .012, .34 + i * .025), busy = f > 0 && f < 1;
        write(f); on(el, p > .165); face.draw(1, ms, busy && !still);
      });
      mine.forEach((m, i) => on(m, p >= sent[i]));
      messages.forEach(({ el, write, face, row }, i) => {
        const [a, b] = SPAN[i], f = seg(p, a, b);
        write(f); on(row, p >= a - .012); el.toggleAttribute("data-waits", f <= 0); face.draw(1, ms, f < 1 && p >= a - .012 && !still);
      });
      seats.forEach((s, i) => {
        const writes = SPAN.some(([a, b], j) => WHO[j] === i && p >= a - .012 && p < b) || (p > .19 && p < .3);
        const waits = p > .76 && p < .835 && i !== 2, listens = i === 1 && p >= .835;
        s.dataset.state = writes ? "writes" : waits ? "waits" : listens ? "listens" : "";
        if (i < 2) icon(s.querySelector("svg"), waits || i === 0 ? "hourglass" : "ear");
        on(s, i === 2 && p > .63 && p < .665);
      });
      // A narrow page shows one window at a time, as the app does.
      pair.style.setProperty("--strip", out(seg(p, .26, .30)) + out(seg(p, .35, .39)));
      pair.style.setProperty("--slide", out(seg(p, .43, .49)));
    },
  };
}

/* 4. Three subscriptions go in, chambr comes out. The numbers are examples. */
function engine(root) {
  const stage = $(".stage", root), core = $(".core", root), result = $(".out", root), stream = $(".stream", root), ctx = stream.getContext("2d"), captions = $$(".captions p", root);
  const hand = {}; // what the reader moved: the scroll does not touch it again
  const LEFT = { claude: 82, codex: 28, antigravity: 64 };
  const plans = $$(".plan", root).map((el) => {
    const id = el.dataset.plan, get = (k) => { const box = $(`[data-k=${k}]`, el), input = $("input", box); input.addEventListener("input", () => { hand[id + k] = +input.value; wake(); }); return { box, input, say: $("span", box) }; };
    return { el, id, state: $(".state", el), favor: get("favor"), floor: get("floor"), awake: 1, x: 0, y: 0, w: 0, h: 0 };
  });
  const mac = $$(".mac .msg", root).map((el) => ({ el, write: words($(".take", el)), face: faceIn(el), row: row(el) })), asked = row($(".mac .you", root)), agent = $(".agent", root);
  const CELL = 4, dice = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  let c = { x: 0, y: 0, top: 0 }, then = 0;
  // The keyboard can come here when the cards are not complete: bring them back.
  $(".plans", root).addEventListener("focusin", (e) => {
    const long = root.offsetHeight - innerHeight, p = (scrollY - root.offsetTop) / long;
    if (!still && e.target.matches(":focus-visible") && (p < .08 || p > .58)) scrollTo({ top: root.offsetTop + .4 * long });
  });
  const place = (el) => { let x = 0, y = 0; for (let n = el; n && n !== stage; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } return { x: x + el.offsetWidth / 2, y: y + el.offsetHeight / 2, w: el.offsetWidth, h: el.offsetHeight }; };
  const goal = (id, k, p) => k === "favor"
    ? id === "claude" ? 50 + 50 * seg(p, .21, .29) : id === "codex" ? 50 - 30 * seg(p, .26, .34) : 50 + 20 * seg(p, .31, .38)
    : id === "codex" ? 10 + 30 * seg(p, .43, .52) : id === "claude" ? 20 - 10 * seg(p, .48, .55) : 20;
  return {
    measure() {
      plans.forEach((s) => Object.assign(s, place(s.el)));
      const at = place(core); c = { x: at.x, y: at.y, top: at.y - at.h / 2 };
      stream.width = Math.ceil(stage.clientWidth / CELL); stream.height = Math.ceil(stage.clientHeight / CELL);
      Object.assign(stream.style, { width: `${stream.width * CELL}px`, height: `${stream.height * CELL}px` });
    },
    render(p, ms, raw) {
      if (still) p = .5;
      const now = p < .19 ? 0 : p < .41 ? 1 : p < .62 ? 2 : 3;
      captions.forEach((el, i) => on(el, i === now));
      ctx.clearRect(0, 0, stream.width, stream.height);
      let load = 0;
      const calm = still ? 1 : 1 - Math.exp(-Math.max(0, ms - then) * .008); then = ms;
      plans.forEach((s, i) => {
        const come = out(seg(raw, -.10 + i * .05, .04 + i * .05)), gone = seg(p, .57 + i * .03, .66 + i * .03), e = into(gone);
        const favor = Math.round(hand[`${s.id}favor`] ?? goal(s.id, "favor", p)), floor = Math.round(hand[`${s.id}floor`] ?? goal(s.id, "floor", p)), rests = LEFT[s.id] < floor;
        if (+s.favor.input.value !== favor) s.favor.input.value = favor;
        if (+s.floor.input.value !== floor) s.floor.input.value = floor;
        set(s.favor.say, `${favor}`); set(s.floor.say, `${LEFT[s.id]}% left`);
        s.floor.box.dataset.rest = `keep ${floor}%`;
        s.favor.box.style.setProperty("--fill", `${favor}%`); s.floor.box.style.setProperty("--fill", `${LEFT[s.id]}%`);
        s.floor.box.toggleAttribute("data-low", rests); s.el.toggleAttribute("data-rests", rests); set(s.state, rests ? "Resting" : "Connected");
        s.awake += ((rests ? 0 : 1) - s.awake) * calm;
        s.el.style.translate = still ? "" : `${(c.x - s.x) * e}px ${(1 - come) * -40 + (c.y - s.y) * e}px`;
        s.el.style.scale = still ? "" : 1 - .94 * e;
        s.el.style.opacity = still ? "" : come * (1 - seg(gone, .8, 1)); s.el.style.pointerEvents = !still && gone > 0 ? "none" : "";
        load = Math.max(load, seg(gone, .75, .9) * (1 - seg(gone, .97, 1)));
        // The grains that run from the card to chambr: more for a subscription that speaks more.
        const share = still ? 0 : favor / 100 * s.awake * seg(p, .10 + i * .03, .2 + i * .03) * (1 - seg(p, .55, .60)), y0 = s.y + s.h / 2, many = Math.round(share * 130);
        ctx.fillStyle = "#07303f";
        for (let g = 0; g < many; g++) {
          const u = (dice(g + i * 200) + ms * .00022 * (.7 + dice(g + 9) * .6)) % 1, bend = u * u * (3 - 2 * u), wide = s.w * .7 * (1 - bend);
          const size = dice(g + 31) > .72 ? 2 : 1;
          ctx.fillRect(Math.round((s.x + (c.x - s.x) * bend + (dice(g + 77 + i * 50) - .5) * wide) / CELL), Math.round((y0 + (c.top - y0) * u) / CELL), size, size);
        }
      });
      core.style.scale = still ? "" : 1 + load * .14;
      const open = still ? 1 : out(seg(p, .72, .80));
      result.style.scale = still ? "" : .08 + .92 * open; result.style.opacity = still ? "" : seg(p, .72, .74); result.style.pointerEvents = open < 1 ? "none" : "";
      on(asked, still || p > .78);
      mac.forEach(({ el, write, face, row }, i) => {
        const a = .79 + i * .055, f = still ? 1 : seg(p, a, a + .05);
        write(f); on(row, still || p > a - .01); el.toggleAttribute("data-waits", f <= 0); face.draw(1, ms, f > 0 && f < 1);
      });
      on(agent, still || p > .78);
    },
  };
}

/* The steps. A gesture (wheel, swipe, key) starts one move to the next stop, and the scenes play on the way.
   After the last stop, the download, the page scrolls as each page does. */
const STOPS = () => ({
  intro: [0],
  minds: [.24, .59, .98], // one for each note: blocks; dots, then lines; the grain of the app, then the three who stay
  talk: innerWidth <= 700 ? [.145, .255, .345, .425, .59, .705, .97] : [.145, small() ? .425 : .405, .59, .705, .97],
  engine: [.18, .40, .56, .99],
});
// The marks on the rail and the menu say where the reader is.
const rail = $(".rail"), parts = $$("a", rail).map((el) => ({ el, id: el.hash.slice(1), first: 0, ticks: [] }));
function ruler(counts) {
  let first = 0;
  parts.forEach((part, i) => {
    part.first = first; first += counts[i];
    part.ticks.forEach((t) => t.remove());
    part.ticks = Array.from({ length: counts[i] }, () => document.createElement("i"));
    part.el.append(...part.ticks);
  });
  rail.hidden = false; told = -1;
}
let told = -1;
function tell(i) {
  if (i === told) return;
  told = i;
  const now = parts.findLast((part) => part.first <= i);
  parts.forEach((part) => part.ticks.forEach((t, k) => on(t, part.first + k === i)));
  $$(".rail a, .top a[href^='#']:not(.brand)").forEach((a) => (a.hash.slice(1) === now.id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
}
function steps() {
  let marks = [], stops = [], here = 0, to = null, from = 0, began = 0, long = 1, run = 0, asked = 0, rest = 0;
  const end = () => stops.at(-1);
  const find = () => {
    const vh = innerHeight, each = STOPS();
    marks = [...scenes.flatMap((s) => each[s.name].map((p) => [s.name, p])), ["get", 0]];
    stops = scenes.flatMap((s) => each[s.name].map((p) => Math.round(s.el.offsetTop + p * (s.el.offsetHeight - vh))));
    const sheet = $(".sheet", get), low = get.offsetTop + get.offsetHeight - vh; // the whole sheet, or its top where the screen is too low for it
    ruler([...scenes.map((s) => each[s.name].length), 1]);
    stops.push(Math.round(Math.max(get.offsetTop, Math.min(low, sheet.getBoundingClientRect().top + scrollY - 80))));
    for (const id of ["minds", "talk"]) { const s = scenes.find((x) => x.name === id); $(`.land#${id}`).style.top = `${each[id][0] * (s.el.offsetHeight - vh)}px`; }
  };
  const jump = (y) => scrollTo({ top: y, behavior: "instant" });
  const move = (ms) => {
    const x = clamp((ms - began) / long);
    jump(from + (stops[to] - from) * (x * x * (3 - 2 * x)));
    if (x < 1) run = requestAnimationFrame(move); else { here = to; to = null; }
  };
  // The next step is a walk. A step far away is a cut: the scenes between them do not flash by.
  const seek = (i) => {
    const now = near();
    if (Math.abs(i - now) <= 1) { if (i !== to && Math.abs(stops[i] - scrollY) > 2) go(i); return; }
    cancelAnimationFrame(run); clearTimeout(rest);
    to = null; here = i;
    const cut = () => { jump(stops[i]); snap = true; frame(performance.now()); snap = false; };
    document.documentElement.toggleAttribute("data-back", i < now);
    if (document.startViewTransition) document.startViewTransition(cut).finished.catch(() => {}); else cut();
  };
  const near = () => to ?? (scrollY >= end() - 2 ? stops.length - 1 : stops.reduce((best, s, k) => (Math.abs(s - scrollY) < Math.abs(stops[best] - scrollY) ? k : best), 0));
  const go = (i) => {
    const far = Math.abs(stops[i] - scrollY) / innerHeight, back = stops[i] < scrollY;
    cancelAnimationFrame(run);
    to = i; from = scrollY; began = asked = performance.now(); long = clamp(far * (back ? 700 : 1150), 500, back ? 1500 : 2600);
    run = requestAnimationFrame(move);
  };
  const step = (dir) => {
    if (performance.now() - asked < 450) return;
    const y = to === null ? scrollY : stops[to];
    const i = dir > 0 ? stops.findIndex((s) => s > y + 2) : stops.findLastIndex((s) => s < y - 2);
    if (i >= 0) go(i);
  };
  // After the last stop the page is free, and the way back stops there first.
  const free = (dir) => to === null && (scrollY > end() + 2 || (dir > 0 && scrollY >= end() - 2));

  // One push on a trackpad is a long tail of wheel events. A new gesture comes after a silence, turns around, or grows again after it became weak.
  // A mouse wheel that keeps turning sends equal pushes: each time a move is done, it makes the next.
  let seen = 0, first = 0, sum = 0, sign = 0, low = 0, peak = 0, spent = false;
  const zoomed = () => (visualViewport?.scale ?? 1) > 1.01; // two fingers made the page large: it moves as each page does
  addEventListener("wheel", (e) => {
    if (e.ctrlKey || zoomed() || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return;
    const now = performance.now(), size = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1), dir = Math.sign(e.deltaY);
    const turning = size >= 40 && size === peak && low === peak && to === null && now - asked > 900 && now - first > 900;
    if (now - seen > 200 || dir !== sign || (low < peak / 3 && size > low * 2 + 20) || turning) { first = now; sum = 0; peak = 0; spent = false; }
    seen = now; sign = dir; sum += size; if (size >= peak) { low = peak && size === peak ? low : size; peak = size; } else low = Math.min(low, size);
    if (free(dir) && !spent) {
      if (dir < 0) { e.preventDefault(); spent = scrollY - size < end(); jump(Math.max(end(), scrollY - size)); if (spent) here = stops.length - 1; }
      return;
    }
    e.preventDefault();
    if (!spent && sum >= 6) { spent = true; step(dir); }
  }, { passive: false });

  let finger = null;
  addEventListener("touchstart", (e) => { finger = e.touches.length === 1 && !e.target.closest("input, .rail") && !zoomed() ? { y: e.touches[0].clientY, x: e.touches[0].clientX, spent: false, free: null } : null; }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (!finger || e.touches.length > 1) return;
    const dy = finger.y - e.touches[0].clientY, dx = finger.x - e.touches[0].clientX;
    if (dy) finger.free ??= free(Math.sign(dy));
    if (finger.free) return;
    if (e.cancelable) e.preventDefault();
    if (!finger.spent && Math.abs(dy) > 24 && Math.abs(dy) > Math.abs(dx)) { finger.spent = true; step(Math.sign(dy)); }
  }, { passive: false });

  addEventListener("keydown", (e) => {
    if (e.key === "Home" || e.key === "End") { cancelAnimationFrame(run); to = null; }
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.target.closest("input")) return;
    const dir = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, " ": e.shiftKey ? -1 : 1 }[e.key];
    if (!dir || free(dir)) return;
    e.preventDefault();
    if (!e.repeat) step(dir);
  });

  // A link, the scrollbar or a finger that slides can leave the page between two stops: it goes to the near one.
  const settle = () => {
    if (to !== null || zoomed()) return;
    if (scrollY >= end() - 2) { here = stops.length - 1; return; }
    const i = near();
    if (Math.abs(stops[i] - scrollY) > 2) go(i); else here = i;
  };
  addEventListener("scroll", () => { clearTimeout(rest); if (to === null) rest = setTimeout(settle, 300); }, { passive: true });

  // The links to the sections, and the rail: a press goes to the mark, and a drag goes along the marks.
  addEventListener("click", (e) => {
    const a = e.target.closest("a[href^='#']"), part = a && parts.find((x) => x.id === a.hash.slice(1));
    if (!part || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (rail.contains(a) && e.detail) return; // the pointer did it already
    history.replaceState(null, "", a.hash);
    seek(part.first);
  });
  let held = -1;
  const drag = (e) => {
    const all = parts.flatMap((part) => part.ticks), far = (t) => { const box = t.getBoundingClientRect(); return Math.abs(box.top + box.height / 2 - e.clientY); };
    const i = all.reduce((best, t, k) => (far(t) < far(all[best]) ? k : best), 0);
    if (i === held) return;
    held = i;
    parts.forEach((part) => part.el.toggleAttribute("data-held", part.ticks.includes(all[i])));
    seek(i);
  };
  rail.addEventListener("pointerdown", (e) => { if (e.button) return; e.preventDefault(); rail.setPointerCapture(e.pointerId); held = -1; drag(e); });
  rail.addEventListener("pointermove", (e) => { if (rail.hasPointerCapture(e.pointerId)) drag(e); });
  for (const type of ["pointerup", "pointercancel"]) rail.addEventListener(type, () => parts.forEach((part) => part.el.removeAttribute("data-held")));

  return {
    now: near,
    // The heights changed: the reader stays at the same step.
    measure() {
      const kept = to ?? here, was = stops.length && scrollY <= end() + 2, old = marks[kept];
      find();
      if (!was) return;
      cancelAnimationFrame(run); to = null;
      here = marks.reduce((b, m, i) => (m[0] === old[0] && (marks[b][0] !== old[0] || Math.abs(m[1] - old[1]) < Math.abs(marks[b][1] - old[1])) ? i : b), 0);
      jump(stops[here]);
    },
  };
}

/* The page. */
const make = { intro, minds, talk, engine };
const scenes = $$("[data-scene]").map((el) => ({ el, name: el.dataset.scene, ...bind(make[el.dataset.scene](el)) }));
function bind(s) { return { measure: s.measure, render: s.render, get: s }; }
const base = $(".ground"), art = ground(base), get = $("#download"), mouse = [.5, .5], aim = [.5, .5];
const sky = { word: 0, heat: 0, blue: 0 };
let flow = 2, last = 0, clock = 0, wasY = scrollY, rush = 0;

function frame(ms) {
  const dt = Math.min(.1, (ms - last) / 1000), vh = innerHeight, ease = (speed) => still || snap ? 1 : 1 - Math.exp(-dt * speed);
  last = ms; if (!still) clock += dt * 1000;
  rush = Math.max(rush * Math.exp(-dt * 3), clamp(Math.abs(scrollY - wasY) / vh * 1.6)); wasY = scrollY;
  const goal = { word: 0, heat: 0, blue: 0 };
  for (const s of scenes) {
    const box = s.el.getBoundingClientRect(), raw = -box.top / Math.max(1, box.height - vh);
    if (s.name === "engine") goal.blue = seg(box.top, vh * .9, vh * .1) * seg(box.bottom, vh * .1, vh * .9);
    if (box.top > vh * 1.2 || box.bottom < -vh * .2) continue;
    s.render(still ? { intro: 0, minds: .6, talk: 1, engine: .5 }[s.name] : clamp(raw), still ? TABLES[0].bye - 100 : clock, raw);
    if (s.name === "intro" && box.bottom > 0) goal.heat = s.get.heat * .8;
  }
  goal.word = seg(get.getBoundingClientRect().top, vh * .75, vh * .1);
  goal.heat = still ? 0 : Math.max(goal.heat, rush);
  sky.word += (goal.word - sky.word) * ease(4); sky.heat += (goal.heat - sky.heat) * ease(2.2); sky.blue += (goal.blue - sky.blue) * ease(6);
  tell(story ? story.now() : parts.findLastIndex((part) => $(`#${part.id}`).getBoundingClientRect().top <= vh / 2));
  if (!still) flow += dt * (.05 + sky.heat * .12);
  document.documentElement.toggleAttribute("data-sea", sky.blue > .5);
  for (const i of [0, 1]) mouse[i] += (aim[i] - mouse[i]) * ease(4);
  art?.paint({ t: 40 + (still ? 0 : clock / 1000), flow, ...sky, mouse });
}
function wake() { if (last) frame(performance.now()); }
let story = null, snap = false;
const measure = () => { art?.size(); faces.forEach((f) => f.measure()); scenes.forEach((s) => s.measure()); story?.measure(); wake(); };
const near = new IntersectionObserver((all) => all.forEach((e) => { if (e.isIntersecting) { near.unobserve(e.target); faces.get(e.target).show(e.target.dataset.face); } }), { rootMargin: "100% 0px" });
faces.forEach((_, el) => near.observe(el));

document.fonts.load("700 100px Newsreader").then(measure); // the wordmark and the places again, when the letters are there
{
  last = performance.now();
  if (still) ruler([1, 1, 1, 1, 1]); else story = steps();
  measure();
  let was = `${innerWidth}x${innerHeight}`;
  addEventListener("resize", () => { const now = `${innerWidth}x${innerHeight}`; if (now !== was) { was = now; measure(); } });
  addEventListener("scroll", wake, { passive: true });
  addEventListener("pointermove", (e) => { aim[0] = e.clientX / innerWidth; aim[1] = 1 - e.clientY / innerHeight; }, { passive: true });
  const tick = (ms) => { requestAnimationFrame(tick); if (ms - last >= 1000 / 31) frame(ms); };
  if (!still) requestAnimationFrame(tick);
}
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => location.reload());
