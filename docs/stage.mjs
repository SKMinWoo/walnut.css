/* ═══════════════════════════════════════════════════
   THE STAGE · the glass, the story and the six sites
   ───────────────────────────────────────────────────
   Three things on the first screens need a script to set them up. What
   moves after that is CSS: the glass opens with the scroll, and the
   shapes drift once when they come into view and then rest.

     The glass    One element per pane of reeded glass. Each pane holds the
                  same picture of five shapes, seven panes wide, shifted by
                  its own place in the row, which is what bends it.
     The story    One example page, three times: with no stylesheet, dressed,
                  and dark. The step beside it on screen says which is seen.
     Six sites    Six example pages, each in a palette and a finish.

   The examples live in shadow roots with walnut.css linked inside them, so
   this page's own rules never reach them and the bare one really is bare.
═══════════════════════════════════════════════════ */

const root = document.documentElement;
const $ = (id) => document.getElementById(id);
const walnut = window.walnut ?? {};
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const linkTo = (name) => [...document.querySelectorAll('link[rel="stylesheet"]')].find((l) => l.href.includes(name))?.href;
const WALNUT = linkTo("dist/walnut.min.css") ?? linkTo("dist/walnut.css");

/* ── The glass ── */
const glasses = [...document.querySelectorAll(".site-glass")];
const big = glasses.filter((g) => !g.dataset.n);
function cut() {
  // About 36px a pane, as reeded glass is at this size; fewer on a phone. A small piece says its own count.
  const wide = Math.max(13, Math.min(44, Math.round(innerWidth / 36)));
  for (const glass of glasses) {
    const n = Number(glass.dataset.n) || wide;
    if (glass.childElementCount === n) continue;
    seen?.unobserve(glass.firstElementChild ?? glass);
    glass.style.setProperty("--n", n);
    glass.replaceChildren(...Array.from({ length: n }, (_, i) => {
      const pane = document.createElement("i");
      pane.style.setProperty("--i", i);
      pane.append(document.createElement("b"));
      return pane;
    }));
    // The first pane, not the glass: once the glass has slid open, its panes are out of sight.
    if (!glass.dataset.n) seen?.observe(glass.firstElementChild);
  }
}
const seen = new IntersectionObserver((entries) => {
  for (const e of entries) e.target.parentElement?.classList.toggle("is-seen", e.isIntersecting);
});
cut();
let settle = 0;
addEventListener("resize", () => { clearTimeout(settle); settle = setTimeout(cut, 150); });

// The shapes lean away from the pointer, a little, and stop when nobody can see them.
if (!reduce.matches && matchMedia("(hover: hover)").matches) {
  for (const glass of big) {
    let to = 0, at = 0, frame = 0;
    const step = () => {
      at += (to - at) * 0.08;
      glass.style.setProperty("--lean", at.toFixed(4));
      frame = Math.abs(to - at) > 0.001 ? requestAnimationFrame(step) : 0;
    };
    // The first glass also answers over the headline above it.
    (glass.id === "glass" ? $("main") : glass.parentElement).addEventListener("pointermove", (e) => {
      if (!glass.classList.contains("is-seen")) return;
      to = e.clientX / innerWidth - 0.5;
      frame ||= requestAnimationFrame(step);
    }, { passive: true });
  }
}

/* The accent turns by itself, once, to say that the sliders are live. Only on a page nobody has
   touched, at the top, wearing its own colours; any press, key or scroll ends it at once. */
if (!reduce.matches && !scrollY && !/[?&](p|s|site|vibe|look)=/.test(location.search) && !location.hash) {
  const thumb = $("c-accent"), T = 1700, FAR = 62;
  let start = 0, over = false;
  const stop = () => { if (over) return; over = true; root.style.removeProperty("--wal-accent-hue"); thumb.dispatchEvent(new Event("site-paint", { bubbles: true })); };
  const turn = (now) => {
    if (over) return;
    start ||= now;
    const k = (now - start) / T;
    if (k >= 1) return stop();
    root.style.setProperty("--wal-accent-hue", (33 + FAR * Math.sin(Math.PI * k) ** 2).toFixed(1));
    thumb.dispatchEvent(new Event("site-paint", { bubbles: true }));
    requestAnimationFrame(turn);
  };
  for (const t of ["pointerdown", "keydown", "wheel", "touchstart", "scroll"]) addEventListener(t, stop, { once: true, passive: true, capture: true });
  setTimeout(() => { if (!over && document.visibilityState === "visible") requestAnimationFrame(turn); }, 1100);
}

/* ── An example site ──
   Every number a palette can set goes back to walnut's own first, so what
   this page wears never leaks into an example. */
