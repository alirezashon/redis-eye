const maxInput = 8192;
const maxArgument = 1024;
const maxItems = 100;
const maxFields = 16;
const maxOffset = 10_000;

type CommandError = "syntax" | "unsafe" | "limit";
type Validation = number | ((args: string[]) => void);
type CommandSpecification = [
  name: string,
  usage: string,
  example: string,
  en: string,
  fa: string,
  ar: string,
  keyIndex: number | null,
  validation: Validation,
];

function fail(code: CommandError): never {
  const messages = {
    syntax: "Check the command syntax.",
    unsafe: "This command or option is outside the read-only allowlist.",
    limit: "This command exceeds the console limits.",
  };
  throw Object.assign(new Error(messages[code]), { code });
}

function tokenize(input: string): string[] {
  if (typeof input !== "string") fail("syntax");
  if (input.length > maxInput) fail("limit");
  if (/[\x00-\x08\x0a-\x1f\x7f]/u.test(input)) fail("syntax");

  const tokens = [];
  const token =
    /[ \t]*("(?:[^"\\]|\\["\\])*"|'(?:[^'\\]|\\['\\])*'|[^ \t"'\\]+)(?=[ \t]|$)/gy;
  const trimmed = input.trim();
  while (token.lastIndex < trimmed.length) {
    const match = token.exec(trimmed);
    if (!match) fail("syntax");
    const raw = match[1];
    const value =
      raw.startsWith('"') || raw.startsWith("'")
        ? raw.slice(1, -1).replace(/\\(["'\\])/gu, "$1")
        : raw;
    if (value.length > maxArgument || tokens.length >= maxFields + 2)
      fail("limit");
    tokens.push(value);
  }
  if (!tokens.length || !/^[a-z]+[a-z0-9]*$/iu.test(tokens[0])) fail("syntax");
  tokens[0] = tokens[0].toUpperCase();
  return tokens;
}

function arity(args: string[], min: number, max = min) {
  if (args.length < min || args.length > max) fail("syntax");
}

function integer(value: string, min: number, max: number) {
  if (!/^-?(?:0|[1-9][0-9]*)$/u.test(value) || value === "-0") fail("syntax");
  const number = Number(value);
  if (number < min || number > max) fail("limit");
  return number;
}

function range(args: string[], maxLength: number) {
  const start = integer(args[2], -maxOffset, maxOffset);
  const stop = integer(args[3], -maxOffset, maxOffset);
  if (start < 0 !== stop < 0 || stop - start >= maxLength) fail("limit");
}

function option(args: string[], index: number, allowed: string[]) {
  const value = args[index].toUpperCase();
  if (!allowed.includes(value)) fail("unsafe");
  args[index] = value;
}

function rankRange(args: string[]) {
  arity(args, 4, 5);
  range(args, maxItems);
  if (args.length === 5) option(args, 4, ["WITHSCORES"]);
}

function streamRange(args: string[]) {
  arity(args, 6);
  for (const id of args.slice(2, 4)) {
    if (!/^(?:[+-]|\(?[0-9]{1,20}(?:-[0-9]{1,20})?)$/u.test(id)) fail("syntax");
  }
  option(args, 4, ["COUNT"]);
  integer(args[5], 1, maxItems);
}

function randomMembers(args: string[]) {
  arity(args, 2, 3);
  if (args.length === 3) integer(args[2], 1, maxItems);
}

function memoryUsage(args: string[]) {
  arity(args, 3, 5);
  option(args, 1, ["USAGE"]);
  if (args.length > 3) {
    arity(args, 5);
    option(args, 3, ["SAMPLES"]);
    integer(args[4], 1, maxItems);
  }
}

function info(args: string[]) {
  arity(args, 2);
  option(args, 1, ["SERVER", "MEMORY", "STATS", "CPU"]);
  args[1] = args[1].toLowerCase();
}

function objectInfo(args: string[]) {
  arity(args, 3);
  option(args, 1, ["ENCODING", "REFCOUNT", "IDLETIME", "FREQ"]);
}

function geoDistance(args: string[]) {
  arity(args, 4, 5);
  if (args.length === 5) {
    option(args, 4, ["M", "KM", "FT", "MI"]);
    args[4] = args[4].toLowerCase();
  }
}

const specifications: CommandSpecification[] = [
  [
    "PING",
    "",
    "",
    "Check connectivity",
    "بررسی اتصال",
    "التحقق من الاتصال",
    null,
    1,
  ],
  [
    "DBSIZE",
    "",
    "",
    "Count keys in the selected database",
    "شمارش کلیدهای پایگاه داده",
    "عد مفاتيح قاعدة البيانات المحددة",
    null,
    1,
  ],
  [
    "TIME",
    "",
    "",
    "Read server time",
    "خواندن زمان سرور",
    "قراءة وقت الخادم",
    null,
    1,
  ],
  [
    "INFO",
    "section",
    "memory",
    "Read one server statistics section",
    "خواندن یک بخش از آمار سرور",
    "قراءة قسم واحد من إحصاءات الخادم",
    null,
    info,
  ],
  [
    "TYPE",
    "key",
    "cart:42",
    "Read the key type",
    "خواندن نوع کلید",
    "قراءة نوع المفتاح",
    1,
    2,
  ],
  [
    "EXISTS",
    "key",
    "cart:42",
    "Check whether a key exists",
    "بررسی وجود کلید",
    "التحقق من وجود المفتاح",
    1,
    2,
  ],
  [
    "TTL",
    "key",
    "cart:42",
    "Read lifetime in seconds",
    "خواندن زمان انقضا به ثانیه",
    "قراءة مدة الصلاحية بالثواني",
    1,
    2,
  ],
  [
    "PTTL",
    "key",
    "cart:42",
    "Read lifetime in milliseconds",
    "خواندن زمان انقضا به میلی‌ثانیه",
    "قراءة مدة الصلاحية بالمللي ثانية",
    1,
    2,
  ],
  [
    "MEMORY",
    "USAGE key [SAMPLES count]",
    "USAGE cart:42",
    "Estimate memory used by a key",
    "برآورد حافظهٔ مصرفی یک کلید",
    "تقدير ذاكرة المفتاح",
    2,
    memoryUsage,
  ],
  [
    "OBJECT",
    "ENCODING|REFCOUNT|IDLETIME|FREQ key",
    "ENCODING cart:42",
    "Read metadata for a key",
    "خواندن فرادادهٔ کلید",
    "قراءة البيانات الوصفية للمفتاح",
    2,
    objectInfo,
  ],
  [
    "GET",
    "key",
    "configuration",
    "Read a string value",
    "خواندن مقدار رشته‌ای",
    "قراءة قيمة نصية",
    1,
    2,
  ],
  [
    "STRLEN",
    "key",
    "configuration",
    "Read the string length",
    "خواندن طول رشته",
    "قراءة طول القيمة النصية",
    1,
    2,
  ],
  [
    "GETRANGE",
    "key start end",
    "configuration 0 255",
    "Read a bounded slice of a string",
    "خواندن بخشی محدود از رشته",
    "قراءة جزء محدود من نص",
    1,
    (args) => {
      arity(args, 4);
      range(args, 4096);
    },
  ],
  [
    "HGET",
    "key field",
    "profile:42 name",
    "Read one hash field",
    "خواندن یک فیلد هش",
    "قراءة حقل واحد من التجزئة",
    1,
    3,
  ],
  [
    "HMGET",
    "key field [field ...]",
    "profile:42 name locale",
    "Read selected hash fields",
    "خواندن فیلدهای مشخص هش",
    "قراءة حقول محددة من التجزئة",
    1,
    (args) => arity(args, 3, maxFields + 2),
  ],
  [
    "HEXISTS",
    "key field",
    "profile:42 name",
    "Check whether a hash field exists",
    "بررسی وجود فیلد هش",
    "التحقق من وجود حقل في التجزئة",
    1,
    3,
  ],
  [
    "HLEN",
    "key",
    "profile:42",
    "Count hash fields",
    "شمارش فیلدهای هش",
    "عد حقول التجزئة",
    1,
    2,
  ],
  [
    "HRANDFIELD",
    "key [count]",
    "profile:42 5",
    "Sample fields from a hash",
    "نمونه‌گیری از فیلدهای هش",
    "أخذ عينة من حقول التجزئة",
    1,
    randomMembers,
  ],
  [
    "LLEN",
    "key",
    "jobs",
    "Read the list length",
    "خواندن طول فهرست",
    "قراءة طول القائمة",
    1,
    2,
  ],
  [
    "LINDEX",
    "key index",
    "jobs -1",
    "Read one list element",
    "خواندن یک عضو فهرست",
    "قراءة عنصر واحد من القائمة",
    1,
    (args) => {
      arity(args, 3);
      integer(args[2], -maxOffset, maxOffset);
    },
  ],
  [
    "LRANGE",
    "key start stop",
    "jobs 0 19",
    "Read a bounded range from a list",
    "خواندن بازه‌ای محدود از فهرست",
    "قراءة نطاق محدود من القائمة",
    1,
    (args) => {
      arity(args, 4);
      range(args, maxItems);
    },
  ],
  [
    "SCARD",
    "key",
    "roles",
    "Count set members",
    "شمارش اعضای مجموعه",
    "عد أعضاء المجموعة",
    1,
    2,
  ],
  [
    "SISMEMBER",
    "key member",
    "roles editor",
    "Check set membership",
    "بررسی عضویت در مجموعه",
    "التحقق من العضوية في المجموعة",
    1,
    3,
  ],
  [
    "SRANDMEMBER",
    "key [count]",
    "roles 5",
    "Sample members from a set",
    "نمونه‌گیری از اعضای مجموعه",
    "أخذ عينة من أعضاء المجموعة",
    1,
    randomMembers,
  ],
  [
    "ZCARD",
    "key",
    "leaderboard",
    "Count sorted set members",
    "شمارش اعضای مجموعهٔ مرتب",
    "عد أعضاء المجموعة المرتبة",
    1,
    2,
  ],
  [
    "ZSCORE",
    "key member",
    "leaderboard player:42",
    "Read one member score",
    "خواندن امتیاز یک عضو",
    "قراءة درجة عضو واحد",
    1,
    3,
  ],
  [
    "ZRANK",
    "key member",
    "leaderboard player:42",
    "Read one member rank",
    "خواندن رتبهٔ یک عضو",
    "قراءة ترتيب عضو واحد",
    1,
    3,
  ],
  [
    "ZRANGE",
    "key start stop [WITHSCORES]",
    "leaderboard 0 19 WITHSCORES",
    "Read a bounded rank range",
    "خواندن بازه‌ای محدود از رتبه‌ها",
    "قراءة نطاق محدود من الترتيب",
    1,
    rankRange,
  ],
  [
    "ZREVRANGE",
    "key start stop [WITHSCORES]",
    "leaderboard 0 19 WITHSCORES",
    "Read a bounded rank range in reverse order",
    "خواندن بازه‌ای محدود از رتبه‌ها به ترتیب معکوس",
    "قراءة نطاق محدود من الترتيب العكسي",
    1,
    rankRange,
  ],
  [
    "XLEN",
    "key",
    "events",
    "Count stream entries",
    "شمارش ورودی‌های جریان",
    "عد سجلات الدفق",
    1,
    2,
  ],
  [
    "XRANGE",
    "key start end COUNT count",
    "events - + COUNT 10",
    "Read a bounded range from a stream",
    "خواندن بازه‌ای محدود از جریان",
    "قراءة نطاق محدود من الدفق",
    1,
    streamRange,
  ],
  [
    "XREVRANGE",
    "key end start COUNT count",
    "events + - COUNT 10",
    "Read a bounded stream range in reverse order",
    "خواندن بازه‌ای محدود از جریان به ترتیب معکوس",
    "قراءة نطاق محدود من الدفق بترتيب عكسي",
    1,
    streamRange,
  ],
  [
    "GEOPOS",
    "key member [member ...]",
    "locations office warehouse",
    "Read coordinates for selected locations",
    "خواندن مختصات مکان‌های مشخص",
    "قراءة إحداثيات مواقع محددة",
    1,
    (args) => arity(args, 3, maxFields + 2),
  ],
  [
    "GEODIST",
    "key member1 member2 [m|km|ft|mi]",
    "locations office warehouse km",
    "Read the distance between two locations",
    "خواندن فاصلهٔ بین دو مکان",
    "قراءة المسافة بين موقعين",
    1,
    geoDistance,
  ],
];

const rules = new Map(
  specifications.map(([name, , , , , , keyIndex, validation]) => [
    name,
    { keyIndex, validation },
  ]),
);

export const commands = specifications.map(
  ([name, usage, example, en, fa, ar]) => ({
    name,
    usage: usage ? `${name} ${usage}` : name,
    example: example ? `${name} ${example}` : name,
    description: { en, fa, ar },
  }),
);

export function suggestCommands(input: string) {
  const prefix = input.trimStart().split(/[ \t]/u, 1)[0].toUpperCase();
  return commands.filter(({ name }) => name.startsWith(prefix));
}

export function planCommand(input: string): {
  args: string[];
  keyIndex: number | null;
} {
  const args = tokenize(input);
  const rule = rules.get(args[0]);
  if (!rule) fail("unsafe");

  if (typeof rule.validation === "number") arity(args, rule.validation);
  else rule.validation(args);

  const { keyIndex } = rule;
  if (keyIndex !== null && args[keyIndex].length === 0) fail("syntax");
  return { args, keyIndex };
}
