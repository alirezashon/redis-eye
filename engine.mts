import type {
  RedisEyeProfile as Profile,
  Mutation,
  Operation,
  Search,
  Overview,
  Cell,
  KeySummary,
  SearchResult,
  Inspection,
} from "./contracts.mjs";
import type { RedisConnection as Redis, RedisValue } from "./transport.mjs";
import { createHash } from "node:crypto";
import { isUtf8 } from "node:buffer";
import { failure, withRedis } from "./transport.mjs";
import { planCommand } from "./commands.mjs";

const maxString = 256 * 1024;
const pageSize = 30;
const sizes = new Map(
  Object.entries({
    string: "STRLEN",
    hash: "HLEN",
    list: "LLEN",
    set: "SCARD",
    zset: "ZCARD",
    stream: "XLEN",
  }),
);
const sensitive =
  /(?:^|[:./_-])(?:auth|tokens?|access[_-]?token|refresh[_-]?token|sessions?|otp|passwords?|passwd|secrets?|credentials?|api[_-]?key|private[_-]?key|jwt|bearer)(?:$|[:./_-])/i;
const encoded = (text: string) => text.replace(/[*?\\[\]]/g, "\\$&");

function assert(
  condition: unknown,
  code = "syntax",
  status = 400,
): asserts condition {
  if (!condition) throw failure(code, status);
}
function string(value: unknown, max = 1024): string {
  assert(
    typeof value === "string" &&
      value.isWellFormed() &&
      Buffer.byteLength(value) <= max,
  );
  return value;
}
function validKey(key: string) {
  return (
    key.length > 0 &&
    !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(key) &&
    !sensitive.test(key) &&
    Buffer.byteLength(key) <= 1024
  );
}
function scoped(profile: Profile, name: string) {
  assert(validKey(string(name)), "protected", 403);
  return (profile.prefix || "") + name;
}
function cursor(input = "0") {
  assert(typeof input === "string" && /^\d{1,20}$/.test(input));
  return input;
}
function decode(value: RedisValue): Cell {
  if (value instanceof Error) throw value;
  if (Array.isArray(value)) return value.map(decode);
  if (Buffer.isBuffer(value))
    return isUtf8(value)
      ? value.toString()
      : { base64: value.toString("base64") };
  return value;
}
function valueOrNull(value: RedisValue) {
  return typeof value === "number" ? value : null;
}
function list(value: RedisValue) {
  assert(Array.isArray(value), "protocol", 502);
  return value;
}
function bulk(value: RedisValue) {
  assert(Buffer.isBuffer(value), "protocol", 502);
  return value;
}
function cells(value: RedisValue) {
  return list(value).map(decode);
}

async function overview(redis: Redis): Promise<Overview> {
  const start = performance.now();
  await redis.command("PING");
  const latency = performance.now() - start;
  const [count, ...sections] = await redis.pipeline([
    ["DBSIZE"],
    ...[
      "server",
      "memory",
      "stats",
      "clients",
      "replication",
      "persistence",
      "cpu",
    ].map((section) => ["INFO", section]),
  ]);
  const metrics: Overview = {
    database: redis.database,
    count: valueOrNull(count),
    latency: Math.round(latency * 100) / 100,
  };
  const fields = new Set([
    "redis_version",
    "uptime_in_seconds",
    "used_memory",
    "used_memory_peak",
    "used_memory_rss",
    "mem_fragmentation_ratio",
    "maxmemory",
    "maxmemory_policy",
    "keyspace_hits",
    "keyspace_misses",
    "evicted_keys",
    "expired_keys",
    "instantaneous_ops_per_sec",
    "instantaneous_input_kbps",
    "instantaneous_output_kbps",
    "connected_clients",
    "blocked_clients",
    "rejected_connections",
    "role",
    "connected_slaves",
    "rdb_last_bgsave_status",
    "aof_enabled",
    "used_cpu_sys",
    "used_cpu_user",
  ]);
  for (const part of sections) {
    if (!Buffer.isBuffer(part)) continue;
    for (const line of part.toString().split("\r\n")) {
      const [name, value] = line.split(":");
      if (fields.has(name)) metrics[name] = value;
    }
  }
  return metrics;
}

