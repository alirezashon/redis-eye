import type {
  RedisEyeOptions,
  AuditEvent,
  RedisEyeProfile,
} from "./contracts.mjs";
import { parseRequest } from "./validate.mjs";
export type * from "./contracts.mjs";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execute } from "./engine.mjs";
import { failure } from "./transport.mjs";

const assets = new Map<string, [string, string]>([
  ["", ["../ui/index.html", "text/html"]],
  ["app.mjs", ["app.mjs", "text/javascript"]],
  ["rpc.mjs", ["rpc.mjs", "text/javascript"]],
  ["i18n.mjs", ["i18n.mjs", "text/javascript"]],
  ["style.css", ["../ui/style.css", "text/css"]],
  ["commands.mjs", ["commands.mjs", "text/javascript"]],
  ["insights.mjs", ["insights.mjs", "text/javascript"]],
]);
const security = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy":
    "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; font-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
};
function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: security });
}

async function body(request: Request): Promise<unknown> {
  const chunks = [];
  let size = 0;
  if (!request.body) throw failure("syntax");
  for await (const chunk of request.body) {
    size += chunk.length;
    if (size > 1024 * 1024) throw failure("limit", 413);
    chunks.push(chunk);
  }
  try {
    const input = JSON.parse(Buffer.concat(chunks).toString());
    if (input && typeof input === "object" && !Array.isArray(input))
      return input;
  } catch {
    /* handled below */
  }
  throw failure("syntax");
}

export function createRedisEye({
  profiles,
  authorize,
  origin,
  basePath = "/redis",
  language = "en",
  rtlFont = "system",
  audit,
  backPath,
}: RedisEyeOptions) {
  if (
    typeof authorize !== "function" ||
    !Array.isArray(profiles) ||
    !/^\/(?!\/)[\w/-]*[\w-]$/.test(basePath) ||
    !["en", "ar", "fa"].includes(language) ||
    !["system", "tanha"].includes(rtlFont) ||
    new URL(origin).origin !== origin ||
    (backPath && !/^\/(?!\/)[\w/-]*$/.test(backPath))
  )
    throw failure("config");
  const connections = new Map<string, RedisEyeProfile>();
  for (const p of profiles) {
    if (
      typeof p?.id !== "string" ||
      (p.writePrefixes !== undefined &&
        (!Array.isArray(p.writePrefixes) ||
          p.writePrefixes.some(
            (s) => typeof s !== "string" || s.length === 0,
          ))) ||
      !/^[\w-]{1,64}$/.test(p.id) ||
      connections.has(p.id) ||
      (p.prefix !== undefined && typeof p.prefix !== "string")
    )
      throw failure("config");
    connections.set(p.id, p);
  }
  const loaded = new Map<string, string>();
  let tanha: Buffer<ArrayBuffer> | undefined;
  const actions: AuditEvent[] = [];
  let active = 0;
  // Per handler budget, shared across connections to limit load on the same server.
  let windowStart = performance.now(),
    reads = 0,
    writes = 0;
  return async function handle(request: Request) {
    const { pathname } = new URL(request.url);
    if (pathname !== basePath && !pathname.startsWith(basePath + "/"))
      return json({ error: "missing" }, 404);
    const route = pathname.slice(basePath.length + 1);
    const rpc = route === "rpc";
    const font = route === "fonts/Tanha.woff2" && rtlFont === "tanha";
    if (
      rpc
        ? request.method !== "POST"
        : request.method !== "GET" || (!assets.has(route) && !font)
    )
      return json({ error: "missing" }, 404);
    if (
      rpc &&
      (request.headers.get("origin") !== origin ||
        request.headers.get("x-redis-eye") !== "1" ||
        request.headers.get("content-type")?.split(";")[0] !==
          "application/json")
    )
      return json({ error: "forbidden" }, 403);
    let identity;
    try {
      identity = await authorize(request);
    } catch {
      return json({ error: "authUnavailable" }, 503);
    }
    if (identity instanceof Response) return identity;
    if (!identity?.subject) return json({ error: "unauthorized" }, 401);
    if (font) {
      tanha ??= await readFile(new URL("../ui/fonts/Tanha.woff2", import.meta.url));
      return new Response(tanha, {
        headers: { ...security, "Content-Type": "font/woff2" },
      });
    }
    if (!rpc) {
      const [file, mime] = assets.get(route)!;
      if (!loaded.has(file)) {
        const text = await readFile(new URL(file, import.meta.url), "utf8");
        loaded.set(
          file,
          route
            ? text
            : text
                .replaceAll("__ROOT__", basePath)
                .replaceAll("__RTL_FONT__", rtlFont)
                .replaceAll("__LOCALE__", language),
        );
      }
      return new Response(loaded.get(file), {
        headers: { ...security, "Content-Type": mime + "; charset=utf-8" },
      });
    }
    if (active >= 6) return json({ error: "busy" }, 429);
    active++;
    try {
      const raw = await body(request);
      if (
        raw &&
        typeof raw === "object" &&
        "action" in raw &&
        raw.action === "write" &&
        identity.write !== true
      )
        throw failure("readonly", 403);
      const input = parseRequest(raw);
      if (input.action === "config")
        return json({
          backPath,
          profiles: profiles.map((p) => ({
            id: p.id,
            label: p.label || p.id,
            prefix: p.prefix || "",
            shortcuts: p.shortcuts || [],
            writePrefixes: p.writePrefixes,
            writable: p.writable === true && identity.write === true,
          })),
        });
      const profile = connections.get(input.profile);
      if (!profile) throw failure("config", 422);
      if (input.action === "history")
        return json({
          actions: actions.filter((item) => item.profile === profile.id),
        });
      const start = performance.now();
      if (start - windowStart >= 10000) {
        windowStart = start;
        reads = 0;
        writes = 0;
      }
      if (input.action === "write" ? ++writes > 10 : ++reads > 80)
        throw failure("busy", 429);
      let outcome: AuditEvent["outcome"] = "failed";
      try {
        const response = await execute(profile, input, identity.write === true);
        outcome = "ok";
        return json({
          ...response,
          elapsed: Math.round(performance.now() - start),
        });
      } catch (error) {
        if (!(
          error instanceof Error &&
          "status" in error &&
          Number(error.status) < 500
        ))
          outcome = "unknownOutcome";
        throw error;
      } finally {
        if (input.action === "write") {
          const record: AuditEvent = {
            outcome,
            time: new Date().toISOString(),
            profile: profile.id,
            subject: identity.subject,
            operation: [
              "create",
              "delete",
              "expire",
              "persist",
              "update",
              "put",
              "remove",
            ].includes(input.op)
              ? input.op
              : "unknown",
            keyHash: createHash("sha256")
              .update(typeof input.key === "string" ? input.key : "")
              .digest("hex")
              .slice(0, 16),
          };
          actions.unshift(record);
          actions.length = Math.min(actions.length, 100);
          try {
            await audit?.(record);
          } catch {
            /* An audit sink failure must not replay a write. */
          }
        }
      }
    } catch (error) {
      return error instanceof Error && "status" in error && "code" in error
        ? json({ error: error.code }, Number(error.status))
        : json({ error: "offline" }, 503);
    } finally {
      active--;
    }
  };
}
