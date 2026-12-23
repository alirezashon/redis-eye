import { commands } from "../dist/commands.mjs";

export const cliUrl = "https://redis.io/docs/latest/develop/tools/cli/";
export const groups = {
  keys: ["Keys & expiry", "کلید و انقضا", "المفاتيح والصلاحية"],
  server: ["Server", "سرور", "الخادم"],
  strings: ["Strings", "رشته‌ها", "السلاسل النصية"],
  hashes: ["Hashes", "هش‌ها", "التجزئات"],
  lists: ["Lists", "فهرست‌ها", "القوائم"],
  sets: ["Sets", "مجموعه‌ها", "المجموعات"],
  sorted: ["Sorted sets", "مجموعه‌های مرتب", "المجموعات المرتبة"],
  streams: ["Streams", "جریان‌ها", "التدفقات"],
  geo: ["Geospatial", "موقعیت مکانی", "المواقع الجغرافية"],
};

// Redis command introductions, illustrative replies and interpretation.
// Keep console examples and syntax tied to the package's own allowlist.
const configuration =
  '{"currency":"EUR","locales":["en","fa","ar"],"checkout":true}';
const notes = {
  TTL: [
    "keys",
    "1.0.0",
    "1800",
    "The cart expires in 30 minutes. On Redis 2.8+, -1 means the key has no expiry and -2 means it is missing. Use PTTL for subsecond checks.",
    "سبد خرید ۳۰ دقیقهٔ دیگر منقضی می‌شود. از ردیس ۲٫۸ به بعد، ‎-1‎ یعنی کلید انقضا ندارد و ‎-2‎ یعنی کلید وجود ندارد. برای دقت بیشتر از PTTL استفاده کنید.",
    "تنتهي صلاحية السلة بعد 30 دقيقة. منذ Redis 2.8 تعني ‎-1‎ أن المفتاح بلا مهلة، وتعني ‎-2‎ أنه غير موجود. استخدم PTTL لدقة أعلى.",
    [
      "Check key expiry in seconds",
      "بررسی زمان مانده تا انقضای کلید به ثانیه",
      "الوقت المتبقي لصلاحية المفتاح بالثواني",
    ],
  ],
  PTTL: [
    "keys",
    "2.6.0",
    "1800000",
    "Divide a nonnegative result by 1,000 to get seconds. On Redis 2.8+, -1 means no expiry and -2 means the key is missing.",
    "عدد نامنفی را بر ۱۰۰۰ تقسیم کنید تا زمان باقی‌مانده به ثانیه به دست آید. از ردیس ۲٫۸ به بعد، ‎-1‎ یعنی بدون انقضا و ‎-2‎ یعنی کلید وجود ندارد.",
    "اقسم النتيجة غير السالبة على 1000 لتحويلها إلى ثوانٍ. منذ Redis 2.8 تعني ‎-1‎ عدم وجود مهلة و‎-2‎ غياب المفتاح.",
    [
      "Check key expiry in milliseconds",
      "بررسی زمان مانده تا انقضای کلید به میلی‌ثانیه",
      "الوقت المتبقي لصلاحية المفتاح بالمللي ثانية",
    ],
  ],
  TYPE: [
    "keys",
    "1.0.0",
    "string",
    "A JSON document stored as text reports string. Read it with GET. For a hash, use HGET instead. A missing key returns none.",
    "اگر JSON را به شکل متن ذخیره کرده باشید، نوع آن string است و با GET خوانده می‌شود. برای هش از HGET استفاده کنید. پاسخ none یعنی کلید وجود ندارد.",
    "إذا خُزّن JSON كنص فستكون النتيجة string ويمكن قراءته باستخدام GET. استخدم HGET للتجزئة. تعني none أن المفتاح غير موجود.",
  ],
  EXISTS: [
    "keys",
    "1.0.0",
    "1",
    "One means the key exists, even if its value is empty. Zero means it is absent. Redis CLI can count several keys at once. Redis Eye checks one per query.",
    "عدد ۱ یعنی کلید وجود دارد، حتی اگر مقدارش خالی باشد. صفر یعنی کلید وجود ندارد. در Redis CLI می‌توان چند کلید را شمرد. ردیس آی هر بار یک کلید را بررسی می‌کند.",
    "يعني 1 أن المفتاح موجود حتى لو كانت قيمته فارغة، ويعني 0 أنه غائب. يمكن عدّ عدة مفاتيح في Redis CLI. يفحص Redis Eye مفتاحًا واحدًا في كل طلب.",
  ],
  "MEMORY USAGE": [
    "keys",
    "4.0.0",
    "88",
    "Bytes include the key, its value and allocation overhead. For nested data Redis estimates usage by sampling. Redis Eye accepts SAMPLES from 1 to 100.",
    "عدد بر حسب بایت، شامل نام کلید، مقدار و سربار تخصیص حافظه است. ردیس برای داده‌های تودرتو نمونه‌گیری می‌کند. در ردیس آی مقدار SAMPLES بین ۱ تا ۱۰۰ است.",
    "تشمل البايتات اسم المفتاح وقيمته وكلفة تخصيص الذاكرة. يقدّر Redis حجم البيانات المتداخلة بأخذ عينات. يقبل Redis Eye قيمة SAMPLES بين 1 و100.",
  ],
  "OBJECT ENCODING": [
    "keys",
    "2.2.3",
    "embstr",
    "Redis can store a short string and its metadata in one allocation (embstr). The encoding can change as the value grows. TYPE still reports string.",
    "ردیس می‌تواند رشتهٔ کوتاه و فراداده‌اش را یکجا ذخیره کند (embstr). با بزرگ شدن مقدار، شیوهٔ ذخیره ممکن است تغییر کند و پاسخ TYPE همچنان string بماند.",
    "قد يخزّن Redis النص القصير وبياناته الوصفية معًا بصيغة embstr. قد يتغير الترميز عند نمو القيمة بينما يظل ناتج TYPE هو string.",
    [
      "Inspect the internal value encoding",
      "بررسی شیوهٔ ذخیرهٔ داخلی مقدار",
      "فحص الترميز الداخلي للقيمة",
    ],
  ],
  "OBJECT IDLETIME": [
    "keys",
    "2.2.3",
    "46",
    "The last access was about 46 seconds ago. This check leaves the idle clock alone. Under an LFU eviction policy, use OBJECT FREQ to check frequency instead.",
    "حدود ۴۶ ثانیه از آخرین دسترسی گذشته است. این بررسی زمان بیکاری را صفر نمی‌کند. در سیاست حذف LFU، با OBJECT FREQ بسامد دسترسی را ببینید.",
    "مرّت نحو 46 ثانية على آخر وصول. لا يعيد الفحص ضبط وقت الخمول. مع سياسة الإخلاء LFU استخدم OBJECT FREQ لمعرفة تكرار الوصول.",
    [
      "Check idle time in seconds",
      "زمان بیکاری کلید به ثانیه",
      "قياس خمول المفتاح بالثواني",
    ],
  ],
  "OBJECT FREQ": [
    "keys",
    "4.0.0",
    "7",
    "With LFU eviction enabled, Redis keeps an approximate logarithmic counter that can decay over time. A value of 7 does not mean seven reads.",
    "با سیاست حذف LFU، ردیس شمارنده‌ای تقریبی و لگاریتمی نگه می‌دارد که به‌مرور کاهش می‌یابد. عدد ۷ به معنی هفت بار خواندن نیست.",
    "مع سياسة الإخلاء LFU يحتفظ Redis بعدّاد لوغاريتمي تقريبي قد يتناقص بمرور الوقت. القيمة 7 لا تعني سبع قراءات.",
    [
      "Read the LFU access counter",
      "خواندن شمارندهٔ دسترسی LFU",
      "قراءة عدّاد الوصول LFU",
    ],
  ],
  "OBJECT REFCOUNT": [
    "keys",
    "2.2.3",
    "1",
    "Redis holds one internal reference to this value. Shared values can have a much larger count. This counter measures references, not reads or connected clients.",
    "ردیس یک ارجاع داخلی به این مقدار دارد. مقدارهای مشترک می‌توانند ارجاع‌های بسیار بیشتری داشته باشند. از این عدد نمی‌توان تعداد خواندن‌ها یا کاربران را فهمید.",
    "يحتفظ Redis بمرجع داخلي واحد لهذه القيمة. قد تكون للقيم المشتركة مراجع كثيرة. لا يعكس العدّاد عدد القراءات أو العملاء المتصلين.",
    [
      "Count internal references to a value",
      "شمارش ارجاع‌های داخلی به مقدار",
      "عدّ المراجع الداخلية للقيمة",
    ],
  ],
  PING: [
    "server",
    "1.0.0",
    "PONG",
    "PONG confirms a round trip to the server. Follow with DBSIZE to check the selected database. Redis CLI also accepts a message. Use plain PING in Redis Eye.",
    "پاسخ PONG یعنی درخواست به سرور رسیده و پاسخ برگشته است. با DBSIZE پایگاه انتخابی را بررسی کنید. در Redis CLI می‌توانید پیام هم بفرستید. در ردیس آی PING را بدون پیام بنویسید.",
    "يؤكد PONG وصول الطلب إلى الخادم وعودة الرد. افحص قاعدة البيانات المحددة باستخدام DBSIZE. يمكن إضافة رسالة في Redis CLI. اكتب PING وحده في Redis Eye.",
  ],
  DBSIZE: [
    "server",
    "1.0.0",
    "11",
    "This database has 11 keys across all prefixes. If Explorer shows fewer, check the profile prefix and active filters. In redis-cli, select database 1 with -n 1 before DBSIZE.",
    "این پایگاه در تمام پیشوندها ۱۱ کلید دارد. اگر مرورگر تعداد کمتری نشان می‌دهد، پیشوند پروفایل و فیلترها را بررسی کنید. در redis-cli برای انتخاب پایگاه ۱ گزینهٔ ‎-n 1‎ را پیش از DBSIZE بگذارید.",
    "تضم القاعدة 11 مفتاحًا بجميع البادئات. إذا عرض المستكشف عددًا أقل فراجع بادئة الاتصال والمرشحات. لاختيار القاعدة 1 في redis-cli ضع ‎-n 1‎ قبل DBSIZE.",
  ],
  TIME: [
    "server",
    "2.6.0",
    '["1725536640", "211000"]',
    "The first number is Unix time in seconds. The second is the microseconds into that second. Here the fractional part is 211 milliseconds.",
    "عدد اول زمان یونیکس به ثانیه و عدد دوم میکروثانیه‌های سپری‌شده از همان ثانیه است. در این نمونه بخش کسری ۲۱۱ میلی‌ثانیه است.",
    "العدد الأول هو وقت يونكس بالثواني والثاني عدد الميكروثواني المنقضية في تلك الثانية. الجزء الكسري هنا يساوي 211 مللي ثانية.",
  ],
  INFO: [
    "server",
    "1.0.0",
    "used_memory:1048576",
    "This field shows 1 MiB allocated by Redis. Compare it with used_memory_peak. Redis Eye shows selected fields from one section per query (server, memory, stats or cpu).",
    "در این نمونه ردیس ۱ مِبی‌بایت حافظه تخصیص داده است. مقدار را با used_memory_peak مقایسه کنید. ردیس آی هر بار فیلدهای منتخب یک بخش را نشان می‌دهد (server، memory، stats یا cpu).",
    "خصّص Redis هنا 1 MiB من الذاكرة. قارنه مع used_memory_peak. يعرض Redis Eye حقولًا مختارة من قسم واحد في كل طلب (server أو memory أو stats أو cpu).",
  ],
  GET: [
    "strings",
    "1.0.0",
    configuration,
    "The value is a string containing JSON. A missing key returns nil. For WRONGTYPE, run TYPE first. Redis Eye reads up to 256 KiB. Preview a larger value with GETRANGE.",
    "مقدار این رشته حاوی JSON است. کلید ناموجود پاسخ nil می‌دهد. برای خطای WRONGTYPE ابتدا TYPE را اجرا کنید. سقف خواندن در ردیس آی ۲۵۶ کیبی‌بایت است. برای مقادیر بزرگ‌تر از GETRANGE کمک بگیرید.",
    "القيمة سلسلة نصية تحتوي على JSON. يعيد المفتاح الغائب nil. عند ظهور WRONGTYPE افحص TYPE أولًا. حد القراءة في Redis Eye هو 256 KiB. عاين القيم الأكبر عبر GETRANGE.",
  ],
  STRLEN: [
    "strings",
    "2.2.0",
    "61",
    "This value occupies 61 bytes before Redis overhead. A single UTF-8 character can take several bytes. Zero can mean an empty string or a missing key. Check EXISTS to distinguish them.",
    "این مقدار بدون سربار ردیس ۶۱ بایت است. یک نویسهٔ UTF-8 ممکن است چند بایت باشد. صفر می‌تواند به معنی رشتهٔ خالی یا نبودن کلید باشد. با EXISTS بررسی کنید.",
    "تشغل القيمة 61 بايت قبل احتساب كلفة Redis. قد يحتاج حرف UTF-8 إلى عدة بايتات. يشير الصفر إلى نص فارغ أو مفتاح غائب. استخدم EXISTS للتمييز بينهما.",
    [
      "Measure a string in bytes",
      "اندازه‌گیری طول رشته به بایت",
      "قياس طول السلسلة بالبايت",
    ],
  ],
  GETRANGE: [
    "strings",
    "2.4.0",
    configuration,
    "Offsets 0 through 255 request the first 256 bytes, inclusive. This string ends at byte 60, so the reply contains the whole value. A slice can split a UTF-8 character.",
    "بازهٔ ۰ تا ۲۵۵ با احتساب دو سر بازه، ۲۵۶ بایت اول را می‌خواند. آخرین بایت این رشته در موقعیت ۶۰ است، پس کل مقدار برمی‌گردد. برش ممکن است وسط یک نویسهٔ UTF-8 بیفتد.",
    "يطلب النطاق من 0 إلى 255 أول 256 بايت شاملًا الطرفين. تنتهي السلسلة عند الموضع 60 فتعود كاملة. قد يقطع النطاق حرف UTF-8 في منتصفه.",
  ],
  HGET: [
    "hashes",
    "2.0.0",
    "Mina",
    "The name field holds Mina. A missing field and a missing hash both return nil. Check EXISTS on the key to tell them apart.",
    "مقدار فیلد name برابر Mina است. نبودن فیلد و نبودن کل هش هر دو پاسخ nil می‌دهند. با EXISTS روی کلید این دو را تشخیص دهید.",
    "يحمل الحقل name القيمة Mina. غياب الحقل وغياب التجزئة يعيدان nil. افحص المفتاح باستخدام EXISTS للتمييز بين الحالتين.",
  ],
  HMGET: [
    "hashes",
    "2.0.0",
    '["Mina", "fa"]',
    "Results follow the requested field order. A missing field leaves a nil in its own position, so later values stay aligned. Redis Eye accepts up to 16 fields.",
    "مقادیر به ترتیب فیلدهای درخواستی برمی‌گردند. جای فیلد ناموجود با nil پر می‌شود و ترتیب بقیه تغییر نمی‌کند. در ردیس آی تا ۱۶ فیلد می‌توانید بخوانید.",
    "تأتي القيم بترتيب الحقول المطلوبة. يبقى مكان الحقل الغائب محفوظًا بالقيمة nil دون إزاحة ما بعده. يقبل Redis Eye حتى 16 حقلًا.",
  ],
  HEXISTS: [
    "hashes",
    "2.0.0",
    "1",
    "The name field exists. Even an empty field value returns 1. A missing field or hash returns 0. Use HGET to inspect the actual value.",
    "فیلد name وجود دارد. حتی اگر مقدار آن خالی باشد پاسخ ۱ است. نبودن فیلد یا هش پاسخ صفر می‌دهد. با HGET مقدار را بخوانید.",
    "الحقل name موجود. حتى إن كانت قيمته فارغة فالنتيجة 1. غياب الحقل أو التجزئة يعيد 0. لقراءة القيمة استخدم HGET.",
  ],
  HLEN: [
    "hashes",
    "2.0.0",
    "3",
    "This profile contains three fields. The count excludes the hash key itself. A missing key returns 0. Use HRANDFIELD to preview a few field names.",
    "پروفایل سه فیلد دارد. نام کلید هش در شمارش نمی‌آید. پاسخ کلید ناموجود صفر است. با HRANDFIELD چند نام فیلد را نمونه بگیرید.",
    "يضم الملف ثلاثة حقول. لا يدخل اسم المفتاح في العدد. يعيد المفتاح الغائب 0. عاين بعض أسماء الحقول باستخدام HRANDFIELD.",
  ],
  HRANDFIELD: [
    "hashes",
    "6.2.0",
    '["locale", "city", "name"]',
    "Asking for five distinct fields from a three-field hash returns all three in variable order. Omit the count for one name. Redis Eye allows counts of 1–100 and omits WITHVALUES.",
    "از هش سه‌فیلدی پنج نام یکتا خواسته‌ایم، پس هر سه با ترتیب متغیر برمی‌گردند. بدون تعداد، یک نام می‌گیرید. در ردیس آی تعداد ۱ تا ۱۰۰ مجاز است و WITHVALUES پشتیبانی نمی‌شود.",
    "طلب خمسة أسماء مختلفة من تجزئة فيها ثلاثة حقول يعيد الثلاثة بترتيب متغير. احذف العدد للحصول على اسم واحد. يقبل Redis Eye من 1 إلى 100 دون WITHVALUES.",
  ],
  LLEN: [
    "lists",
    "1.0.0",
    "3",
    "Three jobs are queued. Counting leaves each job in place. A missing queue returns 0. Use LINDEX with index 0 to peek at the head.",
    "سه کار در صف است. شمارش هیچ کاری را از صف خارج نمی‌کند. برای صف ناموجود پاسخ صفر است. با LINDEX و اندیس صفر ابتدای صف را ببینید.",
    "هناك ثلاث مهام في الطابور. يبقي العدّ المهام في مكانها. يعيد المفتاح الغائب 0. عاين أول مهمة باستخدام LINDEX والفهرس 0.",
  ],
  LINDEX: [
    "lists",
    "1.0.0",
    "receipt:73",
    "Index -1 reads the tail and 0 reads the head. An out-of-range index returns nil. Redis Eye accepts indexes from -10000 to 10000.",
    "اندیس ‎-1‎ آخرین عضو و صفر اولین عضو را می‌خواند. اندیس خارج از فهرست پاسخ nil می‌دهد. در ردیس آی اندیس باید بین ‎-10000‎ و ۱۰۰۰۰ باشد.",
    "يقرأ الفهرس ‎-1‎ العنصر الأخير و0 الأول. يعيد الفهرس خارج القائمة nil. يقبل Redis Eye فهارس من ‎-10000‎ إلى 10000.",
  ],
  LRANGE: [
    "lists",
    "1.0.0",
    '["receipt:42", "notify:12", "receipt:73"]',
    "Positions 0 through 19 include up to 20 jobs. The list ends after three, so only three are returned. To inspect the last two, use -2 and -1.",
    "موقعیت‌های ۰ تا ۱۹ حداکثر ۲۰ کار را شامل می‌شوند. این فهرست فقط سه عضو دارد، پس همان سه برمی‌گردند. برای دو عضو آخر از ‎-2‎ و ‎-1‎ استفاده کنید.",
    "تشمل المواضع من 0 إلى 19 ما يصل إلى 20 مهمة. تنتهي القائمة بعد ثلاث مهام فتعاد الثلاث فقط. لآخر عنصرين استخدم ‎-2‎ و‎-1‎.",
  ],
  SCARD: [
    "sets",
    "1.0.0",
    "3",
    "The set contains three distinct roles. Repeated additions of the same role do not increase the count. A missing set returns 0.",
    "این مجموعه سه نقش یکتا دارد. اضافه کردن دوبارهٔ یک نقش تعداد را تغییر نمی‌دهد. پاسخ مجموعهٔ ناموجود صفر است.",
    "تحتوي المجموعة على ثلاثة أدوار مختلفة. لا تزيد إضافة الدور نفسه مرة أخرى العدد. تعيد المجموعة الغائبة 0.",
  ],
  SISMEMBER: [
    "sets",
    "1.0.0",
    "1",
    "The set contains editor. Matching is exact and case-sensitive. A missing member or key returns 0. Check SCARD if you expect a populated set.",
    "نقش editor عضو مجموعه است. تطبیق دقیق و حساس به بزرگی و کوچکی حروف است. نبودن عضو یا کلید پاسخ صفر می‌دهد. با SCARD تعداد اعضا را بررسی کنید.",
    "الدور editor عضو في المجموعة. المطابقة تميّز بين الأحرف الكبيرة والصغيرة. غياب العضو أو المفتاح يعيد 0. استخدم SCARD للتحقق من عدد الأعضاء.",
  ],
  SRANDMEMBER: [
    "sets",
    "1.0.0",
    '["guest", "editor", "reader"]',
    "A positive count returns distinct members without removing them. This set has only three. Redis Eye accepts a count of 1–100 or no count for a single member.",
    "تعداد مثبت، اعضای یکتا را بدون حذف از مجموعه برمی‌گرداند. این مجموعه فقط سه عضو دارد. در ردیس آی عدد ۱ تا ۱۰۰ را وارد کنید یا برای یک عضو تعداد را ننویسید.",
    "يعيد العدد الموجب أعضاء مختلفين دون حذفهم. لهذه المجموعة ثلاثة فقط. يقبل Redis Eye عددًا من 1 إلى 100 أو يمكنك حذف العدد لعضو واحد.",
  ],
  ZCARD: [
    "sorted",
    "1.2.0",
    "2",
    "There are two players in the leaderboard. Changing a player's score keeps the member count the same. A missing leaderboard returns 0.",
    "جدول دو بازیکن دارد. تغییر امتیاز یک بازیکن تعداد اعضا را تغییر نمی‌دهد. برای جدول ناموجود پاسخ صفر است.",
    "تضم اللوحة لاعبَين. لا يغيّر تحديث درجة أحدهما عدد الأعضاء. تعيد اللوحة الغائبة 0.",
  ],
  ZSCORE: [
    "sorted",
    "1.2.0",
    "59",
    "The player has 59 points. Zero is a valid score. A missing player or leaderboard returns nil. Use ZRANK for the player's position.",
    "بازیکن ۵۹ امتیاز دارد. صفر هم امتیاز معتبر است. نبودن بازیکن یا جدول پاسخ nil می‌دهد. برای جایگاه بازیکن از ZRANK استفاده کنید.",
    "لدى اللاعب 59 نقطة. الصفر درجة صالحة. غياب اللاعب أو اللوحة يعيد nil. استخدم ZRANK لمعرفة الترتيب.",
  ],
  ZRANK: [
    "sorted",
    "2.0.0",
    "0",
    "Rank 0 is the first position in ascending score order. Equal scores are ordered by member bytes. A missing member returns nil. In Redis Eye, read the score separately with ZSCORE.",
    "رتبهٔ صفر اولین جایگاه در ترتیب صعودی امتیاز است. در تساوی، ترتیب بایت‌های نام عضو تعیین‌کننده است. عضو ناموجود پاسخ nil می‌دهد. در ردیس آی امتیاز را جداگانه با ZSCORE بخوانید.",
    "الرتبة 0 هي الأولى عند ترتيب الدرجات تصاعديًا. تُحسم الدرجات المتساوية بترتيب بايتات الأعضاء. يعيد العضو الغائب nil. في Redis Eye اقرأ الدرجة منفصلة عبر ZSCORE.",
  ],
  ZRANGE: [
    "sorted",
    "1.2.0",
    '["player:42", "59", "player:73", "84"]',
    "Rank 0 starts at the lowest score. WITHSCORES pairs each name with its points. Redis Eye accepts rank ranges only. For high scores first, use ZREVRANGE.",
    "رتبهٔ صفر از کمترین امتیاز شروع می‌شود. WITHSCORES امتیاز را کنار هر نام می‌آورد. ردیس آی فقط بازه بر اساس رتبه می‌پذیرد. برای ترتیب نزولی از ZREVRANGE استفاده کنید.",
    "تبدأ الرتبة 0 بأدنى درجة. يضيف WITHSCORES النقاط لكل اسم. يقبل Redis Eye نطاقات الرتب فقط. للترتيب التنازلي استخدم ZREVRANGE.",
  ],
  ZREVRANGE: [
    "sorted",
    "1.2.0",
    '["player:73", "84", "player:42", "59"]',
    "The first player leads with 84 points. Redis 6.2 deprecated this form in favor of ZRANGE with REV. Redis Eye still uses ZREVRANGE for descending ranks.",
    "بازیکن اول با ۸۴ امتیاز پیشتاز است. از ردیس ۶٫۲ این دستور قدیمی شده و ZRANGE با گزینهٔ REV جایگزین آن است. در ردیس آی برای ترتیب نزولی همچنان از ZREVRANGE استفاده کنید.",
    "يتصدر اللاعب الأول بـ84 نقطة. منذ Redis 6.2 يُفضّل استخدام ZRANGE مع REV بدل الصيغة القديمة. لا يزال Redis Eye يستخدم ZREVRANGE للترتيب التنازلي.",
  ],
  XLEN: [
    "streams",
    "5.0.0",
    "1",
    "One entry remains in the stream. Trimming can lower the count even as new events arrive. A missing stream returns 0. Inspect recent entries with XREVRANGE.",
    "یک رویداد در جریان مانده است. حذف رویدادهای قدیمی می‌تواند حتی با ورود رویداد تازه تعداد را کم کند. برای جریان ناموجود پاسخ صفر است. تازه‌ترین‌ها را با XREVRANGE ببینید.",
    "بقي سجل واحد في التدفق. قد يقل العدد عند اقتطاع السجلات القديمة حتى مع وصول أحداث جديدة. يعيد التدفق الغائب 0. لقراءة الأحدث استخدم XREVRANGE.",
  ],
  XRANGE: [
    "streams",
    "5.0.0",
    '[["1725536640211-0", ["action", "checkout", "cart", "42"]]]',
    "Read up to ten entries from the lowest ID. Each entry contains its ID and field-value pairs. On Redis 6.2+, prefix the last ID with ( as the next exclusive start.",
    "تا ده ورودی از کوچک‌ترین شناسه بخوانید. هر ورودی یک شناسه و جفت‌های فیلد و مقدار دارد. در ردیس ۶٫۲ به بعد، برای ادامه بدون تکرار، پیش از آخرین شناسه در ابتدای بازه علامت ‎(‎ بگذارید.",
    "اقرأ حتى عشرة سجلات من أصغر معرّف. يضم كل سجل معرّفًا وأزواج حقول وقيم. منذ Redis 6.2 ضع ‎(‎ قبل آخر معرّف عند بدء النطاق التالي لاستبعاده.",
  ],
  XREVRANGE: [
    "streams",
    "5.0.0",
    '[["1725536640211-0", ["action", "checkout", "cart", "42"]]]',
    "Put the upper bound first. The plus and minus signs cover the full stream from newest to oldest. COUNT 1 gives just the latest entry without consuming it.",
    "ابتدا کران بالاتر را بنویسید. علامت‌های مثبت و منفی کل جریان را از جدید به قدیم پوشش می‌دهند. با COUNT 1 فقط آخرین ورودی را بدون مصرف آن بخوانید.",
    "ضع الحد الأعلى أولًا. تغطي علامتا الجمع والطرح التدفق من الأحدث إلى الأقدم. يعيد COUNT 1 أحدث سجل فقط دون استهلاكه.",
  ],
  GEOPOS: [
    "geo",
    "3.2.0",
    "[[13.36139, 38.11556], [15.08727, 37.50267]]",
    "Each pair lists longitude first and latitude second, in degrees. Missing members leave nil in their position. Redis Eye accepts up to 16 locations per query.",
    "هر جفت به ترتیب طول و عرض جغرافیایی را به درجه نشان می‌دهد. جای عضو ناموجود nil می‌آید. در ردیس آی هر بار تا ۱۶ مکان را بررسی کنید.",
    "يأتي خط الطول أولًا ثم خط العرض بالدرجات. يبقى nil مكان العضو الغائب. يقبل Redis Eye حتى 16 موقعًا لكل طلب.",
  ],
  GEODIST: [
    "geo",
    "3.2.0",
    "166.2742",
    "The result is the approximate surface distance in kilometers. Omit the unit for meters, or choose m, km, ft or mi. If either location is missing the reply is nil.",
    "فاصلهٔ تقریبی روی سطح زمین به کیلومتر است. واحد پیش‌فرض متر است و می‌توانید m، km، ft یا mi را انتخاب کنید. اگر یکی از دو مکان موجود نباشد، پاسخ nil است.",
    "النتيجة هي المسافة التقريبية على سطح الأرض بالكيلومترات. الوحدة الافتراضية المتر. اختر m أو km أو ft أو mi. إذا غاب أحد الموقعين فالنتيجة nil.",
  ],
};

const objects = commands
  .find((c) => c.name === "OBJECT")
  .usage.split(" ")[1]
  .split("|");
export const reference = commands.flatMap((c) => {
  const names =
    c.name === "OBJECT"
      ? objects.map((s) => "OBJECT " + s)
      : [c.name === "MEMORY" ? "MEMORY USAGE" : c.name];
  return names.map((name) => {
    const [group, since, result, en, fa, ar, labels] = notes[name];
    const slug = name.toLowerCase().replaceAll(" ", "-");
    const description = labels
      ? { en: labels[0], fa: labels[1], ar: labels[2] }
      : c.description;
    return {
      name,
      slug,
      group,
      description,
      since,
      result,
      explanation: { en, fa, ar },
      usage: c.name === "OBJECT" ? name + " key" : c.usage,
      example: c.name === "OBJECT" ? name + " cart:42" : c.example,
      source: "https://redis.io/docs/latest/commands/" + slug + "/",
    };
  });
});