const CUES = ["accent", "bloom", "gold", "olive", "cool"];
const STOPS = ["bg", "subtle", "surface", "surface-2", "line", "line-soft", "line-input", "text", "text-soft", "text-muted", ...CUES];
const STOCK = [
  // Not bloom's or cool's hue: walnut derives those from the accent.
  "--wal-hue", "--wal-chroma", "--wal-accent-hue", "--wal-gold-hue", "--wal-olive-hue", "--wal-restraint",
  ...CUES.map((c) => `--wal-${c}-chroma`),
  ...STOPS.flatMap((s) => [`--wal-l-${s}-light`, `--wal-l-${s}-dark`]),
  ...["hover-shift", "ink-shift", "cx-ground", "cx-surface", "cx-line", "cx-ink"].flatMap((s) => [`--wal-${s}-light`, `--wal-${s}-dark`]),
].map((p) => `${p}: initial;`).join(" ");
const SKIN = `
  :host { all: initial; display: block; overflow: hidden; }
  .skin { inline-size: calc(var(--w) * 1px); min-block-size: calc(100% / var(--k)); transform: scale(var(--k)); transform-origin: 0 0; }
  .bare { ${CUES.map((c) => `--wal-${c}: initial;`).join(" ")} --wal-accent-soft: initial; --wal-text: initial; --wal-bg: initial; padding: 1.5rem; box-sizing: border-box; background: #fff; color: #000; }
  .bare .poster { max-inline-size: 22rem; }
  :where(.worn) { ${STOCK} }
  .worn {
    --wal-font-display: "Archivo", system-ui, sans-serif; --wal-font-body: "Archivo", system-ui, sans-serif;
    background: var(--wal-bg); color: var(--wal-text); font: 400 var(--wal-text-base) / 1.55 var(--wal-font-body);
    -webkit-font-smoothing: antialiased;
  }`;

const sizes = new ResizeObserver((entries) => {
  for (const { target, contentRect: r } of entries) {
    const w = r.width < (Number(target.dataset.under) || 520) && target.dataset.narrow ? Number(target.dataset.narrow) : Number(target.dataset.w);
    target.style.setProperty("--w", w);
    target.style.setProperty("--k", (r.width / w).toFixed(4));
  }
});

function example(host, id, { bare = false, palette, finish, theme } = {}) {
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = SKIN;
  const skin = document.createElement("div");
  skin.className = bare ? "bare" : `worn wal-palette wal-retune ${palette ?? ""}`;
  skin.classList.add("skin");
  if (finish) skin.dataset.finish = finish;
  if (theme) skin.dataset.theme = theme;
  skin.append($(id).content.cloneNode(true));
  if (bare) skin.querySelector("style").remove();
  const sheets = bare ? [] : [WALNUT, palette && linkTo(`themes/${palette.slice(4)}.css`)].filter(Boolean).map((href) => {
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = href;
    return l;
  });
  shadow.append(...sheets, style, skin);
  sizes.observe(host);
  return skin;
}

/* ── The story ── */
const shot = $("shot");
const layer = (name) => {
  const el = document.createElement("div");
  el.className = `site-shot-${name}`;
  el.dataset.w = 1080;
  el.dataset.narrow = 560;
  shot.append(el);
  return el;
};
const NUMBERS = { "--wal-hue": 265, "--wal-chroma": 0.03, "--wal-accent-hue": 292, "--wal-accent-chroma": 0.17,
  "--wal-gold-hue": 78, "--wal-gold-chroma": 0.13, "--wal-olive-hue": 178, "--wal-olive-chroma": 0.08 };
const wear = (el, numbers) => { for (const p of Object.keys(NUMBERS)) numbers ? el.style.setProperty(p, numbers[p]) : el.style.removeProperty(p); };
example(layer("bare"), "t-cinema", { bare: true });
const dressed = example(layer("dressed"), "t-cinema", { theme: "light", finish: "soft" });
const dark = example(layer("dark"), "t-cinema", { theme: "dark", finish: "editorial" });

const steps = [...$("story").children];
const ORDER = steps.map((s) => s.dataset.step);
let finish = "editorial", numbers = NUMBERS;
function show(step = shot.dataset.step) {
  const at = ORDER.indexOf(step);
  shot.dataset.step = step;
  wear(dressed, at >= ORDER.indexOf("palette") ? numbers : null);
  wear(dark, numbers);
  dressed.dataset.finish = at >= ORDER.indexOf("finish") ? finish : "soft";
  dark.dataset.finish = finish;
  steps.forEach((s, i) => s.classList.toggle("is-now", i === at));
}
show("html");
// The step crossing the middle of the screen is the one shown.
const middle = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) show(e.target.dataset.step);
}, { rootMargin: "-55% 0px -45% 0px" });
steps.forEach((s) => middle.observe(s));

