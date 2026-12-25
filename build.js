/**
 * walnut.css build script
 * Concatenates all CSS layers into a single dist file and minifies.
 * No dependencies — uses Node.js built-ins only.
 *
 * Everything is assembled in memory first and every guard runs before the
 * first byte is written, so a failing guard leaves dist/ and public/ exactly
 * as the last good build left them rather than half-rewritten.
 */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const SRC = path.join(__dirname, "src");
const DIST = path.join(__dirname, "dist");
const PUBLIC = path.join(__dirname, "public");
const DOCS = path.join(__dirname, "docs");

/* The one place the version is written down. The dist banner is built from
   it; the copies a reader sees without a build (src/walnut.css, the docs
   page) are checked against it by assertVersionStamped. */
const { version: VERSION } = JSON.parse(fs.readFileSync(path.join(__dirname, "package.json"), "utf8"));

/* Order here IS the cascade layer order in dist. `finish` sits between
   components and utilities: a finish must be able to restyle a component, and
   a utility must be able to beat a finish. The numeric filename prefixes are
   historical and no longer imply order — this array does. */
const LAYERS = [
  "layers/00-reset.css",
  "layers/01-tokens.css",
  "layers/02-base.css",
  "layers/03-layout.css",
  "layers/04-components.css",
  "layers/07-finish.css",
  "layers/05-utilities.css",
  "layers/06-cinema.css",
];

const THEMES = ["cafe", "press", "forest", "dusk", "bone"];

// ─── Build main bundle ───
const banner = `/*! walnut.css v${VERSION} | MIT License | github.com/SKMinWoo/walnut.css */\n`;

let bundle = banner;
bundle += `@layer reset, tokens, base, layout, components, finish, utilities, cinema;\n\n`;

for (const layer of LAYERS) {
  const layerName = path.basename(layer, ".css").replace(/^\d+-/, "");
  const content = fs.readFileSync(path.join(SRC, layer), "utf8");
  bundle += `/* ── ${layerName} ── */\n`;
  bundle += `@layer ${layerName} {\n${content}\n}\n\n`;
}

