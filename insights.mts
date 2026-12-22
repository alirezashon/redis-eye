const MAX_SAMPLE_KEYS = 2_000;
const MAX_KEY_LENGTH = 1_024;
const MAX_KEY_PARTS = 33;
const MAX_SIGNATURE_CHARACTERS = 2_097_152;
const MAX_PATTERNS = 24;
const MAX_PREVIEW_BYTES = 32_768;
const MAX_VALUE_BYTES = 262_144;
const encoder = new TextEncoder();

export interface RedisPattern {
  pattern: string;
  count: number;
  example: string;
}

export interface ValueDescription {
  format:
    "json" | "text" | "number" | "boolean" | "date" | "url" | "html" | "xml";
  shape?: string;
  pretty?: string;
}

interface SiblingGroup {
  index: number;
  values: Set<string>;
  parts: string[][];
}

const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const hash =
  /^(?:[\da-f]{32}|[\da-f]{40}|[\da-f]{64}|(?=[\da-f]*\d)[\da-f]{16,})$/i;
const numericId = /^\d+$/;
const slug = /^[\p{L}\p{N}][\p{L}\p{N}\p{M}_-]*$/u;
const collection =
  /^(?:accounts?|articles?|categories|customers?|items?|orders?|posts?|products?|sessions?|tenants?|users?)$/i;

function escapeGlob(segment: string): string {
  return segment.replace(/[\\*?\[\]]/g, "\\$&");
}

function variableSegment(segment: string): boolean {
  return numericId.test(segment) || uuid.test(segment) || hash.test(segment);
}

export function inferPatterns(keys: readonly string[]): RedisPattern[] {
  const sample = [...new Set(keys.slice(0, MAX_SAMPLE_KEYS))]
    .filter((key) => key.length > 0 && key.length <= MAX_KEY_LENGTH)
    .map((key) => {
      const parts = key.split(/([:/.]+)/, MAX_KEY_PARTS + 1);
      if (parts.length > MAX_KEY_PARTS)
        return { key, parts: [key], variable: [] };
      const variable = parts.map(
        (part, position) => position % 2 === 0 && variableSegment(part),
      );
      return { key, parts, variable };
    });

  // Infer a varying word only when sibling keys share the surrounding structure.
  const siblings = new Map<string, SiblingGroup>();
  let signatureCharacters = 0;
  // A JSON-escaped UTF-16 code unit takes at most six characters.
  // Charge for the whole key even when much of it becomes wildcard positions.
  slugInference: for (const { key, parts, variable } of sample) {
    for (let index = 2; index < parts.length; index += 2) {
      if (variable[index] || !slug.test(parts[index])) continue;
      signatureCharacters += key.length * 6 + parts.length * 5 + 5;
      if (signatureCharacters > MAX_SIGNATURE_CHARACTERS) break slugInference;
      const signature = JSON.stringify([
        index,
        ...parts.map((part, position) =>
          position === index || variable[position] ? null : part,
        ),
      ]);
      const group = siblings.get(signature) ?? {
        index,
        values: new Set(),
        parts: [],
      };
      group.values.add(parts[index]);
      group.parts.push(parts);
      siblings.set(signature, group);
    }
  }

  const inferred = new Map<string[], Set<number>>();
  for (const { index, values, parts: groupParts } of siblings.values()) {
    const namedCollection = collection.test(groupParts[0][index - 2]);
    const compoundSlugs = [...values].every((value) => /[-_]/.test(value));
    if (
      values.size < 2 ||
      (!namedCollection && (values.size < 3 || !compoundSlugs))
    )
      continue;
    for (const parts of groupParts) {
      const positions = inferred.get(parts) ?? new Set();
      positions.add(index);
      inferred.set(parts, positions);
    }
  }

  const patterns = new Map<string, RedisPattern>();
  for (const { key, parts, variable } of sample) {
    const pattern = parts
      .map((part, index) =>
        parts.length > 1 && (variable[index] || inferred.get(parts)?.has(index))
          ? "*"
          : escapeGlob(part),
      )
      .join("");
    const group = patterns.get(pattern) ?? { pattern, count: 0, example: key };
    group.count++;
    patterns.set(pattern, group);
  }

  return [...patterns.values()]
    .sort(
      (left, right) =>
        right.count - left.count ||
        left.pattern.localeCompare(right.pattern, "en"),
    )
    .slice(0, MAX_PATTERNS);
}

