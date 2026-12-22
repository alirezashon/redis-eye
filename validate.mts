import type { RedisEyeRequest } from "./contracts.mjs";
import { failure } from "./transport.mjs";

function invalid(): never {
  throw failure("syntax", 422);
}
function text(value: unknown, limit = 1024): string {
  if (
    typeof value !== "string" ||
    !value.isWellFormed() ||
    Buffer.byteLength(value) > limit
  )
    invalid();
  return value;
}
function oneOf<const T extends readonly string[]>(
  value: unknown,
  list: T,
): T[number] {
  const s = text(value);
  if (!list.includes(s)) invalid();
  return s;
}

// Construct a new discriminated union. Never merge an untrusted request into a profile.
export function parseRequest(raw: unknown): RedisEyeRequest {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) invalid();
  const r = raw as Record<string, unknown>;
  const fields = (...names: string[]) => {
    if (Object.keys(r).some((k) => k !== "action" && !names.includes(k)))
      invalid();
  };
  const action = r.action;
  if (action === "config") {
    fields();
    return { action };
  }
  const profile = text(r.profile, 64);
  if (action === "history" || action === "overview") {
    fields("profile");
    return { profile, action };
  }
  if (action === "scan") {
    fields("profile", "mode", "text", "ttl", "cursor", "type");
    return {
      profile,
      action,
      mode: oneOf(r.mode ?? "name", ["name", "glob", "value", "exact"]),
      ttl: oneOf(r.ttl ?? "", ["", "persistent", "expiring", "soon"]),
      type: oneOf(r.type ?? "", [
        "",
        "string",
        "hash",
        "set",
        "zset",
        "list",
        "stream",
      ]),
      cursor: text(r.cursor ?? "0", 20),
      text: text(r.text ?? "", 512),
    };
  }
  if (action === "query") {
    fields("profile", "command");
    return { profile, action, command: text(r.command, 8192) };
  }
  const key = text(r.key);
  if (action === "inspect") {
    fields("profile", "key", "cursor");
    return { profile, action, key, cursor: text(r.cursor ?? "0", 41) };
  }
  if (action !== "write") invalid();
  const base = {
    action: "write" as const,
    profile,
    key,
    confirm: text(r.confirm),
  };
  const op = r.op;
  const common = ["profile", "key", "confirm", "op"];
  if (op === "create") {
    fields(...common, "value");
    return { ...base, op, value: text(r.value, 262144) };
  }
  const version = text(r.version, 64);
  if (!/^[a-f0-9]{64}$/.test(version)) invalid();
  common.push("version");
  switch (op) {
    case "delete":
    case "persist":
      fields(...common);
      return { ...base, version, op };
    case "expire":
      fields(...common, "seconds");
      if (
        typeof r.seconds !== "number" ||
        !Number.isSafeInteger(r.seconds) ||
        r.seconds < 1 ||
        r.seconds > 315360000
      )
        invalid();
      return { ...base, version, op, seconds: r.seconds };
    case "update":
      fields(...common, "value");
      return { ...base, version, op, value: text(r.value, 262144) };
    case "put":
      fields(...common, "field", "value");
      return {
        ...base,
        version,
        op,
        field: text(r.field),
        value: r.value === undefined ? undefined : text(r.value, 262144),
      };
    case "remove":
      fields(...common, "field");
      return { ...base, version, op, field: text(r.field) };
    default:
      invalid();
  }
}
