import { test } from "node:test";
import assert from "node:assert/strict";
import { createRedisEye } from "../dist/index.mjs";

const origin = "https://admin.example.org";
const basePath = "/tools/cache";
const opts = {
  profiles: [{ id: "local" }],
  origin,
  basePath,
  authorize: () => ({ subject: "reader" }),
};
const get = (path) => new Request(origin + basePath + path);

test("system is the default and Tanha has no public asset route", async () => {
  const handle = createRedisEye(opts);
  assert.match(await (await handle(get(""))).text(), /data-rtl-font="system"/);
  assert.equal((await handle(get("/fonts/Tanha.woff2"))).status, 404);
  assert.throws(() => createRedisEye({ ...opts, rtlFont: "remote" }));
});

test("Tanha respects authorization, nested mounts, languages and binary content", async () => {
  const font = "/fonts/Tanha.woff2";
  const anonymous = createRedisEye({
    ...opts,
    rtlFont: "tanha",
    authorize: () => null,
  });
  assert.equal((await anonymous(get(font))).status, 401);
  for (const language of ["fa", "ar"]) {
    const handle = createRedisEye({ ...opts, rtlFont: "tanha", language });
    const html = await (await handle(get("/"))).text();
    assert.ok(html.includes('lang="' + language + '"'));
    assert.match(html, /data-rtl-font="tanha"/);
    assert.ok(html.includes(basePath + "/style.css"));
    assert.equal((await handle(get("/fonts/LICENSE-Tanha.txt"))).status, 404);
    for (let n = 0; n < 2; n++) {
      const file = await handle(get(font));
      assert.equal(file.headers.get("content-type"), "font/woff2");
      assert.equal(
        Buffer.from(await file.arrayBuffer()).toString("ascii", 0, 4),
        "wOF2",
      );
    }
  }
});