function valueShape(value: unknown, depth = 0): string {
  if (value === null) return "null";
  if (Array.isArray(value)) {
    if (depth >= 3) return "array";
    const types = new Set(
      value.slice(0, 8).map((item) => valueShape(item, depth + 1)),
    );
    return types.size ? `[${[...types].join(" | ")}]` : "[]";
  }
  if (typeof value === "object") {
    if (depth >= 3) return "object";
    const object = value as Record<string, unknown>;
    const entries: string[] = [];
    for (const key in object) {
      if (!Object.hasOwn(object, key)) continue;
      if (entries.length === 8) {
        entries.push("…");
        break;
      }
      const label = key.length > 60 ? `${key.slice(0, 59)}…` : key;
      entries.push(
        `${JSON.stringify(label)}: ${valueShape(object[key], depth + 1)}`,
      );
    }
    return `{ ${entries.join(", ")} }`;
  }
  return typeof value;
}

function prettyJson(source: string): string | undefined {
  // Format the validated source tokens so numbers and string escapes stay intact.
  const tokens = source.match(
    /"(?:[^"\\]|\\[\s\S])*"|[{}\[\],:]|[^\s{}\[\],:"]+/g,
  );
  if (!tokens) return undefined;
  const result: string[] = [];
  let depth = 0;
  const line = () => "\n" + "  ".repeat(depth);
  for (const [index, token] of tokens.entries()) {
    const previous = tokens[index - 1];
    const next = tokens[index + 1];
    switch (token) {
      case "{":
      case "[":
        depth++;
        if (depth > 24) return undefined;
        result.push(token);
        if (next !== "}" && next !== "]") result.push(line());
        break;
      case "}":
      case "]":
        depth--;
        if (previous !== "{" && previous !== "[") result.push(line());
        result.push(token);
        break;
      case ",":
        result.push(token, line());
        break;
      case ":":
        result.push(": ");
        break;
      default:
        result.push(token);
    }
  }
  const pretty = result.join("");
  return encoder.encode(pretty).byteLength <= MAX_PREVIEW_BYTES * 2
    ? pretty
    : undefined;
}

const number = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
const date =
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/i;
const html =
  /^<(?:!doctype\s+html\b|(?:html|head|body|div|p|span|script|style|table|section|article|ul|li|a|img|input|button|h[1-6])(?=[\s/>]))/i;

export function describeValue(text: string): ValueDescription {
  if (text.length > MAX_VALUE_BYTES) return { format: "text" };
  const byteLength = encoder.encode(text).byteLength;
  if (byteLength > MAX_VALUE_BYTES) return { format: "text" };
  const source = text.trim();

  if (source.startsWith("{") || source.startsWith("[")) {
    try {
      const parsed: unknown = JSON.parse(source);
      const pretty =
        byteLength <= MAX_PREVIEW_BYTES ? prettyJson(source) : undefined;
      return {
        format: "json",
        shape: valueShape(parsed),
        ...(pretty === undefined ? {} : { pretty }),
      };
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
  }

  if (byteLength > MAX_PREVIEW_BYTES) return { format: "text" };
  if (/^(?:true|false)$/i.test(source)) return { format: "boolean" };
  if (number.test(source)) return { format: "number" };
  if (date.test(source) && !Number.isNaN(Date.parse(source))) {
    const calendarDate = new Date(source.slice(0, 10));
    if (
      !Number.isNaN(+calendarDate) &&
      calendarDate.toISOString().startsWith(source.slice(0, 10))
    ) {
      return { format: "date" };
    }
  }
  if (/^https?:\/\/\S+$/i.test(source) && URL.canParse(source))
    return { format: "url" };
  if (html.test(source)) return { format: "html" };
  if (
    /^<\?xml\s/i.test(source) ||
    /^<([\w:-]+)(?:\s[^<>]*)?(?:\/>|>[\s\S]*<\/\1\s*>)$/.test(source)
  ) {
    return { format: "xml" };
  }
  return { format: "text" };
}
