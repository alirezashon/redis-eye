import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { rpc } from "./out/demo/rpc.mjs";
const root = "website/out";
const read = (p) => readFileSync(join(root, p), "utf8");
const site = "https://alirezashon.github.io/redis-eye/";
const urls = [...read("sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)].map(
  (m) => m[1],
);
assert.equal(new Set(urls).size, 15);
const titles = new Set(),
  descriptions = new Set();
for (const url of [
  ...urls,
  ...["play/", "fa/play/", "ar/play/"].map((p) => site + p),
]) {
  assert.ok(url.startsWith(site));
  const html = read(url.slice(site.length) + "index.html");
  assert.doesNotMatch(
    html,
    /__(?:ROOT|LOCALE|RTL_FONT)__|\bundefined\b.*<\/title>/,
  );
  for (const [, ref] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const target = new URL(ref, url);
    if (!target.href.startsWith(site)) continue;
    const path = target.pathname.slice(new URL(site).pathname.length);
    assert.ok(
      existsSync(
        join(root, path, path.endsWith("/") || !path ? "index.html" : ""),
      ),
      url + " -> " + ref,
    );
  }
  if (url.endsWith("/play/")) {
    assert.match(html, /connect-src 'none'/);
    assert.match(html, /noindex/);
    continue;
  }
  assert.ok(html.includes('<link rel="canonical" href="' + url + '">'));
  assert.equal((html.match(/hreflang=/g) || []).length, 4);
  titles.add(html.match(/<title>(.*?)<\/title>/)[1]);
  descriptions.add(html.match(/name="description" content="([^"]+)"/)[1]);
  const schema = JSON.parse(
    html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1],
  );
  assert.equal(schema["@graph"][0].url, url);
  if (url.includes("/docs/")) assert.match(html, /<figure>/);
}
assert.equal(titles.size, urls.length);
assert.equal(descriptions.size, urls.length);
assert.equal(
  (await rpc({ action: "scan", text: "cart:*", mode: "glob" })).rows.length,
  3,
);
assert.equal(
  (await rpc({ action: "query", command: "TTL cart:42" })).value,
  1800,
);
assert.equal((await rpc({ action: "query", command: "PING" })).value, "PONG");
await assert.rejects(rpc({ action: "write" }), /readonly/);
console.log(
  "Checked local links, metadata and structured data for 15 sitemap URLs, plus all three demo pages.",
);
