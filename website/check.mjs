import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { reference, cliUrl } from "./reference.mjs";
import { commands, planCommand } from "../dist/commands.mjs";
import { rpc } from "./out/demo/rpc.mjs";
const root = "website/out";
const read = (p) => readFileSync(join(root, p), "utf8");
const site = "https://alirezashon.github.io/redis-eye/";
const urls = [...read("sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)].map(
  (m) => m[1],
);
assert.equal(urls.length, (5 + reference.length) * 3);
assert.equal(new Set(urls).size, urls.length);
assert.equal(new Set(reference.map((c) => c.slug)).size, reference.length);
assert.deepEqual(
  new Set(reference.map((c) => planCommand(c.example).args[0])),
  new Set(commands.map((c) => c.name)),
);
const langs = { en: "", fa: "fa/", ar: "ar/" };
const files = new Map(
  urls.map((url) => [url, read(url.slice(site.length) + "index.html")]),
);
const titles = new Set(),
  descriptions = new Set();
for (const url of [
  ...urls,
  ...["play/", "fa/play/", "ar/play/"].map((p) => site + p),
]) {
  assert.ok(url.startsWith(site));
  const html = files.get(url) ?? read(url.slice(site.length) + "index.html");
  assert.doesNotMatch(
    html,
    /__(?:ROOT|LOCALE|RTL_FONT)__|\bundefined\b.*<\/title>/,
  );
  for (const [, ref] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const target = new URL(ref, url);
    if (!target.href.startsWith(site)) continue;
    if (target.hash && target.pathname.endsWith("/")) {
      const doc = files.get(
        site + target.pathname.slice(new URL(site).pathname.length),
      );
      assert.ok(
        doc?.includes('id="' + target.hash.slice(1) + '"'),
        url + " -> " + ref,
      );
    }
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
  const lang = html.match(/<html lang="(.*?)"/)[1];
  const path = url.slice((site + langs[lang]).length);
  for (const [l, prefix] of Object.entries({ ...langs, "x-default": "" })) {
    assert.ok(html.includes(`hreflang="${l}" href="${site + prefix + path}"`));
    assert.ok(files.has(site + prefix + path));
  }
  assert.ok(
    html.includes(
      'href="https://www.npmjs.com/package/@alirezashon/redis-eye"',
    ),
  );
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1);
  if (path === "docs/commands/") {
    for (const entry of reference)
      assert.ok(html.includes('href="' + entry.slug + '/"'));
  }
  if (path.startsWith("docs/commands/") && path !== "docs/commands/") {
    const entry = reference.find(
      (c) => path === "docs/commands/" + c.slug + "/",
    );
    assert.ok(entry);
    assert.ok(html.includes(entry.source) && html.includes(cliUrl));
    const reply = html
      .match(/<section class="reply">([\s\S]*?)<\/section>/)[1]
      .replace(/<[^>]*>/g, "");
    assert.ok(reply.includes(entry.explanation[lang]), url);
    assert.ok(reply.includes(entry.result), url);
    assert.ok(html.includes("redis-cli <b>" + entry.name + "</b>"));
    assert.ok(
      html.includes(
        "<b>" +
          entry.name +
          "</b>" +
          entry.example.slice(entry.name.length) +
          "</code>",
      ),
    );
    assert.equal(schema["@graph"][0].citation, entry.source);
    assert.equal(schema["@graph"][2].itemListElement.at(-1).item, url);
  } else if (path.startsWith("docs/")) assert.match(html, /<figure>/);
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
  `Checked ${reference.length} commands, links, metadata, translations and structured data for ${urls.length} sitemap URLs, plus all three demo pages.`,
);
