import net from "node:net";
import tls from "node:tls";
import type { RedisEyeProfile } from "./contracts.mjs";

export type RedisError = Error & { code: string; status: number };
export type RedisValue =
  Buffer | string | number | null | RedisValue[] | RedisError;
type RedisArgument = string | number;

export interface RedisConnection {
  database: number;
  command(...args: RedisArgument[]): Promise<RedisValue>;
  pipeline(batch: readonly (readonly RedisArgument[])[]): Promise<RedisValue[]>;
}

export function failure(code: string, status = 400): RedisError {
  return Object.assign(new Error(code), { code, status });
}

function redisEndpoint(profile: RedisEyeProfile) {
  try {
    const url =
      profile.url && !profile.socketPath ? new URL(profile.url) : undefined;
    if (url && !["redis:", "rediss:"].includes(url.protocol)) {
      throw failure("config", 503);
    }
    const host = (url?.hostname ?? profile.host ?? "127.0.0.1").replace(
      /^\[|\]$/g,
      "",
    );
    const port = Number((url ? url.port : profile.port) || 6379);
    const database = profile.database ?? Number(url?.pathname.slice(1) || 0);
    if (
      !Number.isSafeInteger(database) ||
      database < 0 ||
      !Number.isSafeInteger(port) ||
      port < 1 ||
      port > 65535
    ) {
      throw failure("config", 503);
    }
    return {
      host,
      port,
      database,
      username:
        (url?.username && decodeURIComponent(url.username)) || profile.username,
      password:
        (url?.password && decodeURIComponent(url.password)) || profile.password,
      secure: url?.protocol === "rediss:" || profile.tls,
    };
  } catch {
    throw failure("config", 503);
  }
}

function encode(args: readonly RedisArgument[]): string {
  const parts = ["*" + args.length + "\r\n"];
  for (const arg of args) {
    const value = String(arg);
    parts.push("$" + Buffer.byteLength(value) + "\r\n", value, "\r\n");
  }
  return parts.join("");
}

const responseBudget = 4 * 1024 * 1024;
const redisErrorCodes = new Map([
  ["WRONGTYPE", "type"],
  ["NOAUTH", "credentials"],
  ["WRONGPASS", "credentials"],
  ["NOPERM", "acl"],
  ["READONLY", "readonly"],
  ["MOVED", "shard"],
  ["ASK", "shard"],
]);

// A socket belongs to one operation, including its WATCH/MULTI/EXEC sequence.
function reader(socket: net.Socket) {
  const chunks: AsyncIterator<Buffer> = socket[Symbol.asyncIterator]();
  let buffer: Buffer = Buffer.alloc(0);
  let offset = 0;
  let total = 0;

  async function more() {
    const { value, done } = await chunks.next();
    if (done) throw failure("offline", 503);
    total += value.length;
    if (total > responseBudget) throw failure("limit", 413);
    buffer = value;
    offset = 0;
  }

  async function readLine(): Promise<string> {
    const parts: Buffer[] = [];
    for (;;) {
      if (offset === buffer.length) await more();
      const end = buffer.indexOf(10, offset);
      if (end < 0) {
        parts.push(buffer.subarray(offset));
        offset = buffer.length;
        continue;
      }
      parts.push(buffer.subarray(offset, end));
      offset = end + 1;
      const line = parts.length === 1 ? parts[0] : Buffer.concat(parts);
      if (line.length < 2 || line[line.length - 1] !== 13) {
        throw failure("protocol", 502);
      }
      return line.toString("utf8", 0, line.length - 1);
    }
  }

  async function readBulk(length: number): Promise<Buffer> {
    if (length > responseBudget) throw failure("limit", 413);
    const size = length + 2;
    if (buffer.length - offset >= size) {
      const bytes = buffer.subarray(offset, offset + size);
      offset += size;
      return validateBulk(bytes, length);
    }
    const bytes = Buffer.allocUnsafe(size);
    let written = 0;
    while (written < size) {
      if (offset === buffer.length) await more();
      const count = Math.min(size - written, buffer.length - offset);
      buffer.copy(bytes, written, offset, offset + count);
      written += count;
      offset += count;
    }
    return validateBulk(bytes, length);
  }

  function validateBulk(bytes: Buffer, length: number): Buffer {
    if (bytes[length] !== 13 || bytes[length + 1] !== 10)
      throw failure("protocol", 502);
    return bytes.subarray(0, length);
  }

  async function read(depth = 0): Promise<RedisValue> {
    if (depth > 12) throw failure("limit", 413);
    const response = await readLine();
    const kind = response[0];
    const line = response.slice(1);
    if (kind === "+") return line;
    if (kind === "-") {
      const label = line.split(" ", 1)[0];
      return failure(redisErrorCodes.get(label) ?? "redis", 422);
    }
    if (kind !== ":" && kind !== "$" && kind !== "*")
      throw failure("protocol", 502);
    if (!/^-?\d+$/.test(line)) throw failure("protocol", 502);
    const length = Number(line);
    if (kind === ":") return Number.isSafeInteger(length) ? length : line;
    if (length === -1) return null;
    if (!Number.isSafeInteger(length) || length < 0)
      throw failure("protocol", 502);
    if (kind === "$") return readBulk(length);
    if (length > 16384) throw failure("limit", 413);
    const values: RedisValue[] = [];
    for (let index = 0; index < length; index++)
      values.push(await read(depth + 1));
    return values;
  }

  return read;
}

export async function withRedis<T>(
  profile: RedisEyeProfile,
  operation: (connection: RedisConnection) => T | Promise<T>,
): Promise<T> {
  const endpoint = redisEndpoint(profile);
  const { host, port, database, username, password } = endpoint;
  const address = profile.socketPath
    ? { path: profile.socketPath }
    : { host, port };
  let socket: net.Socket;
  try {
    socket = endpoint.secure
      ? tls.connect({
          ...address,
          servername: net.isIP(host) ? undefined : host,
          ca: profile.ca,
          cert: profile.cert,
          key: profile.key,
          rejectUnauthorized: true,
        })
      : net.createConnection(address);
  } catch {
    throw failure("offline", 503);
  }

  const timeout = setTimeout(
    () => socket.destroy(failure("timeout", 504)),
    6000,
  );
  const read = reader(socket);
  const connected = new Promise<void>((resolve, reject) => {
    socket.once(endpoint.secure ? "secureConnect" : "connect", resolve);
    socket.on("error", reject);
    socket.once("close", () => reject(failure("offline", 503)));
  });

  async function pipeline(
    batch: readonly (readonly RedisArgument[])[],
  ): Promise<RedisValue[]> {
    if (!batch.length) return [];
    socket.write(batch.map(encode).join(""));
    const replies: RedisValue[] = [];
    for (let index = 0; index < batch.length; index++)
      replies.push(await read());
    return replies;
  }

  async function command(...args: RedisArgument[]): Promise<RedisValue> {
    const [reply] = await pipeline([args]);
    if (reply instanceof Error) throw reply;
    return reply;
  }

  try {
    await connected;
    socket.setNoDelay();
    if (password)
      await command("AUTH", ...(username ? [username] : []), password);
    if (database) await command("SELECT", database);
    return await operation({ command, pipeline, database });
  } catch (error) {
    if (
      error instanceof Error &&
      "status" in error &&
      typeof error.status === "number"
    ) {
      throw error;
    }
    throw failure("offline", 503);
  } finally {
    clearTimeout(timeout);
    socket.destroy();
  }
}