async function scan(
  redis: Redis,
  profile: Profile,
  input: Search,
): Promise<SearchResult> {
  const { mode = "name", text = "", type = "", ttl = "" } = input;
  string(text, 512);
  assert(["name", "glob", "value", "exact"].includes(mode));
  assert(!type || sizes.has(type));
  assert(["", "expiring", "persistent", "soon"].includes(ttl));
  const prefix = profile.prefix || "";
  const term = text.toLowerCase();
  let next = "0",
    candidates: string[];
  if (mode === "exact") candidates = [scoped(profile, text)];
  else {
    const pattern = encoded(prefix) + (mode === "glob" && text ? text : "*");
    // One SCAN per client page. COUNT is a hint, so never drop a partial page.
    const [position, rawKeys] = list(
      await redis.command(
        "SCAN",
        cursor(input.cursor),
        "MATCH",
        pattern,
        "COUNT",
        mode === "value" ? 32 : 80,
      ),
    );
    const keys = list(rawKeys).map(bulk);
    next = String(position);
    assert(keys.length <= 512, "limit", 413);
    candidates = [
      ...new Set(
        keys.filter((key) => isUtf8(key)).map((key) => key.toString()),
      ),
    ].filter((key) => {
      if (!key.startsWith(prefix)) return false;
      const name = key.slice(prefix.length);
      return (
        validKey(name) && (mode !== "name" || name.toLowerCase().includes(term))
      );
    });
  }
  const metadata = await redis.pipeline(
    candidates.flatMap((key) => [
      ["TYPE", key],
      ["PTTL", key],
    ]),
  );
  const rows: KeySummary[] = [];
  for (const [index, key] of candidates.entries()) {
    const kind = metadata[index * 2],
      time = metadata[index * 2 + 1];
    if (kind instanceof Error) throw kind;
    if (time instanceof Error) throw time;
    assert(
      typeof kind === "string" && typeof time === "number",
      "protocol",
      502,
    );
    if (kind === "none" || time === -2 || (type && kind !== type)) continue;
    if (
      (ttl === "persistent" && time !== -1) ||
      (ttl === "expiring" && time < 0) ||
      (ttl === "soon" && (time < 0 || time > 3600000))
    )
      continue;
    if (mode === "value" && kind !== "string") continue;
    rows.push({
      key: key.slice(prefix.length),
      type: kind,
      ttl: time,
      bytes: null,
    });
  }
  let partial = 0;
  if (mode === "value" && term) {
    const slices = await redis.pipeline(
      rows.map((row) => ["GETRANGE", prefix + row.key, 0, 8192]),
    );
    for (let i = rows.length - 1; i >= 0; i--) {
      const bytes = slices[i];
      if (bytes instanceof Error && bytes.code !== "type") throw bytes;
      if (Buffer.isBuffer(bytes) && bytes.length > 8192) partial++;
      if (
        !Buffer.isBuffer(bytes) ||
        !bytes.subarray(0, 8192).toString().toLowerCase().includes(term)
      )
        rows.splice(i, 1);
    }
  }
  const usage = await redis.pipeline(
    rows.map((row) => ["MEMORY", "USAGE", prefix + row.key, "SAMPLES", 3]),
  );
  rows.forEach((row, i) => (row.bytes = valueOrNull(usage[i])));
  return { rows, cursor: next, partial };
}

function version(profile: Profile, name: string, type: string, content: Cell) {
  return createHash("sha256")
    .update(JSON.stringify([profile.id, name, type, content]))
    .digest("hex");
}

