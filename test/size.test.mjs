import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

/* The docs say how small walnut is, in several places, and the number was once
   true and then quietly wasn't: the stylesheet grew past it. So the claim is
   read off the page and measured against the file the README installs. When
   this fails, either trim the CSS or raise the number on the page. */

const read = (p) => readFileSync(new URL(p, import.meta.url));

test("the size the docs claim is one walnut.min.css meets", () => {
  const page = read("../docs/index.html").toString("utf8");
  const claims = [...page.matchAll(/\bunder (\d+)(?: |&nbsp;)KB gzipped/gi)].map((m) => Number(m[1]));
  assert.ok(claims.length > 0, "docs/index.html no longer states a gzipped size, so this test checks nothing");

  // 1 KB = 1000 bytes, the stricter of the two readings.
  const bytes = gzipSync(read("../dist/walnut.min.css"), { level: 9 }).length;
  for (const kb of claims) {
    assert.ok(bytes < kb * 1000, `the docs say under ${kb} KB gzipped; walnut.min.css is ${(bytes / 1000).toFixed(1)} KB`);
  }
});
