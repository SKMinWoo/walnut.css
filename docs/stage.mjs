/* ═══════════════════════════════════════════════════
   THE STAGE · the glass, the story and the six sites
   ───────────────────────────────────────────────────
   Three things on the first screens need a script to set them up. What
   moves after that is CSS: the shapes drift and the glass slides open on
   the compositor, so a busy page does not make either of them stutter.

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
function cut() {
  // About 36px a pane, as reeded glass is at this size; fewer on a phone.
  const n = Math.max(13, Math.min(44, Math.round(innerWidth / 36)));
  for (const glass of glasses) {
    if (glass.childElementCount === n) continue;
    glass.style.setProperty("--n", n);
    glass.replaceChildren(...Array.from({ length: n }, (_, i) => {
      const pane = document.createElement("i");
      pane.style.setProperty("--i", i);
      pane.append(document.createElement("b"));
      return pane;
    }));
  }
}
cut();
let settle = 0;
addEventListener("resize", () => { clearTimeout(settle); settle = setTimeout(cut, 150); });

// The shapes lean away from the pointer, a little, and stop when nobody can see them.
const leans = !reduce.matches && matchMedia("(hover: hover)").matches;
for (const glass of glasses) {
  new IntersectionObserver(([e]) => glass.classList.toggle("is-seen", e.isIntersecting)).observe(glass);
  if (!leans) continue;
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
    const w = r.width < 520 && target.dataset.narrow ? Number(target.dataset.narrow) : Number(target.dataset.w);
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
const wear = (el, on) => { for (const [p, v] of Object.entries(NUMBERS)) on ? el.style.setProperty(p, v) : el.style.removeProperty(p); };
example(layer("bare"), "t-cinema", { bare: true });
const dressed = example(layer("dressed"), "t-cinema", { theme: "light", finish: "soft" });
const dark = example(layer("dark"), "t-cinema", { theme: "dark", finish: "editorial" });
wear(dark, true);

const steps = [...$("story").children];
const ORDER = steps.map((s) => s.dataset.step);
function show(step) {
  const at = ORDER.indexOf(step);
  shot.dataset.step = step;
  wear(dressed, at >= ORDER.indexOf("palette"));
  dressed.dataset.finish = at >= ORDER.indexOf("finish") ? "editorial" : "soft";
  steps.forEach((s, i) => s.classList.toggle("is-now", i === at));
}
show("html");
// The step crossing the middle of the screen is the one shown.
const middle = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) show(e.target.dataset.step);
}, { rootMargin: "-55% 0px -45% 0px" });
steps.forEach((s) => middle.observe(s));

/* ── Six sites ── */
const LOOKS = [
  { id: "t-radio", name: "Night Bus Radio", palette: "wal-dusk", finish: "tactile", theme: "dark" },
  { id: "t-parts", name: "Ostrander Hardware", palette: "wal-press", finish: "catalogue", theme: "light" },
  { id: "t-ops", name: "Harbor", palette: "wal-cafe", finish: "soft", theme: "dark" },
  { id: "t-cinema", name: "Marlow Picture House", palette: "wal-bone", finish: "editorial", theme: "light" },
  { id: "t-game", name: "Pip", palette: "wal-forest", finish: "tactile", theme: "light" },
  { id: "t-receipt", name: "Corner Grocer", palette: "wal-press", finish: "receipt", theme: "light" },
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
  view.dataset.w = 1040;
  const name = document.createElement("b");
  name.textContent = look.name;
  const parts = document.createElement("span");
  parts.className = "site-look-parts";
  parts.textContent = `${paletteName(look.palette)} palette, ${look.finish} finish`;
  b.append(view, name, parts);
  li.append(b);
  looks.append(li);
  look.button = b;
  look.view = view;
}
// Built as the section comes near, each once: six pages is a lot of layout to do up front.
new IntersectionObserver((entries, io) => {
  if (!entries.some((e) => e.isIntersecting)) return;
  io.disconnect();
  for (const look of LOOKS) example(look.view, look.id, look);
}, { rootMargin: "1200px" }).observe(looks);

const HOUSE = { palette: "site-prairie", finish: "house", theme: null };
const off = $("look-off");
let worn = null;
function put(look, from) {
  worn = look.button ? look : null;
  const change = () => root.dispatchEvent(new CustomEvent("site-look", { detail: look }));
  if (walnut.recolour) walnut.recolour(root, change, { from });
  else { change(); root.dispatchEvent(new CustomEvent("wal-recolour", { bubbles: true })); }
  sync();
}
function sync() {
  for (const l of LOOKS) l.button.setAttribute("aria-pressed", String(l === worn));
  off.hidden = !worn;
}
looks.addEventListener("click", (e) => {
  const look = LOOKS.find((l) => l.button === e.target.closest(".site-look"));
  if (look) put(look === worn ? HOUSE : look, look.button);
});
off.addEventListener("click", () => { const back = worn?.button; put(HOUSE, off); back?.focus({ preventScroll: true }); });
// Any other change of palette or finish means the page no longer wears the look whole.
root.addEventListener("wal-recolour", (e) => {
  if (e.target !== root || !worn) return;
  if (!root.classList.contains(worn.palette) || root.dataset.finish !== worn.finish) { worn = null; sync(); }
});