async function inspect(
  redis: Redis,
  profile: Profile,
  name: string,
  position = "0",
): Promise<Inspection> {
  const key = scoped(profile, name);
  const [type, ttl, bytes, encoding, idle, expireAt] = await redis.pipeline([
    ["TYPE", key],
    ["PTTL", key],
    ["MEMORY", "USAGE", key, "SAMPLES", 5],
    ["OBJECT", "ENCODING", key],
    ["OBJECT", "IDLETIME", key],
    ["PEXPIRETIME", key],
  ]);
  if (type instanceof Error) throw type;
  if (ttl instanceof Error) throw ttl;
  assert(type !== "none" && ttl !== -2, "missing", 404);
  assert(typeof type === "string" && typeof ttl === "number", "protocol", 502);
  // Older servers or restrictive ACLs may lack PEXPIRETIME.
  const expiry =
    typeof expireAt === "number"
      ? expireAt
      : ttl < 0
        ? "persistent"
        : "expiring";
  const result: Inspection = {
    key: name,
    type,
    ttl,
    bytes: valueOrNull(bytes),
    encoding: encoding instanceof Error ? null : decode(encoding),
    idle: valueOrNull(idle),
    next: "0",
  };
  if (!sizes.has(type)) return result;
  const size = await redis.command(sizes.get(type)!, key);
  assert(typeof size === "number", "protocol", 502);
  result.size = size;
  if (type === "string") {
    const raw = bulk(await redis.command("GETRANGE", key, 0, maxString));
    result.truncated = raw.length > maxString || result.size > maxString;
    result.value = decode(raw.subarray(0, maxString));
    if (
      !result.truncated &&
      typeof result.value === "string" &&
      result.size === raw.length
    ) {
      result.version = version(profile, name, type, [expiry, result.value]);
    }
    return result;
  }

  let rows: Cell[][] = [];
  if (type === "stream") {
    assert(/^(0|\d{1,20}-\d{1,20})$/.test(position));
    const entries = list(
      await redis.command(
        "XRANGE",
        key,
        position === "0" ? "-" : "(" + position,
        "+",
        "COUNT",
        pageSize + 1,
      ),
    ).map(cells);
    rows = entries.slice(0, pageSize);
    if (entries.length > pageSize) result.next = String(rows.at(-1)![0]);
  } else if (type === "set" || type === "hash") {
    const [next, rawValues] = list(
      await redis.command(
        type === "hash" ? "HSCAN" : "SSCAN",
        key,
        cursor(position),
        "COUNT",
        pageSize,
      ),
    );
    result.next = String(next);
    const values = cells(rawValues);
    if (type === "set") rows = values.map((member) => [member]);
    else
      for (let i = 0; i < values.length; i += 2)
        rows.push([values[i], values[i + 1]]);
  } else {
    const offset = Number(cursor(position));
    assert(Number.isSafeInteger(offset) && offset <= 100000, "limit");
    const values = cells(
      await redis.command(
        type === "list" ? "LRANGE" : "ZRANGE",
        key,
        offset,
        offset + pageSize - 1,
        ...(type === "zset" ? ["WITHSCORES"] : []),
      ),
    );
    if (type === "list")
      rows = values.map((value, index) => [String(offset + index), value]);
    else
      for (let i = 0; i < values.length; i += 2)
        rows.push([values[i], values[i + 1]]);
    if (offset + pageSize < result.size)
      result.next = String(offset + pageSize);
  }
  result.rows = rows;
  if (
    position === "0" &&
    result.next === "0" &&
    rows.length === result.size &&
    type !== "stream" &&
    rows.every((row) => row.every((cell) => typeof cell === "string"))
  ) {
    result.version = version(profile, name, type, [expiry, rows]);
  }
  return result;
}

