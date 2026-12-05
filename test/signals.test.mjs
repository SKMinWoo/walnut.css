import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { RAMP, srgb } from "../docs/sets.mjs";

/* Signals and dials, measured from the stylesheet itself rather than from a
   copy of its numbers, so a change to a stop is checked the moment it lands. */

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const tokens = strip(read("../src/layers/01-tokens.css"));
const finish = strip(read("../src/layers/07-finish.css"));
const themes = Object.fromEntries(readdirSync(new URL("../src/themes/", import.meta.url))
  .filter((f) => f.endsWith(".css")).map((f) => [f.slice(0, -4), strip(read(`../src/themes/${f}`))]));

/** A registered token's initial value, as a number (a percentage as a fraction). */
const registered = (name) => {
  const m = tokens.match(new RegExp(`@property ${name}\\s+\\{[^}]*initial-value:\\s*(-?[\\d.]+)(%|px)?`));
  assert.ok(m, `${name} is not registered in 01-tokens.css`);
  return m[2] === "%" ? Number(m[1]) / 100 : Number(m[1]);
};
const declared = (css, name) => {
  const m = css.match(new RegExp(`${name}:\\s*(-?[\\d.]+)(%?)`));
  return m ? (m[2] ? Number(m[1]) / 100 : Number(m[1])) : undefined;
};

const dec = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
const lum = (c) => { const [r, g, b] = c.map(dec); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (x, y) => { const a = lum(x), b = lum(y); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
const over = (fg, alpha, bg) => fg.map((v, i) => v * alpha + bg[i] * (1 - alpha));

const SIGNALS = ["good", "bad", "warn", "info"];
const MODES = ["light", "dark"];
const signal = (s, m) => ({
  hue: registered(`--wal-${s}-hue`),
  chroma: registered(`--wal-${s}-chroma`),
  fill: registered(`--wal-l-${s}-${m}`),
  ink: registered(`--wal-l-signal-ink-${m}`),
  inkChroma: Math.min(registered(`--wal-${s}-chroma`), registered(`--wal-${s}-ink-chroma`)),
});
/** The ground and the surface each shipped palette paints, in each mode. */
const grounds = (m) => Object.entries(themes).flatMap(([name, css]) => {
  const hue = declared(css, "--wal-hue"), chroma = declared(css, "--wal-chroma");
  assert.ok(hue !== undefined && chroma !== undefined, `themes/${name}.css sets no ground`);
  const k = RAMP[m];
  const bg = declared(css, `--wal-l-bg-${m}`) ?? k.bg, surface = declared(css, `--wal-l-surface-${m}`) ?? k.surface;
  return [{ name: `${name} ground`, rgb: srgb(bg, chroma * k["cx-ground"], hue) },
    { name: `${name} surface`, rgb: srgb(surface, chroma * k["cx-surface"], hue) }];
});
/** walnut's -fg rule: near-white on a fill darker than 57%, near-black otherwise. */
const fgOn = (L, C, h) => srgb(L < 0.57 ? 0.97 : 0.16, C * 0.08, h);

test("every signal's ink reads on every shipped ground and surface, and on its own wash", () => {
  for (const m of MODES) for (const s of SIGNALS) {
    const { hue, chroma, fill, ink, inkChroma } = signal(s, m);
    const inkC = srgb(ink, inkChroma, hue), fillC = srgb(fill, chroma, hue);
    for (const g of grounds(m)) {
      const onPage = ratio(inkC, g.rgb), onWash = ratio(inkC, over(fillC, 0.14, g.rgb));
      assert.ok(onPage >= 4.5, `${s}-ink on ${g.name} (${m}) is ${onPage.toFixed(2)}:1`);
      assert.ok(onWash >= 4.5, `${s}-ink on its wash over ${g.name} (${m}) is ${onWash.toFixed(2)}:1`);
    }
  }
});

test("every signal's -fg reads on its fill", () => {
  for (const m of MODES) for (const s of SIGNALS) {
    const { hue, chroma, fill } = signal(s, m);
    const r = ratio(fgOn(fill, chroma, hue), srgb(fill, chroma, hue));
    assert.ok(r >= 4.5, `${s}-fg on ${s} (${m}) is ${r.toFixed(2)}:1`);
  }
});

test("the fallback -fg picks the same side as the computed one", () => {
  // Browsers without relative colour syntax get a fixed -fg; it must pick
  // near-white or near-black exactly where the clamp would.
  for (const s of SIGNALS) {
    const m = tokens.match(new RegExp(`--wal-${s}-fg:\\s*([^;]+);`));
    assert.ok(m, `--wal-${s}-fg has no fallback`);
    const sides = m[1].startsWith("light-dark(")
      ? [...m[1].matchAll(/oklch\((\d+)%/g)].map((x) => Number(x[1]) / 100)
      : [Number(m[1].match(/oklch\((\d+)%/)[1]) / 100, Number(m[1].match(/oklch\((\d+)%/)[1]) / 100];
    MODES.forEach((mode, i) => {
      const want = signal(s, mode).fill < 0.57 ? 0.97 : 0.16;
      assert.equal(sides[i], want, `--wal-${s}-fg fallback in ${mode}`);
    });
  }
});

test("every signal fill and ink is inside sRGB", () => {
  // srgb() clamps, so the gamut is checked on the linear values before it.
  const linear = (L, C, h) => {
    const a = C * Math.cos((h * Math.PI) / 180), b = C * Math.sin((h * Math.PI) / 180);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const q = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * q,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * q,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * q];
  };
  const inside = (L, C, h) => linear(L, C, h).every((v) => v >= -1e-4 && v <= 1 + 1e-4);
  for (const m of MODES) for (const s of SIGNALS) {
    const { hue, chroma, fill, ink, inkChroma } = signal(s, m);
    assert.ok(inside(fill, chroma, hue), `${s} (${m}) leaves sRGB`);
    assert.ok(inside(ink, inkChroma, hue), `${s}-ink (${m}) leaves sRGB`);
  }
});

test("the dials default to walnut as it was: a minor third, stock room, no ledge", () => {
  assert.equal(registered("--wal-type-base"), 1);
  assert.equal(registered("--wal-type-ratio"), 1.2);
  assert.equal(registered("--wal-density"), 1);
  assert.equal(registered("--wal-restraint"), 0);
  assert.equal(registered("--wal-press"), 0);
});

test("every finish starts from stock: the reset names every token a finish sets", () => {
  const reset = finish.match(/\n\[data-finish\] \{([^}]*)\}/);
  assert.ok(reset, "07-finish.css has no [data-finish] reset");
  const resetTokens = new Set([...reset[1].matchAll(/(--wal-[\w-]+)\s*:/g)].map((m) => m[1]));
  const blocks = [...finish.matchAll(/\[data-finish="([\w-]+)"\] \{([^]*?)\n\}/g)];
  assert.ok(blocks.length >= 5, "expected catalogue, soft, editorial, tactile and receipt");
  for (const [, name, body] of blocks) {
    for (const [, t] of body.matchAll(/(--wal-[\w-]+)\s*:/g)) {
      assert.ok(resetTokens.has(t), `${name} sets ${t}, which the reset does not return to stock, so it would leak into a nested finish`);
    }
  }
});
