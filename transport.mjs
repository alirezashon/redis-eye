import net from "node:net";
import tls from "node:tls";

export function failure(code, status = 400) {
  return Object.assign(new Error(code), { code, status });
}

function redisEndpoint(profile) {
  if (profile.socketPath) return { path: profile.socketPath };
  if (profile.url) {
    const url = new URL(profile.url);
    if (!["redis:", "rediss:"].includes(url.protocol)) throw failure("config", 503);
    return {
      host: url.hostname.replace(/^\[|\]$/g, ""),
      port: Number(url.port || 6379),
      username: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: Number(url.pathname.slice(1) || 0),
      tls: url.protocol === "rediss:",
    };
  }
  return { host: profile.host || "127.0.0.1", port: Number(profile.port || 6379) };
}

function encode(args) {
  const parts = ["*" + args.length + "\r\n"];
  for (const arg of args) {
    const value = String(arg);
    parts.push("$" + Buffer.byteLength(value) + "\r\n", value, "\r\n");
  }
  return parts.join("");
}

// RESP2 only. Keep bulk strings as bytes until the caller checks UTF-8.
// A socket belongs to one operation, including its WATCH/MULTI/EXEC sequence.
function reader(socket) {
  const chunks = socket[Symbol.asyncIterator]();
  let buffer = Buffer.alloc(0);
  let offset = 0;
  let total = 0;
  const budget = 4 * 1024 * 1024;

  async function more() {
    const { value, done } = await chunks.next();
    if (done) throw failure("offline", 503);
    total += value.length;
    if (total > budget) throw failure("limit", 413);
    buffer = offset === buffer.length ? value : Buffer.concat([buffer.subarray(offset), value]);
    offset = 0;
  }

  async function read(depth = 0) {
    if (depth > 12) throw failure("limit", 413);
    let end;
    while ((end = buffer.indexOf("\r\n", offset)) < 0) await more();
    const kind = String.fromCharCode(buffer[offset]);
    const line = buffer.toString("utf8", offset + 1, end);
    offset = end + 2;
    if (kind === "+") return line;
    if (kind === "-") {
      const label = line.split(" ", 1)[0];
      const code = { WRONGTYPE: "type", NOAUTH: "credentials", WRONGPASS: "credentials",
        NOPERM: "acl", READONLY: "readonly", MOVED: "shard", ASK: "shard" }[label] || "redis";
      return failure(code, 422);
    }
    if (kind === ":") return Number.isSafeInteger(Number(line)) ? Number(line) : line;
    const length = Number(line);
    if (length === -1) return null;
    if (!Number.isSafeInteger(length) || length < 0) throw failure("protocol", 502);
    if (kind === "$") {
      if (length > budget) throw failure("limit", 413);
      while (buffer.length - offset < length + 2) await more();
      const bytes = buffer.subarray(offset, offset + length);
      offset += length + 2;
      return bytes;
    }
    if (kind !== "*" || length > 16384) throw failure("limit", 413);
    const values = [];
    for (let index = 0; index < length; index++) values.push(await read(depth + 1));
    return values;
  }
  return read;
}

export async function withRedis(profile, operation) {
  const endpoint = redisEndpoint(profile);
  const database = endpoint.database ?? Number(profile.database || 0);
  if (!Number.isSafeInteger(database) || database < 0) throw failure("config", 503);
  const address = endpoint.path ? { path: endpoint.path } : { host: endpoint.host, port: endpoint.port };
  const secure = endpoint.tls || profile.tls;
  const socket = secure
    ? tls.connect({ ...address, servername: net.isIP(endpoint.host) ? undefined : endpoint.host,
        ca: profile.ca, cert: profile.cert, key: profile.key, rejectUnauthorized: true })
    : net.createConnection(address);
  const timeout = setTimeout(() => socket.destroy(failure("timeout", 504)), 6000);
  socket.setNoDelay();
  const read = reader(socket);
  async function pipeline(batch) {
    if (!batch.length) return [];
    socket.write(batch.map(encode).join(""));
    const replies = [];
    for (let i = 0; i < batch.length; i++) replies.push(await read());
    return replies;
  }
  async function command(...args) {
    const [reply] = await pipeline([args]);
    if (reply instanceof Error) throw reply;
    return reply;
  }
  try {
    const username = endpoint.username ?? profile.username;
    const password = endpoint.password ?? profile.password;
    if (password) await command("AUTH", ...(username ? [username] : []), password);
    if (database) await command("SELECT", database);
    return await operation({ command, pipeline, database });
  } catch (error) {
    if (error.status) throw error;
    throw failure("offline", 503);
  } finally {
    clearTimeout(timeout);
    socket.destroy();
  }
}