// ─── Minify (basic: strip comments, collapse whitespace) ───
const minified = bundle
  // Remove block comments (but keep the banner)
  .replace(/\/\*(?!\!)[^]*?\*\//g, "")
  // NO single-line comment stripping. CSS has no `//` comments, so this step
  // could only ever destroy real content — and it did: the `//` in the
  // `xmlns="http://www.w3.org/2000/svg"` of the inline SVG data URIs matched,
  // deleting the rest of the line and leaving `url('data:…<svg xmlns="http:`
  // unterminated. An unterminated string swallows the CSS that follows it, so
  // in walnut.min.css every rule after .wal-card-flora — the back half of the
  // components layer and the whole finish layer — silently stopped applying.
  // Nothing about the minified build looked broken; it just quietly wasn't the
  // same stylesheet as walnut.css.
  // Collapse whitespace
  .replace(/\s+/g, " ")
  // Remove space around punctuation.
  //
  // `+` and `~` are deliberately NOT in this class even though they are
  // combinators. CSS *requires* whitespace on both sides of `+` and `-` inside
  // calc(), so stripping it turned `calc(var(--a) + 27)` into `calc(var(--a)+27)`
  // — invalid, and therefore a colour that silently computed to black. Every
  // derived hue and lightness in the tokens layer went through that path, so
  // walnut.min.css (the file the README tells you to install) was shipping a
  // broken palette while walnut.css was fine. The two bytes are not worth it.
  //
  // `:` IS in the class, and that is a live hazard of the same kind: the space
  // before a pseudo-class is a descendant combinator, so `.a :hover` (any
  // hovered descendant of .a) would minify to `.a:hover` (.a itself, hovered)
  // with no error anywhere. Nothing in src/ is written that way. If a selector
  // ever needs it, spell it `.a *:hover`, which survives.
  .replace(/\s*([{}:;,>])\s*/g, "$1")
  // ...except after a property whose value is a dashed ident. A browser that
  // doesn't know the property (anchor-scope before Chrome 131) re-reads the
  // failed declaration as a nested rule, and `anchor-scope:--wal-carousel`
  // reads as a selector with the old `:--state` syntax, which Chrome 125-130
  // reports as a console error on every page. With the space it's no selector
  // at all. The rule after it was never lost either way; only the error was.
  .replace(/([;{][a-z][a-z-]*):--/g, "$1: --")
  // Remove trailing semicolons before closing braces
  .replace(/;}/g, "}")
  // Remove empty rules
  .replace(/[^{}]+\{\s*\}/g, "")
  .trim();

// ─── Companion scripts ───
// Optional, each one doing a single thing CSS cannot (see the header of each
// file). Copied with a banner rather than minified: each is a few hundred
// bytes of code under its own explanation, and a minifier is one more thing
// that can quietly ship different code.
const SCRIPTS = ["walnut-acts.js", "walnut-recolour.js", "walnut-motion.js", "walnut-tabs.js"];
const scripts = Object.fromEntries(SCRIPTS.map((file) => [file,
  `/*! walnut.css v${VERSION} · ${file.replace(/^walnut-|\.js$/g, "")} | MIT License | github.com/SKMinWoo/walnut.css */\n` +
  fs.readFileSync(path.join(SRC, file), "utf8")]));

// Their types, for a TypeScript app. Copied as written: a declaration file
// carries no code to stamp.
const TYPINGS = ["walnut-motion.d.ts", "walnut-tabs.d.ts"];
const typings = Object.fromEntries(TYPINGS.map((file) => [file, fs.readFileSync(path.join(SRC, file), "utf8")]));

// ─── Companion stylesheets ───
// Optional too: walnut-scroll.css holds the selectors CSS bundlers cannot
// parse yet (see its header, and assertBundlerSafe below), so walnut.css can
// be imported into a bundled app and this linked beside it.
const SHEETS = ["walnut-scroll.css"];
const sheets = Object.fromEntries(SHEETS.map((file) => [file,
  `/*! walnut.css v${VERSION} · ${file.replace(/^walnut-|\.css$/g, "")} | MIT License | github.com/SKMinWoo/walnut.css */\n` +
  fs.readFileSync(path.join(SRC, file), "utf8")]));

// ─── Read the palettes ───
// A theme listed in THEMES that is missing on disk is an error, not a skip:
// assertDocsRewritten expects a <link> for every one of them, and a skipped
// theme would otherwise ship as a 404 from a build that said it succeeded.
const themeCss = Object.fromEntries(
  THEMES.map((theme) => {
    const file = path.join(SRC, "themes", `${theme}.css`);
    if (!fs.existsSync(file)) {
      throw new Error(`src/themes/${theme}.css is listed in THEMES but does not exist.`);
    }
    return [theme, fs.readFileSync(file, "utf8")];
  })
);

/**
 * Guard the rule stated in the header of 07-finish.css: a palette never sets
 * a token that a finish sets.
 *
 * Nothing in CSS enforces it. A palette file that declares --wal-elevation
 * builds, loads and renders without complaint — it just silently overrides
 * every finish it is paired with, because dist/themes/ ship unlayered. That
 * is how Press and Bone shipped in 0.4.0. Like the docs rewrite below, it
 * fails open, so the build is the only place left to catch it.
 *
 * @param {string} finishCss  src/layers/07-finish.css exactly as read from disk
 * @param {Record<string, string>} palettes  theme name → that palette file's CSS
 * @throws naming each palette and the finish-owned token(s) it declares
 */
function assertPalettesLeaveFinishTokens(finishCss, palettes) {
  // What a finish owns is whatever 07-finish.css declares: the reset at its
  // top names every finish-owned token, so a token added there is guarded
  // without touching this list. Comments are stripped first on both sides,
  // because the palettes explain in prose which tokens they leave alone.
  const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");
  const declared = (css) => new Set([...strip(css).matchAll(/(--wal-[\w-]+)\s*:/g)].map((m) => m[1]));
  const owned = declared(finishCss);
  if (owned.size === 0) throw new Error("src/layers/07-finish.css declares no tokens; the finish guard has nothing to check against.");
  const trespass = Object.entries(palettes)
    .map(([name, css]) => [name, [...declared(css)].filter((t) => owned.has(t))])
    .filter(([, tokens]) => tokens.length);
  if (trespass.length) {
    throw new Error(
      "A palette declares tokens the finish axis owns, so it would override every finish it is paired with:\n" +
      trespass.map(([name, tokens]) => `  themes/${name}.css: ${tokens.join(", ")}`).join("\n") +
      "\nMove the value into a finish in src/layers/07-finish.css, or drop it.");
  }
}

/**
 * Guard the ../dist/ → dist/ rewrite that assembles each page in public/.
 *
 * The rewrite is a regex over hand-written HTML, which means it fails open:
 * if someone edits a docs page and the paths stop matching the pattern,
 * `.replace()` returns the input unchanged, this build prints "built
 * successfully", and the deployed site quietly serves an unstyled page. That
 * is the same shape of failure as the two minifier bugs documented above — a
 * build that reported success while shipping a stylesheet that wasn't the one
 * anybody wrote. The build should refuse to produce a site it cannot vouch for.
 *
 * @param {string} page      the page's file name in docs/, for the message
 * @param {string} original  the page exactly as read from disk
 * @param {string} rewritten the same HTML after ../dist/ became dist/
 * @throws to fail the build when the deployed page would be missing styles
 */
function assertDocsRewritten(page, original, rewritten) {
  // One stylesheet <link> per theme, plus the bundle itself and each
  // companion sheet, since the docs show walnut whole. Derived from THEMES
  // and SHEETS rather than hardcoded so adding either cannot quietly lower
  // the bar. Scripts are not counted: a page may load any number of them,
  // and the "../" check below catches one the rewrite missed.
  const expected = THEMES.length + 1 + SHEETS.length;
  const found = (original.match(STYLESHEET_LINKS) || []).length;

  if (found !== expected) {
    throw new Error(
      `docs/${page}: expected ${expected} "../dist/" stylesheet links, found ${found}.\n` +
        `  The public/ rewrite is keyed to that exact pattern, so the deployed page\n` +
        `  would have shipped with ${expected - found} stylesheet(s) pointing above the\n` +
        `  site root. Update STYLESHEET_LINKS to match how the docs pages link their CSS.`
    );
  }

  // Catches the partial failure the count above cannot: a link that matched the
  // pattern but survived the replace, or a new one written in some other shape.
  if (rewritten.includes("../")) {
    throw new Error(
      `public/${page} still contains a "../" path after rewriting.\n` +
        `  Nothing above the site root exists once deployed — it would 404.`
    );
  }
}

/**
 * Guard the version a reader sees without running a build. src/walnut.css is
 * imported straight from the package, and the docs page is opened straight
 * off disk, so neither can be stamped at build time; they are checked against
 * package.json instead, so bumping the version there fails the build until
 * every copy agrees.
 *
 * @param {Record<string, string[]>} found  file → every version it states
 * @throws naming each file that states something other than VERSION
 */
function assertVersionStamped(found) {
  const wrong = Object.entries(found).filter(([, vs]) => vs.length === 0 || vs.some((v) => v !== VERSION));
  if (wrong.length) {
    throw new Error(
      `package.json says ${VERSION}, but:\n` +
        wrong.map(([file, vs]) => `  ${file} says ${vs.length ? vs.join(", ") : "nothing (marker not found)"}`).join("\n")
    );
  }
}

/**
 * Guard the stylesheet against the bundlers that will parse it. Next.js
 * (Turbopack), Vite's lightningcss mode, Parcel and Bun all read CSS with
 * Lightning CSS, which rejects a whole stylesheet over one rule it cannot
 * parse: the page 500s in development, before anyone sees a style. Three
 * spellings have done that to walnut, and each has a twin that parses:
 *
 *   @container scroll-state(…)       a scroll-driven animation (see .wal-nav)
 *   ::picker(select):popover-open    .wal-select:open::picker(select)
 *   @function --x(--c <color>)       --x(--c), untyped: it is reprinted as
 *                                    `--c< color>` and the browser drops it
 *
 * Some have no twin. A pseudo-class or pseudo-element Lightning CSS does not
 * know fails the stylesheet however it is wrapped (:where(), :is(), nesting),
 * so those live in walnut-scroll.css, which a bundled app links instead:
 *
 *   :target-current  ::scroll-marker  ::scroll-marker-group  ::scroll-button()
 *
 * One more spelling parses but is rewritten. A declaration followed by its
 * own prefixed twin is read as the twin overriding it, and only the twin is
 * printed: every blur walnut had (`backdrop-filter`, then
 * `-webkit-backdrop-filter`) reached Chrome as the prefix alone, and Chrome
 * drew none of them. Prefixed first, as the convention has it, prints both.
 *
 * A pattern check, not a parse, since walnut does not depend on Lightning
 * CSS: it stops these coming back, not the next one.
 *
 * @param {string} css  the assembled bundle
 * @throws naming each line that uses one of them
 */
function assertBundlerSafe(css) {
  const rules = [
    [/@container[^{]*scroll-state\(/, "a scroll-state container query"],
    [/::picker\([^)]*\):(?!hover|active|focus)/, "a state pseudo-class after ::picker()"],
    [/@function\s+--[\w-]+\([^)]*</, "a typed @function parameter"],
    [/:target-current|::scroll-marker|::scroll-button/, "a scroll selector, which belongs in walnut-scroll.css"],
  ];
  const lines = css.split("\n");
  const hits = lines.flatMap((line, i) =>
    rules.filter(([re]) => re.test(line)).map(([, what]) => `  line ${i + 1}: ${what}\n      ${line.trim()}`));
  // Across lines, since the twin is usually on the next one.
  for (const m of css.matchAll(/(?<![-\w])([a-z][a-z-]*)\s*:[^;{}]*;\s*-(?:webkit|moz)-\1\s*:/g)) {
    const at = css.slice(0, m.index).split("\n").length;
    hits.push(`  line ${at}: ${m[1]} before its prefixed twin, which is then printed alone\n      ${lines[at - 1].trim()}`);
  }
  if (hits.length) {
    throw new Error(`dist/walnut.css would be rejected or rewritten by Lightning CSS (Next.js, Vite, Parcel, Bun):\n${hits.join("\n")}`);
  }
}

/**
 * Guard the Content-Security-Policy in vercel.json against the pages it covers.
 *
 * The policy lets the page's inline scripts run by their hash, so any edit to
 * one changes what the policy must say. A stale hash fails closed in the
 * worst way: the deployed page loads with its script blocked, and nothing in
 * the build would have noticed. So on a local build the hashes are rewritten
 * into vercel.json (the change shows up in git, to be committed with the
 * page), and on Vercel or CI a mismatch fails the build, since what deploys
 * must be what was committed.
 *
 * The hash is of the script's text as the browser parses it, and the HTML
 * parser turns CRLF into LF first, so a Windows checkout hashes the same.
 *
 * @param {string} config  vercel.json exactly as read from disk
 * @param {string[]} pages  each deployed page's HTML
 * @returns {string | null}  vercel.json with the hashes corrected, or null if they were right
 * @throws on Vercel or CI when the hashes are stale, or when no policy is found
 */
function syncCspHashes(config, pages) {
  const want = [...new Set(pages.flatMap((html) =>
    [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([^]*?)<\/script>/g)].map((m) =>
      `'sha256-${crypto.createHash("sha256").update(m[1].replace(/\r\n?/g, "\n")).digest("base64")}'`)))];
  const header = JSON.parse(config).headers?.flatMap((h) => h.headers).find((h) => h.key === "Content-Security-Policy");
  const scriptSrc = header?.value.match(/(?:^|;\s*)script-src ([^;]*)/);
  if (!scriptSrc) throw new Error("vercel.json: no Content-Security-Policy with a script-src directive to check.");
  const have = scriptSrc[1].split(/\s+/).filter((t) => t.startsWith("'sha256-"));
  if (have.length === want.length && want.every((h) => have.includes(h))) return null;

  if (process.env.VERCEL || process.env.CI) {
    throw new Error(
      `vercel.json's script-src does not match the inline scripts in docs/.\n` +
        `  Deployed like this, the browser would refuse to run them. Run the build\n` +
        `  locally, which rewrites the hashes, and commit vercel.json.`
    );
  }
  const kept = scriptSrc[1].split(/\s+/).filter((t) => t && !t.startsWith("'sha256-"));
  const value = header.value.replace(scriptSrc[0], () => scriptSrc[0].replace(scriptSrc[1], () => [...kept, ...want].join(" ")));
  return config.replace(JSON.stringify(header.value), () => JSON.stringify(value));
}

// ─── Assemble the deployable site (in memory) ───
//
// A static host serves exactly one directory. The docs page and the
// stylesheets it loads live in two — docs/ and dist/ — so neither is
// deployable alone: point a host at dist/ and there is no index.html, point it
// at docs/ and every <link> tag 404s. The write step below flattens both
// into public/, which is the outputDirectory named in vercel.json.
//
// public/ is a build artifact, not source. It is gitignored and rebuilt from
// scratch on every run, so a file deleted from docs/ or dist/ cannot linger
// there and keep working in production after it stopped existing.

/* The docs pages link their stylesheets as `../dist/walnut.css` so that they
   render when opened straight off disk, with no server at all. In public/
   the pages sit at the root *beside* dist/, so that `../` has to go.

   Rewriting on copy — rather than changing the pages to `dist/` and nesting
   the deployed copies to match — keeps the one-file, no-build-step promise
   the docs make about themselves in the Install section. The cost is that the
   rewrite is a blind regex, which is what assertDocsRewritten guards.

   Listed rather than globbed, so a scratch page left in docs/ is never
   deployed by accident. The site is one page: the reference, the openings
   and plate 14 live in it now, and vercel.json redirects their old
   addresses to the anchors that replaced them. */
const DOCS_PAGES = ["index.html"];
/* Modules the page loads from beside itself, by a relative path that works
   off disk and in public/ alike, so they are copied as they are. sets.mjs is
   also imported by the vibe function (api/vibe.mjs), which Vercel bundles
   from the repo, not from public/. */
const DOCS_MODULES = ["sets.mjs", "stage.mjs", "vibes.mjs", "studio.mjs"];
const STYLESHEET_LINKS = /<link rel="stylesheet" href="\.\.\/dist\//g;

/* Two more changes on the way to public/.

   The page links walnut.min.css there, not walnut.css: it is the file the
   README says to install and the one the page's "under 20 KB" is measured
   on, so the site runs on what it ships, at a third of the bytes.

   Each dist/ URL also carries a hash of the file it names (?v=…). vercel.json
   lets dist/ be cached for ten minutes and served stale for a day, while the
   page itself is always fresh, so without it a returning reader could run a
   new page against the last deploy's scripts. */
const hashOf = (text) => crypto.createHash("sha256").update(text).digest("hex").slice(0, 10);
const PUBLISHED = {
  "walnut.css": ["walnut.min.css", minified],
  ...Object.fromEntries(Object.entries({ ...sheets, ...scripts }).map(([file, text]) => [file, [file, text]])),
  ...Object.fromEntries(Object.entries(themeCss).map(([theme, css]) => [`themes/${theme}.css`, [`themes/${theme}.css`, css]])),
};
function publish(page, html) {
  return html.replace(/\b(href|src)="\.\.\/dist\/([^"?#]+)"/g, (_, attr, file) => {
    if (!PUBLISHED[file]) throw new Error(`docs/${page} links ../dist/${file}, which this build does not make.`);
    const [name, text] = PUBLISHED[file];
    return `${attr}="dist/${name}?v=${hashOf(text)}"`;
  });
}
const docsPages = DOCS_PAGES.map((page) => {
  const html = fs.readFileSync(path.join(DOCS, page), "utf8");
  return { page, html, site: publish(page, html) };
});

