// Browser-only fixtures. The public site has no Redis connection or RPC endpoint.
import { planCommand } from "./commands.mjs";

const entries = [
  ["cart:42", "string", '{"items":3,"total":84}', 1800000],
  ["cart:12", "string", '{"items":1,"total":28}', 7200000],
  ["cart:73", "string", '{"items":2,"total":56}', 900000],
  [
    "profile:42",
    "hash",
    [
      ["name", "Mina"],
      ["locale", "fa"],
      ["city", "Shiraz"],
    ],
  ],
  [
    "configuration",
    "string",
    '{"currency":"EUR","locales":["en","fa","ar"],"checkout":true}',
  ],
  [
    "jobs",
    "list",
    [
      ["0", "receipt:42"],
      ["1", "notify:12"],
      ["2", "receipt:73"],
    ],
  ],
  ["roles", "set", [["editor"], ["reader"], ["guest"]]],
  [
    "leaderboard",
    "zset",
    [
      ["player:42", "59"],
      ["player:73", "84"],
    ],
  ],
  [
    "events",
    "stream",
    [["1725536640211-0", ["action", "checkout", "cart", "42"]]],
  ],
];
const db = new Map(
  entries.map(([key, type, value, ttl = -1]) => [
    key,
    {
      key,
      type,
      ttl,
      size: value.length,
      bytes: JSON.stringify(value).length + 64,
      encoding: type === "string" ? "raw" : "listpack",
      idle: 46,
      next: "0",
      ...(type === "string" ? { value } : { rows: value }),
      ...(type === "stream" ? {} : { version: "demo" }),
    },
  ]),
);
const metrics = {
  database: 0,
  count: db.size,
  used_memory: 4028416,
  keyspace_hits: 954,
  keyspace_misses: 46,
  instantaneous_ops_per_sec: 142,
  latency: 0.8,
  redis_version: "7.2.4",
  connected_clients: 6,
};
function execute(command) {
  const {
    args: [op, key, ...rest],
  } = planCommand(command);
  const entry = db.get(key);
  if (op === "PING") return "PONG";
  if (op === "DBSIZE") return db.size;
  if (op === "INFO")
    return Object.entries(metrics)
      .filter(([k]) =>
        ({
          memory: ["used_memory"],
          server: ["redis_version"],
          stats: ["keyspace_hits", "keyspace_misses"],
        })[key.toLowerCase()]?.includes(k),
      )
      .map(([k, v]) => k + ":" + v)
      .join("\n");
  if (op === "EXISTS") return Number(!!entry);
  if (op === "TYPE") return entry?.type ?? "none";
  if (op === "MEMORY") return db.get(rest[0])?.bytes ?? null;
  if (op === "OBJECT") return db.get(rest[0])?.encoding ?? null;
  if (op === "TTL" || op === "PTTL")
    return !entry
      ? -2
      : entry.ttl < 0 || op === "PTTL"
        ? entry.ttl
        : entry.ttl / 1000;
  if (!entry) return null;
  const { type, rows, value, size } = entry;
  if (["STRLEN", "HLEN", "LLEN", "XLEN", "SCARD", "ZCARD"].includes(op)) {
    if (
      !(
        {
          STRLEN: "string",
          HLEN: "hash",
          LLEN: "list",
          XLEN: "stream",
          SCARD: "set",
          ZCARD: "zset",
        }[op] === type
      )
    )
      throw Error("type");
    return size;
  }
  if (op === "GET" || op === "GETRANGE") {
    if (type !== "string") throw Error("type");
    return op === "GET"
      ? value
      : value.slice(+rest[0], +rest[1] === -1 ? undefined : +rest[1] + 1);
  }
  if (["HGET", "HMGET", "HEXISTS", "ZSCORE", "SISMEMBER"].includes(op)) {
    if (type !== { H: "hash", Z: "zset", S: "set" }[op[0]]) throw Error("type");
    const found = rest.map((k) => rows.find(([field]) => field === k));
    if (op === "HMGET") return found.map((row) => row?.[1] ?? null);
    if (op === "HEXISTS" || op === "SISMEMBER") return Number(!!found[0]);
    return found[0]?.[1] ?? null;
  }
  if (op === "LRANGE" || op === "LINDEX") {
    if (type !== "list") throw Error("type");
    const list = rows.map((row) => row[1]);
    return op === "LINDEX"
      ? (list.at(+rest[0]) ?? null)
      : list.slice(+rest[0], +rest[1] === -1 ? undefined : +rest[1] + 1);
  }
  return {
    en: "This demo supports a subset of commands. Try TTL cart:42.",
    fa: "این دستور در دمو فعال نیست. TTL cart:42 را امتحان کنید.",
    ar: "هذا الأمر غير متاح في التجربة. جرّب TTL cart:42.",
  }[document.documentElement.lang];
}
function matches(entry, { type, mode, text, ttl }) {
  if (type && type !== entry.type) return false;
  if (
    (ttl === "persistent" && entry.ttl >= 0) ||
    ((ttl === "expiring" || ttl === "soon") && entry.ttl < 0) ||
    (ttl === "soon" && entry.ttl > 3600000)
  )
    return false;
  if (!text) return true;
  if (mode === "exact") return entry.key === text;
  if (mode === "glob") {
    // Match * and ? against the short sample key without compiling user regexes.
    let states = [true, ...Array(entry.key.length).fill(false)];
    for (const ch of text) {
      const next = [ch === "*" && states[0]];
      for (const [i, v] of [...entry.key].entries())
        next.push(
          ch === "*"
            ? next[i] || states[i + 1]
            : states[i] && (ch === "?" || ch === v),
        );
      states = next;
    }
    return states.at(-1);
  }
  return (mode === "value" ? entry.value : entry.key)
    ?.toLowerCase()
    .includes(text.toLowerCase());
}
export async function rpc(request) {
  switch (request.action) {
    case "config":
      return {
        profiles: [
          {
            id: "sample",
            label: "Demo · Store",
            prefix: "store:",
            writable: false,
            shortcuts: [
              {
                pattern: "cart:*",
                label: { en: "Carts", fa: "سبدهای خرید", ar: "سلال التسوق" },
              },
            ],
          },
        ],
      };
    case "history":
      return { actions: [] };
    case "overview":
      return metrics;
    case "scan":
      return {
        elapsed: 1,
        cursor: "0",
        partial: 0,
        rows: [...db.values()].filter((e) => matches(e, request)),
      };
    case "inspect":
      return db.get(request.key);
    case "query":
      return { elapsed: 1, value: execute(request.command) };
    default:
      throw Error("readonly");
  }
}
