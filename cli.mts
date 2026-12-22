#!/usr/bin/env node
import { createServer } from "node:http";
import { Readable } from "node:stream";
import { timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRedisEye } from "./index.mjs";

const env = process.env;
if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log(`Redis Eye · local Redis explorer

  npx @alirezashon/redis-eye
  http://127.0.0.1:4312/redis   user: admin

  REDIS_EYE_PASSWORD   Required dashboard password (12+ characters)
  REDIS_URL            Default redis://127.0.0.1:6379
  REDIS_EYE_PREFIX     Restrict keys to this prefix
  REDIS_EYE_CONFIG     JSON profiles file instead of URL, prefix and write settings
  REDIS_EYE_WRITE      Set 1 to enable edits on the default profile
  REDIS_EYE_PORT       Loopback HTTP port, default 4312
  REDIS_EYE_LANGUAGE   en, fa or ar
  REDIS_EYE_RTL_FONT   system (default) or tanha

  https://alirezashon.github.io/redis-eye/docs/`);
  process.exit(0);
}
const port = Number(env.REDIS_EYE_PORT || 4312);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error("REDIS_EYE_PORT must be an integer from 1 through 65535.");
  process.exit(1);
}
const origin = "http://127.0.0.1:" + port;
const password = env.REDIS_EYE_PASSWORD;
if (!password || password.length < 12) {
  console.error(
    "Set REDIS_EYE_PASSWORD to a private password of at least 12 characters.",
  );
  process.exit(1);
}
const expected = Buffer.from(
  "Basic " + Buffer.from("admin:" + password).toString("base64"),
);
const profiles = env.REDIS_EYE_CONFIG
  ? JSON.parse(readFileSync(env.REDIS_EYE_CONFIG, "utf8"))
  : [
      {
        id: "local",
        url: env.REDIS_URL || "redis://127.0.0.1:6379",
        prefix: env.REDIS_EYE_PREFIX || "",
        writable: env.REDIS_EYE_WRITE === "1",
      },
    ];
const handle = createRedisEye({
  profiles,
  origin,
  rtlFont: env.REDIS_EYE_RTL_FONT === "tanha" ? "tanha" : "system",
  language:
    env.REDIS_EYE_LANGUAGE === "fa"
      ? "fa"
      : env.REDIS_EYE_LANGUAGE === "ar"
        ? "ar"
        : "en",
  authorize(request) {
    const supplied = Buffer.from(request.headers.get("authorization") || "");
    if (
      expected.length === supplied.length &&
      timingSafeEqual(supplied, expected)
    )
      return { subject: "admin", write: true };
    return new Response("Authentication required", {
      status: 401,
      headers: {
        "WWW-Authenticate": 'Basic realm="Redis Eye"',
        "Cache-Control": "no-store",
      },
    });
  },
});
createServer(async (req, res) => {
  try {
    if (!req.url || req.headers.host !== "127.0.0.1:" + port) {
      res.writeHead(403).end();
      return;
    }
    if (req.url === "/") {
      res.writeHead(302, { location: "/redis" }).end();
      return;
    }
    const headers = new Headers();
    for (const k of ["authorization", "origin", "x-redis-eye", "content-type"])
      if (typeof req.headers[k] === "string") headers.set(k, req.headers[k]);
    const request = new Request(origin + req.url, {
      method: req.method,
      headers,
      ...(req.method === "POST"
        ? {
            body: Readable.toWeb(req) as ReadableStream<Uint8Array>,
            duplex: "half",
          }
        : {}),
    });
    const response = await handle(request);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(500).end();
  }
}).listen(port, "127.0.0.1", () =>
  console.log("Redis Eye · " + origin + "/redis"),
);