// ─── Guards — all of them, before anything is written ───
assertPalettesLeaveFinishTokens(fs.readFileSync(path.join(SRC, "layers", "07-finish.css"), "utf8"), themeCss);
assertBundlerSafe(bundle);
for (const { page, html, site } of docsPages) assertDocsRewritten(page, html, site);
assertVersionStamped({
  "src/walnut.css": [...fs.readFileSync(path.join(SRC, "walnut.css"), "utf8").matchAll(/walnut\.css v(\d+\.\d+\.\d+\S*)/g)].map((m) => m[1]),
  ...Object.fromEntries(docsPages.map(({ page, html }) =>
    [`docs/${page}`, [...html.matchAll(/<span data-version>([^<]*)<\/span>/g)].map((m) => m[1])])),
});
const VERCEL_JSON = path.join(__dirname, "vercel.json");
const vercelFixed = syncCspHashes(fs.readFileSync(VERCEL_JSON, "utf8"), docsPages.map(({ site }) => site));

// ─── Write ───
fs.mkdirSync(path.join(DIST, "themes"), { recursive: true });
fs.writeFileSync(path.join(DIST, "walnut.css"), bundle);
fs.writeFileSync(path.join(DIST, "walnut.min.css"), minified);
for (const [file, js] of Object.entries(scripts)) fs.writeFileSync(path.join(DIST, file), js);
for (const [file, css] of Object.entries(sheets)) fs.writeFileSync(path.join(DIST, file), css);
for (const [file, dts] of Object.entries(typings)) fs.writeFileSync(path.join(DIST, file), dts);
for (const [theme, css] of Object.entries(themeCss)) {
  fs.writeFileSync(path.join(DIST, "themes", `${theme}.css`), css);
}