/* The example is built from the page's own eight numbers once they are the reader's: a slider
   moved, a palette rolled, a site or a palette worn. Until then it has a set of its own, so the
   step still shows a change. */
const css = $("numbers-css"), head = $("numbers-h");
const isOwn = () => !root.classList.contains("site-prairie") || Object.keys(NUMBERS).some((p) => root.style.getPropertyValue(p));
let reading = 0;
function read() {
  reading = 0;
  const mine = isOwn(), cs = getComputedStyle(root);
  numbers = mine ? Object.fromEntries(Object.keys(NUMBERS).map((p) => {
    const v = parseFloat(root.style.getPropertyValue(p) || cs.getPropertyValue(p));
    return [p, p.endsWith("chroma") ? +v.toFixed(3) : +(((v % 360) + 360) % 360).toFixed(1)];
  })) : NUMBERS;
  const text = `:root {\n${Object.entries(numbers).map(([p, v]) => `  ${p}: ${v};`).join("\n")}\n}`;
  if (css.textContent !== text) css.textContent = text;
  head.textContent = mine ? "Set eight numbers, like yours" : "Set eight numbers";
  show();
}
new MutationObserver(() => { reading ||= requestAnimationFrame(read); drawWorn(); }).observe(root, { attributes: true, attributeFilter: ["style", "class", "data-finish", "data-look", "data-rolled", "data-vibe", "data-texture"] });

$("story-finish").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  finish = b.value;
  for (const o of e.currentTarget.children) o.setAttribute("aria-pressed", String(o === b));
  for (const out of document.querySelectorAll("[data-story-finish]")) out.textContent = finish;
  show();
});

/* ── Behind the gatefold's glass ── */
{
  const view = $("gatefold-view");
  Object.assign(view.dataset, { w: 760, narrow: 560, under: 380 });
  let built = false;
  $("gatefold").addEventListener("beforetoggle", (e) => {
    if (built || e.newState !== "open") return;
    built = true;
    example(view, "t-game", { palette: "wal-forest", finish: "tactile", theme: "light" });
  });
}

/* ── Six sites ── */
const LOOKS = [
  { key: "radio", id: "t-radio", name: "Night Bus Radio", palette: "wal-dusk", finish: "tactile", theme: "dark" },
  { key: "hardware", id: "t-parts", name: "Ostrander Hardware", palette: "wal-press", finish: "catalogue", theme: "light" },
  { key: "harbor", id: "t-ops", name: "Harbor", palette: "wal-cafe", finish: "soft", theme: "dark" },
  { key: "cinema", id: "t-cinema", name: "Marlow Picture House", palette: "wal-bone", finish: "editorial", theme: "light" },
  { key: "pip", id: "t-game", name: "Pip", palette: "wal-forest", finish: "tactile", theme: "light" },
  { key: "grocer", id: "t-receipt", name: "Corner Grocer", palette: "wal-dusk", finish: "receipt", theme: "light" },
];
const title = (s) => s[0].toUpperCase() + s.slice(1);
const paletteName = (p) => (p === "wal-cafe" ? "Café" : title(p.slice(4)));
const looks = $("looks");
for (const look of LOOKS) {
  const li = document.createElement("li");
  const b = document.createElement("button");
  b.type = "button";
  b.className = "site-look";
  b.setAttribute("aria-pressed", "false");
  const view = document.createElement("span");
  view.className = "site-look-view";
  view.setAttribute("aria-hidden", "true");
  view.inert = true;
  Object.assign(view.dataset, { w: 1040, narrow: 520, under: 380 });
  const frame = document.createElement("span");
  frame.className = "site-look-frame";
  const does = document.createElement("span");
  does.className = "site-look-do";
  frame.append(view, does);
  const name = document.createElement("b");
  name.textContent = look.name;
  const parts = document.createElement("span");
  parts.className = "site-look-parts";
  parts.textContent = `${paletteName(look.palette)} palette, ${look.finish} finish`;
  b.append(frame, name, parts);
  li.append(b);
  looks.append(li);
  look.button = b;
  look.view = view;
  look.does = does;
}
// Built as the section comes near, each once: six pages is a lot of layout to do up front.
new IntersectionObserver((entries, io) => {
  if (!entries.some((e) => e.isIntersecting)) return;
  io.disconnect();
  for (const look of LOOKS) example(look.view, look.id, look);
}, { rootMargin: "1200px" }).observe(looks);

