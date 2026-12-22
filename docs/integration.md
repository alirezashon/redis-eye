# Embed Redis Eye

Mount one Fetch handler in an existing Node.js application. Protect every request with your own session verifier. Give operators access only to profiles they are allowed to inspect.

## Create the handler

Save this as `server/redis-eye.ts`. Set `REDIS_URL` on the server. Replace the sample origin with your browser-facing origin including any nonstandard port, with no trailing slash or path.

```ts
import { createRedisEye } from "@alirezashon/redis-eye";

export function createPanel(
  verify: (req: Request) => Promise<string | null>
) {
  return createRedisEye({
    origin: "https://admin.example.org",
    basePath: "/redis",
    backPath: "/",
    language: "en",
    rtlFont: "tanha",
    profiles: [
      { id: "store", url: process.env.REDIS_URL, prefix: "store:" }
    ],
    async authorize(req) {
      const subject = await verify(req);
      return subject ? { subject, write: false } : null;
    }
  });
}
```

Return a verified operator ID or `null`. A custom `Response` can also challenge or deny a request. `backPath` is an optional local link. The prefix is automatic. Search for `cart:42` to inspect `store:cart:42`.

## Route the full subtree

Send GET and POST on `/redis` and every child to the handler, preserving the path, request body and headers. Register before body parsers or catch-all routes. In Next.js App Router, use an optional catch-all route with your own server-side session function.

```ts
// app/redis/[[...path]]/route.ts
import { createPanel } from "@/server/redis-eye";
import { verifyOperator } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const handle = createPanel(verifyOperator);
export { handle as GET, handle as POST };
```

Keep `@alirezashon/redis-eye` external to server bundles so Node can load files relative to the module. For Next.js, include the package in `serverExternalPackages`. In standalone deployments, copy the whole installed package, including `ui` and `dist`. A static host or Edge runtime cannot run the Redis connection.

## Multiple profiles

Pass the following array as `profiles` or save it outside the web root and point `REDIS_EYE_CONFIG` at it. In the CLI it replaces the single-profile URL, prefix and write settings. Restrict file access to its owner.

```json
[
  {
    "id": "store",
    "host": "127.0.0.1",
    "port": 6379,
    "database": 1,
    "prefix": "store:",
    "shortcuts": [
      {
        "label": { "en": "Carts", "fa": "سبدها", "ar": "السلال" },
        "pattern": "cart:*"
      }
    ]
  },
  { "id": "jobs", "socketPath": "/run/redis/redis.sock", "database": 2 }
]
```

A profile accepts `url`, `host` and `port`, or `socketPath`. An explicit `database` overrides the URL database. Use `rediss://` or `tls: true` for TLS. Supply `username`, `password` and optional PEM strings for `ca`, `cert` and `key` on the server. Connect directly to one Redis instance per profile. Cluster discovery and Sentinel failover are outside this release.