function mutation(snapshot: Inspection, key: string, input: Mutation) {
  const { op } = input;
  if (op === "delete") return ["UNLINK", key];
  if (op === "expire") {
    assert(
      Number.isSafeInteger(input.seconds) &&
        input.seconds > 0 &&
        input.seconds <= 315360000,
      "limit",
    );
    return ["EXPIRE", key, input.seconds];
  }
  if (op === "persist") {
    assert(snapshot.ttl >= 0, "conflict", 409);
    return ["PERSIST", key];
  }
  if (op === "update" && snapshot.type === "string") {
    const value = string(input.value, maxString);
    if (/^\s*[\[{]/.test(String(snapshot.value))) {
      let wasJson = false;
      try {
        JSON.parse(String(snapshot.value));
        wasJson = true;
      } catch {
        /* Plain text */
      }
      if (wasJson) {
        try {
          JSON.parse(value);
        } catch {
          throw failure("json");
        }
      }
    }
    return ["SET", key, value, "XX", "KEEPTTL"];
  }
  if (op === "put" || op === "remove") {
    const field = string(input.field);
    const exists = snapshot.rows?.some((row) => row[0] === field);
    if (op === "remove") {
      assert(exists && snapshot.size && snapshot.size > 1, "last");
      const remove = new Map([
        ["hash", "HDEL"],
        ["set", "SREM"],
        ["zset", "ZREM"],
      ]).get(snapshot.type);
      assert(remove);
      return [remove, key, field];
    }
    if (snapshot.type === "set") return ["SADD", key, field];
    const value = string(input.value, maxString);
    if (snapshot.type === "hash") return ["HSET", key, field, value];
    if (snapshot.type === "zset") {
      assert(value.trim() && Number.isFinite(Number(value)));
      return ["ZADD", key, value, field];
    }
    if (snapshot.type === "list" && exists) return ["LSET", key, field, value];
  }
  throw failure("syntax");
}

async function write(redis: Redis, profile: Profile, input: Mutation) {
  if (profile.writePrefixes)
    assert(
      profile.writePrefixes.some((prefix) => input.key.startsWith(prefix)),
      "readonly",
      403,
    );
  const name = input.key;
  const key = scoped(profile, name);
  assert(input.confirm === name, "confirm");
  if (input.op === "create") {
    const value = string(input.value, maxString);
    const created = await redis.command("SET", key, value, "NX");
    assert(created === "OK", "conflict", 409);
    return { ok: true };
  }
  await redis.command("WATCH", key);
  const snapshot = await inspect(redis, profile, name);
  assert(
    snapshot.version && input.version === snapshot.version,
    "conflict",
    409,
  );
  const args = mutation(snapshot, key, input);
  await redis.command("MULTI");
  await redis.command(...args);
  const result = await redis.command("EXEC");
  assert(
    Array.isArray(result) && result.length === 1 && result[0] !== null,
    "conflict",
    409,
  );
  if (result[0] instanceof Error) throw result[0];
  return { ok: true };
}

export async function execute(
  profile: Profile,
  input: Operation,
  canWrite = false,
) {
  const { action } = input;
  if (action === "write")
    assert(canWrite && profile.writable === true, "readonly", 403);
  return withRedis(profile, async (redis) => {
    switch (action) {
      case "overview":
        return overview(redis);
      case "scan":
        return scan(redis, profile, input);
      case "inspect":
        return inspect(redis, profile, input.key, input.cursor);
      case "write":
        return write(redis, profile, input);
      case "query": {
        let plan;
        try {
          plan = planCommand(input.command);
        } catch (error) {
          throw failure(
            error instanceof Error && "code" in error
              ? String(error.code)
              : "syntax",
          );
        }
        const { args, keyIndex } = plan;
        if (keyIndex !== null) args[keyIndex] = scoped(profile, args[keyIndex]);
        if (args[0] === "INFO") {
          const info = await overview(redis);
          const raw = bulk(await redis.command(...args));
          const fields: Record<string, string> = Object.fromEntries(
            raw
              .toString()
              .split("\r\n")
              .map((row) => row.split(":"))
              .filter(([key]) => Object.hasOwn(info, key)),
          );
          return { value: fields };
        }
        if (args[0] === "GET") {
          const data = bulk(
            await redis.command("GETRANGE", args[1], 0, maxString),
          );
          assert(data.length <= maxString, "limit", 413);
          if (!data.length && !(await redis.command("EXISTS", args[1])))
            return { value: null };
          return { value: decode(data) };
        }
        return { value: decode(await redis.command(...args)) };
      }
      default:
        throw failure("syntax");
    }
  });
}
