# Redis Eye

[Website](https://alirezashon.github.io/redis-eye/) · [Try the dashboard](https://alirezashon.github.io/redis-eye/play/) · [Documentation](https://alirezashon.github.io/redis-eye/docs/) · [فارسی](https://alirezashon.github.io/redis-eye/fa/docs/) · [العربية](https://alirezashon.github.io/redis-eye/ar/docs/)

Explore Redis from your Node.js admin panel or a local browser. Find a key, check its expiry and memory usage, inspect JSON or collections, and run a read-only command without leaving your application.

**Node.js 22.17+** · ESM and TypeScript declarations · Zero runtime dependencies · English, Persian and Arabic · Offline dashboard assets

## Inside the dashboard

These screenshots show the English dashboard with sample store data. Open any image to view it at full size.

[![Inspect the JSON value, memory and expiry of cart:42](https://alirezashon.github.io/redis-eye/screens/inspect.png)](https://alirezashon.github.io/redis-eye/screens/inspect.png)

| Key explorer | Server overview | Command console |
| --- | --- | --- |
| [![Browse Redis key types](https://alirezashon.github.io/redis-eye/screens/explorer.png)](https://alirezashon.github.io/redis-eye/screens/explorer.png) | [![Check memory and hit rate](https://alirezashon.github.io/redis-eye/screens/overview.png)](https://alirezashon.github.io/redis-eye/screens/overview.png) | [![Read profile fields with HMGET](https://alirezashon.github.io/redis-eye/screens/console.png)](https://alirezashon.github.io/redis-eye/screens/console.png) |

## Install

```sh
npm i @alirezashon/redis-eye
```

Use the full package name. The unscoped package belongs to another project. To install from the source repository, use `npm i github:alirezashon/redis-eye`.

### Run on your workstation

Start a local Redis server or set `REDIS_URL` to a direct Redis endpoint. The CLI needs a separate dashboard password. Here is one way to generate a temporary one in PowerShell.

```powershell
$env:REDIS_EYE_PASSWORD = node -p "require('node:crypto').randomBytes(24).toString('base64url')"
$env:REDIS_EYE_PASSWORD
npx --no-install redis-eye
```

In Bash you can enter your own password of at least 12 characters without displaying it.

```bash
read -rs -p 'Dashboard password: ' REDIS_EYE_PASSWORD
export REDIS_EYE_PASSWORD
npx --no-install redis-eye
```

Open [the local dashboard](http://127.0.0.1:4312/redis) and sign in as **admin**. Use the dashboard password, separate from Redis credentials. Run `PING` in Console and expect `PONG`. The CLI listens on IPv4 loopback only. Stop it with Ctrl+C.

## Mount in an admin app

Create the handler **once per process**. Route GET and POST for `/redis` and its descendants to it, including assets and `/redis/rpc`. Supply a fixed public origin, server-only connection settings and your existing session check.

```ts
import { createRedisEye, type RedisEyeProfile } from "@alirezashon/redis-eye";

export function mount(
  profiles: RedisEyeProfile[],
  verifyOperator: (request: Request) => Promise<string | null>
) {
  return createRedisEye({
    profiles,
    origin: "https://admin.example.org",
    basePath: "/redis",
    backPath: "/",
    language: "fa",
    rtlFont: "tanha",
    async authorize(request) {
      const subject = await verifyOperator(request);
      return subject ? { subject, write: false } : null;
    }
  });
}
```

The returned function takes a Fetch `Request` and resolves to a `Response`. Your verifier should return an identifier only for operators allowed to see every supplied profile. [Integration examples](https://alirezashon.github.io/redis-eye/docs/integration/) include a Node.js route and multiple profiles.

## What you can inspect

- Find a key by name, glob, exact match, string content, data type or expiry. Exact match avoids scanning. SCAN results may change while paging.
- Inspect strings, hashes, lists, sets, sorted sets and streams. Switch between formatted JSON, its original text and an inferred structure. Inference runs in the browser.
- Compare used memory, cache hit rate, commands per second and latency. Server statistics and database size extend beyond key prefixes.
- Press Tab to complete a console example and Enter to run it. The [command reference](https://alirezashon.github.io/redis-eye/docs/commands/) lists the accepted syntax.

## Configuration

| Variable | CLI behavior |
| --- | --- |
| `REDIS_EYE_PASSWORD` | Required, at least 12 characters |
| `REDIS_URL` | Defaults to `redis://127.0.0.1:6379/0`. Use `rediss://` for TLS |
| `REDIS_EYE_PORT` | HTTP port, default `4312` |
| `REDIS_EYE_PREFIX` | Prefix added to each relative key |
| `REDIS_EYE_LANGUAGE` | `en` by default, `fa` or `ar`. A saved browser preference takes priority |
| `REDIS_EYE_RTL_FONT` | `system` by default. Set `tanha` for the bundled Persian and Arabic font |
| `REDIS_EYE_WRITE` | `1` enables dashboard edits on the single default profile |
| `REDIS_EYE_CONFIG` | Path to a private JSON array of profiles replacing URL, prefix and write settings |

The [Tanha font](https://github.com/rastikerdar/tanha-font) and its license notices ship in `ui/fonts`. Enable it with `rtlFont: "tanha"` or the CLI variable. No font install, build step, external CDN or telemetry is needed. The npm archive includes the CLI, Fetch handler, types, browser modules, styles and font. The marketing site, demo fixtures, tests and build tools stay in the repository.

## Operating limits

Use Redis ACLs and isolated databases. Filtering common credential and session key names is a heuristic. Treat all visible data as sensitive. Point to a direct Redis instance or Unix socket. There is no cluster discovery, redirect handling or Sentinel failover.

Writes are off by default. For embedded use, require both `profile.writable` and `identity.write`. Restrict relative keys with `writePrefixes`. An empty array denies every mutation. The console remains read-only. Existing records require a complete versioned snapshot and matching confirmation. Refresh after conflicts or interrupted writes. Deletion uses `UNLINK` and removes the key immediately.

String previews stop at 256 KiB. Value search checks the first 8 KiB of each candidate string. Partial data, binary values and streams remain read-only. See [operations and troubleshooting](https://alirezashon.github.io/redis-eye/docs/operations/) for audit events and request budgets.

## Develop

```sh
npm ci
npm test
npm run test:package
npm run site
```

The integration suite starts a disposable Unix socket when `redis-server` is available on Unix. The package test installs a fresh tarball offline. Serve `website/out` with a static HTTP server to preview the documentation.

[Source](https://github.com/alirezashon/redis-eye) · [Issues](https://github.com/alirezashon/redis-eye/issues) · [Money Tour](https://alirezashon.github.io/money-tour/)