fs.rmSync(PUBLIC, { recursive: true, force: true });
fs.mkdirSync(path.join(PUBLIC, "dist", "themes"), { recursive: true });
fs.writeFileSync(path.join(PUBLIC, "dist", "walnut.css"), bundle);
fs.writeFileSync(path.join(PUBLIC, "dist", "walnut.min.css"), minified);
for (const [file, js] of Object.entries(scripts)) fs.writeFileSync(path.join(PUBLIC, "dist", file), js);
for (const [file, css] of Object.entries(sheets)) fs.writeFileSync(path.join(PUBLIC, "dist", file), css);
for (const [theme, css] of Object.entries(themeCss)) {
  fs.writeFileSync(path.join(PUBLIC, "dist", "themes", `${theme}.css`), css);
}
for (const { page, site } of docsPages) fs.writeFileSync(path.join(PUBLIC, page), site);
for (const file of DOCS_MODULES) fs.copyFileSync(path.join(DOCS, file), path.join(PUBLIC, file));
if (fs.existsSync(path.join(DOCS, "favicon.svg"))) {
  fs.copyFileSync(path.join(DOCS, "favicon.svg"), path.join(PUBLIC, "favicon.svg"));
}
if (fs.existsSync(path.join(DOCS, "favicon.ico"))) {
  fs.copyFileSync(path.join(DOCS, "favicon.ico"), path.join(PUBLIC, "favicon.ico"));
}
if (vercelFixed) fs.writeFileSync(VERCEL_JSON, vercelFixed);

// ─── Report sizes ───
const fullSize = Buffer.byteLength(bundle, "utf8");
const minSize = Buffer.byteLength(minified, "utf8");

console.log(`\n  walnut.css v${VERSION} built successfully\n`);
console.log(`  dist/walnut.css         ${(fullSize / 1024).toFixed(1)} KB`);
console.log(`  dist/walnut.min.css     ${(minSize / 1024).toFixed(1)} KB`);
for (const [file, txt] of Object.entries({ ...sheets, ...scripts })) console.log(`  dist/${file.padEnd(18)} ${(Buffer.byteLength(txt, "utf8") / 1024).toFixed(1)} KB`);
console.log(`  themes:                 ${THEMES.join(", ")}`);
if (vercelFixed) console.log(`\n  vercel.json: the CSP's script hashes were out of date and have been\n  rewritten to match docs/. Commit vercel.json with the page.`);
console.log();
