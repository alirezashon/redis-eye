import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

// A Git dependency needs compilation. Registry tarballs already contain dist.
const tsc = createRequire(import.meta.url).resolve("typescript/bin/tsc");
const build = spawnSync(process.execPath, [tsc], { stdio: "inherit" });
if (build.status !== 0) process.exit(build.status ?? 1);