/* What the page has on is read from <html> itself, never kept here, so two quick presses or a
   change made elsewhere can't leave the cards saying one thing and the page another. */
const on = () => LOOKS.find((l) => l.key === root.dataset.look);
const change = (from, name, detail) => {
  const run = () => root.dispatchEvent(new CustomEvent(name, { detail }));
  if (walnut.recolour) walnut.recolour(root, run, { from });
  else { run(); root.dispatchEvent(new CustomEvent("wal-recolour", { bubbles: true })); }
};
const wearLook = (l, from) => change(from, "site-look", { id: l.key, name: l.name, palette: l.palette, finish: l.finish, theme: l.theme });

const worn = $("worn"), next = $("worn-next"), off = $("worn-off"), label = $("worn-name");
const FINISH_NAMES = { poster: "Poster", catalogue: "Catalogue", editorial: "Editorial", tactile: "Tactile", receipt: "Receipt", soft: "Soft" };
let drawn = "", last = null;
function drawWorn() {
  const look = on(), { vibe, texture, finish: worns, rolled } = root.dataset;
  for (const l of LOOKS) {
    l.button.setAttribute("aria-pressed", String(l === look));
    l.does.textContent = l === look ? "Take it off" : "Try it on";
  }
  const dressedUp = vibe !== undefined || texture !== undefined;
  const state = look ? `look ${look.key}` : dressedUp ? `vibe ${vibe}` : worns && worns !== "house" ? `finish ${worns}` : rolled !== undefined ? "roll" : "";
  if (state === drawn) return;
  drawn = state;
  const held = worn.contains(document.activeElement);
  worn.hidden = !state;
  worn.dataset.kind = state.split(" ")[0];
  if (!state) { if (held) (last ?? $("main").querySelector(".site-hero a")).focus({ preventScroll: true }); return; }
  last = look?.button ?? null;
  label.textContent = look ? look.name : dressedUp ? "Your vibe" : state === "roll" ? "New palette" : `${FINISH_NAMES[worns] ?? "Another"} finish`;
  next.hidden = !(look || state === "roll");
  next.textContent = look ? "Next site" : "Another";
  off.textContent = state === "roll" ? "Undo" : "Take it off";
  lift();
}
next.addEventListener("click", () => {
  const look = on();
  if (look) {
    const then = LOOKS[(LOOKS.indexOf(look) + 1) % LOOKS.length];
    // On a phone the cards are a row: it keeps up with the site that is on.
    if (looks.scrollWidth > looks.clientWidth) looks.scrollTo({ left: then.button.parentElement.offsetLeft - looks.offsetLeft - 16, behavior: "instant" });
    wearLook(then, next);
  }
  else document.querySelector("[data-roll]").click();
});
off.addEventListener("click", () => {
  const look = on(), { kind } = worn.dataset;
  if (look) change(off, "site-unlook");
  else if (kind === "vibe") $("vibe-off").click();
  else if (kind === "finish") root.dispatchEvent(new CustomEvent("site-unfinish"));
  else change(off, "site-unroll");
});
// It stands above the sliders while they are on screen.
const bench = $("console");
function lift() {
  if (worn.hidden) return;
  const r = bench.getBoundingClientRect(), shown = r.top < innerHeight && r.bottom > innerHeight - 90 && getComputedStyle(bench).visibility !== "hidden" && getComputedStyle(bench).opacity > 0.3;
  worn.style.setProperty("--lift", shown ? `${Math.round(innerHeight - r.top)}px` : "0px");
}
let lifting = 0;
for (const t of ["scroll", "resize"]) addEventListener(t, () => { if (!worn.hidden) lifting ||= requestAnimationFrame(() => { lifting = 0; lift(); }); }, { passive: true });

looks.addEventListener("click", (e) => {
  const look = LOOKS.find((l) => l.button === e.target.closest(".site-look"));
  if (!look) return;
  if (look === on()) change(look.button, "site-unlook");
  else wearLook(look, look.button);
});

// A site in the address goes straight on. Its colours come from ?p or ?s if the link carries them.
{
  const q = new URLSearchParams(location.search), look = LOOKS.find((l) => l.key === q.get("site"));
  if (look) {
    root.dispatchEvent(new CustomEvent("site-look", { detail: { id: look.key, name: look.name, palette: look.palette, finish: look.finish, theme: look.theme, keep: q.has("p") || q.has("s") } }));
    root.dispatchEvent(new CustomEvent("wal-recolour", { bubbles: true }));
  }
}
read();
drawWorn();
root.classList.add("site-staged");
root.classList.remove("site-unstaged");
