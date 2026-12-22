import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "redis-eye-pack-"));
const run = (cwd, file, ...args) =>
  execFileSync(process.execPath, [file, ...args], { cwd, encoding: "utf8" });
const npm = process.env.npm_execpath;
try {
  const [pkg] = JSON.parse(
    run(".", npm, "pack", "--json", "--silent", "--pack-destination", dir),
  );
  for (const f of pkg.files)
    assert.match(
      f.path,
      /^(?:package.json|README.md|LICENSE|ui\/(?:index.html|style.css|fonts\/[^/]+)|dist\/(?:[\w-]+\.mjs|(?:contracts|index)\.d\.mts))$/,
    );
  writeFileSync(join(dir, "package.json"), '{"private":true,"type":"module"}');
  run(
    dir,
    npm,
    "install",
    "--offline",
    "--no-audit",
    "--no-fund",
    "./" + pkg.filename,
  );
  const root = join(dir, "node_modules", pkg.name);
  for (const path of [
    "dist/index.d.mts",
    "dist/contracts.d.mts",
    "ui/fonts/LICENSE-Tanha.txt",
    "ui/fonts/Apache-2.0.txt",
  ])
    assert.ok(existsSync(join(root, path)), path);
  assert.match(
    run(dir, join(root, "dist/cli.mjs"), "--help"),
    /REDIS_EYE_PASSWORD/,
  );
  writeFileSync(
    join(dir, "check.mjs"),
    `
    import {createRedisEye} from "@alirezashon/redis-eye";
    import assert from "node:assert/strict";
    const origin="http://localhost:4312";
    const handle=createRedisEye({origin,profiles:[{id:"demo"}],rtlFont:"tanha",language:"fa",authorize:()=>({subject:"test"})});
    for (const path of ["","/app.mjs","/rpc.mjs","/style.css","/commands.mjs","/insights.mjs","/i18n.mjs","/fonts/Tanha.woff2"]) {
      const file=await handle(new Request(origin+"/redis"+path));
      assert.equal(file.status,200,path);
      assert.ok((await file.arrayBuffer()).byteLength > 512);
    }
  `,
  );
  run(dir, "check.mjs");
  console.log(
    pkg.name,
    pkg.version,
    pkg.size,
    "bytes. Clean offline install passed.",
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
