/* ═══ THE STUDIO ═══
   Theming → Studio. Every dial is one walnut token written on the stage, an
   element with its own data-finish, so the stage is a page of its own and
   what it shows is what any page gets from the same numbers. Choosing a
   finish clears the dials and reads the finish's values back into them, so
   the sliders always start where the finish stands.

   The checks are measured, not guessed: the smallest text is read from the
   stage's own computed --wal-text-xs, and contrast is walnut's own maths
   (sets.mjs) over the palette in effect on the page, plus the signals. */
import { measure, srgb } from "./sets.mjs";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const stage = $("#studio-stage");
const form = $("#studio-form");

if (stage && form) {
  const dials = $$("[data-dial]", form);
  const picks = $$("[data-pick]", form);
  const cssOut = $("#studio-css");
  const finishSeg = $("[data-studio-finish]");
  const modeSeg = $("[data-studio-mode]");
  const root = document.documentElement;
  // Dials that belong to the palette, not the finish: they go in a :root
  // block of their own in the export.
  const PALETTE = new Set(dials.filter((d) => d.hasAttribute("data-palette")).map((d) => d.dataset.dial));

  const fmt = (input) => {
    const step = Number(input.step);
    const places = step >= 1 ? 0 : String(step).split(".")[1].length;
    return `${Number(input.value).toFixed(places)}${input.dataset.unit || ""}`;
  };
  const show = (input) => { input.nextElementSibling.value = fmt(input); };

  /** Read the stage's computed values back into the controls. */
  function sync() {
    const cs = getComputedStyle(stage);
    for (const d of dials) {
      const v = parseFloat(cs.getPropertyValue(d.dataset.dial));
      if (Number.isFinite(v)) d.value = String(v);
      show(d);
    }
    const faces = Object.fromEntries(["serif", "mono", "body"].map((f) =>
      [`var(--wal-font-${f})`, cs.getPropertyValue(`--wal-font-${f}`).trim()]));
    for (const p of picks) {
      const v = cs.getPropertyValue(p.dataset.pick).trim();
      if (p.dataset.pick === "--wal-display-face") {
        p.value = Object.keys(faces).find((k) => faces[k] && faces[k] === v) ?? "";
      } else {
        p.value = [...p.options].some((o) => o.value === v) ? v : p.options[0].value;
      }
    }
  }

  /** The export: the finish's own selector, with every dial as it stands. */
  function css() {
    const finish = stage.dataset.finish;
    const lines = [], palette = [];
    for (const d of dials) (PALETTE.has(d.dataset.dial) ? palette : lines).push(`  ${d.dataset.dial}: ${fmt(d)};`);
    for (const p of picks) {
      const v = p.value || (p.dataset.pick === "--wal-corner-shape" ? "round" : "");
      if (v) lines.push(`  ${p.dataset.pick}: ${v};`);
    }
    return [
      "/* Made in the walnut.css studio. Load after walnut.css, with",
      `   <html data-finish="${finish}"> */`,
      `[data-finish="${finish}"] {`, ...lines, "}", "",
      ":root {", ...palette, "}", "",
    ].join("\n");
  }

  /* ── Checks ── */
  const say = (k, text, state) => {
    const el = $(`[data-check="${k}"]`);
    el.textContent = text;
    el.dataset.state = state;
  };
  const dec = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  const lum = (c) => { const [r, g, b] = c.map(dec); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (x, y) => { const a = lum(x), b = lum(y); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };

  // A probe on the stage resolves a size token to pixels, whatever it is written in.
  const probe = document.createElement("span");
  probe.hidden = true;
  stage.append(probe);
  const px = (name) => {
    probe.style.fontSize = `var(${name})`;
    return parseFloat(getComputedStyle(probe).fontSize);
  };

  function check() {
    const small = px("--wal-text-xs"), body = px("--wal-text-base"), head = px("--wal-text-3xl");
    say("small", `${small.toFixed(1)}px`, small < 11 ? "warn" : "good");
    say("span", `${(head / body).toFixed(1)}×`, "");

    // The palette in effect on the page, measured as the palette tab does,
    // and the signals on its ground and surface in both modes.
    const rcs = getComputedStyle(root);
    const n = (name) => parseFloat(rcs.getPropertyValue(name));
    const hues = { ground: n("--wal-hue"), accent: n("--wal-accent-hue"), gold: n("--wal-gold-hue"), olive: n("--wal-olive-hue") };
    let pass = 0, all = 0;
    if (Object.values(hues).every(Number.isFinite)) {
      const m = measure({ hues });
      pass += m.pass;
      all += m.all;
    }
    const gH = n("--wal-hue"), gC = n("--wal-chroma");
    const modes = [[n("--wal-l-signal-ink-light") / 100, [0.93, 0.97]], [n("--wal-l-signal-ink-dark") / 100, [0.16, 0.22]]];
    for (const [inkL, grounds] of modes) {
      for (const s of ["good", "bad", "warn", "info"]) {
        const ink = srgb(inkL, Math.min(n(`--wal-${s}-chroma`), n(`--wal-${s}-ink-chroma`)), n(`--wal-${s}-hue`));
        for (const L of grounds) {
          if (!Number.isFinite(ink[0]) || !Number.isFinite(gH)) continue;
          all++;
          if (ratio(ink, srgb(L, gC, gH)) >= 4.5) pass++;
        }
      }
    }
    if (!all) say("contrast", "Not measured", "");
    else if (pass === all) say("contrast", `AA, all ${all} pairs`, "good");
    else say("contrast", `${all - pass} of ${all} pairs under AA`, "warn");
  }

  const render = () => {
    cssOut.textContent = css();
    check();
  };

  /* ── Wiring ── */
  for (const d of dials) {
    d.addEventListener("input", () => {
      stage.style.setProperty(d.dataset.dial, fmt(d));
      show(d);
      render();
    });
  }
  for (const p of picks) {
    p.addEventListener("change", () => {
      if (p.value) stage.style.setProperty(p.dataset.pick, p.value);
      else stage.style.removeProperty(p.dataset.pick);
      render();
    });
  }
  const clear = () => {
    for (const d of dials) stage.style.removeProperty(d.dataset.dial);
    for (const p of picks) stage.style.removeProperty(p.dataset.pick);
  };
  const pressed = (group, value) => {
    for (const b of $$("button", group)) b.setAttribute("aria-pressed", String(b.value === value));
  };
  finishSeg.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    pressed(finishSeg, b.value);
    stage.dataset.finish = b.value;
    clear();
    sync();
    render();
  });
  modeSeg.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    pressed(modeSeg, b.value);
    if (b.value) stage.dataset.theme = b.value;
    else delete stage.dataset.theme;
    render();
  });
  $("#studio-reset").addEventListener("click", () => { clear(); sync(); render(); });
  $("#studio-copy").addEventListener("click", async (e) => {
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText(css()); b.textContent = "Copied"; }
    catch { b.textContent = "Select and copy"; }
    setTimeout(() => { b.textContent = "Copy"; }, 1600);
  });
  $("#studio-download").addEventListener("click", () => {
    const url = URL.createObjectURL(new Blob([css()], { type: "text/css" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: `walnut-${stage.dataset.finish}-studio.css` });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  // The page's palette can change under the studio (Edit palette, a palette
  // button, a vibe), so re-measure whenever <html> changes.
  new MutationObserver(check).observe(root, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });

  sync();
  render();
}
