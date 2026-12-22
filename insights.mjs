const MAX_SAMPLE_KEYS = 2_000
const MAX_KEY_LENGTH = 1_024
const MAX_PATTERNS = 24
const MAX_VALUE_LENGTH = 32_768

const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i
const hash = /^(?:[\da-f]{32}|[\da-f]{40}|[\da-f]{64}|(?=[\da-f]*\d)[\da-f]{16,})$/i
const numericId = /^\d+$/
const slug = /^[\p{L}\p{N}][\p{L}\p{N}\p{M}_-]*$/u
const separator = /^[:/.]+$/
const collection = /^(?:accounts?|articles?|bookings?|categories|customers?|doctors?|items?|orders?|patients?|posts?|products?|sessions?|tenants?|users?)$/i

function escapeGlob(segment) {
  return segment.replace(/[\\*?\[\]]/g, "\\$&")
}

function variableSegment(segment) {
  return numericId.test(segment) || uuid.test(segment) || hash.test(segment)
}

export function inferPatterns(keys) {
  const sample = [...new Set(keys.slice(0, MAX_SAMPLE_KEYS))]
    .filter((key) => key.length > 0 && key.length <= MAX_KEY_LENGTH)
    .map((key) => ({ key, parts: key.split(/([:/.]+)/) }))

  // Infer a varying word only when sibling keys share the surrounding structure.
  const siblings = new Map()
  for (const { parts } of sample) {
    if (parts.length > 33) continue
    for (let index = 2; index < parts.length; index += 2) {
      if (!slug.test(parts[index]) || variableSegment(parts[index])) continue
      const signature = JSON.stringify(parts.map((part, position) => (
        position === index || variableSegment(part) ? null : part
      ))) + ":" + index
      const group = siblings.get(signature) ?? { index, values: new Set(), parts: [] }
      group.values.add(parts[index])
      group.parts.push(parts)
      siblings.set(signature, group)
    }
  }

  const inferred = new Map()
  for (const { index, values, parts: groupParts } of siblings.values()) {
    const namedCollection = collection.test(groupParts[0][index - 2])
    const compoundSlugs = [...values].every((value) => /[-_]/.test(value))
    if (values.size < 2 || (!namedCollection && (values.size < 3 || !compoundSlugs))) continue
    for (const parts of groupParts) {
      const positions = inferred.get(parts) ?? new Set()
      positions.add(index)
      inferred.set(parts, positions)
    }
  }

  const patterns = new Map()
  for (const { key, parts } of sample) {
    const pattern = parts.map((part, index) => (
      !separator.test(part) && (variableSegment(part) || inferred.get(parts)?.has(index))
        && parts.length > 1 ? "*" : escapeGlob(part)
    )).join("")
    const group = patterns.get(pattern) ?? { pattern, count: 0, example: key }
    group.count++
    patterns.set(pattern, group)
  }

  return [...patterns.values()]
    .sort((left, right) => right.count - left.count || left.pattern.localeCompare(right.pattern, "en"))
    .slice(0, MAX_PATTERNS)
}

function valueShape(value, depth = 0) {
  if (value === null) return "null"
  if (Array.isArray(value)) {
    if (depth >= 3) return "array"
    const types = new Set(value.slice(0, 8).map((item) => valueShape(item, depth + 1)))
    return types.size ? `[${[...types].join(" | ")}]` : "[]"
  }
  if (typeof value === "object") {
    if (depth >= 3) return "object"
    const keys = Object.keys(value)
    const entries = keys.slice(0, 8).map((key) => {
      const label = key.length > 60 ? `${key.slice(0, 59)}…` : key
      return `${JSON.stringify(label)}: ${valueShape(value[key], depth + 1)}`
    })
    if (keys.length > entries.length) entries.push("…")
    return `{ ${entries.join(", ")} }`
  }
  return typeof value
}

function prettyJson(source) {
  // Format the validated source tokens so numbers and string escapes stay intact.
  const tokens = source.match(/"(?:[^"\\]|\\[\s\S])*"|[{}\[\],:]|[^\s{}\[\],:"]+/g)
  const result = []
  let depth = 0
  const line = () => "\n" + "  ".repeat(depth)
  for (const [index, token] of tokens.entries()) {
    const previous = tokens[index - 1]
    const next = tokens[index + 1]
    switch (token) {
      case "{":
      case "[":
        depth++
        if (depth > 24) return undefined
        result.push(token)
        if (next !== "}" && next !== "]") result.push(line())
        break
      case "}":
      case "]":
        depth--
        if (previous !== "{" && previous !== "[") result.push(line())
        result.push(token)
        break
      case ",":
        result.push(token, line())
        break
      case ":":
        result.push(": ")
        break
      default:
        result.push(token)
    }
  }
  const pretty = result.join("")
  return pretty.length <= MAX_VALUE_LENGTH * 2 ? pretty : undefined
}

const number = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i
const date = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/i
const html = /^<(?:!doctype\s+html\b|(?:html|head|body|div|p|span|script|style|table|section|article|ul|li|a|img|input|button|h[1-6])(?=[\s/>]))/i

export function describeValue(text) {
  if (text.length > MAX_VALUE_LENGTH) return { format: "text" }
  const source = text.trim()

  if (source.startsWith("{") || source.startsWith("[")) {
    try {
      const parsed = JSON.parse(source)
      const pretty = prettyJson(source)
      return { format: "json", shape: valueShape(parsed), ...(pretty === undefined ? {} : { pretty }) }
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
    }
  }

  if (/^(?:true|false)$/i.test(source)) return { format: "boolean" }
  if (number.test(source)) return { format: "number" }
  if (date.test(source) && !Number.isNaN(Date.parse(source))) {
    const calendarDate = new Date(source.slice(0, 10))
    if (!Number.isNaN(+calendarDate) && calendarDate.toISOString().startsWith(source.slice(0, 10))) {
      return { format: "date" }
    }
  }
  if (/^https?:\/\/\S+$/i.test(source) && URL.canParse(source)) return { format: "url" }
  if (html.test(source)) return { format: "html" }
  if (/^<\?xml\s/i.test(source) || /^<([\w:-]+)(?:\s[^<>]*)?(?:\/>|>[\s\S]*<\/\1\s*>)$/.test(source)) {
    return { format: "xml" }
  }
  return { format: "text" }
}
