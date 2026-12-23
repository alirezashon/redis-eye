const meta = {
  en: [
    "Redis explorer and command console for Node.js",
    "Install Redis Eye, configure the local CLI, sign in to your Redis dashboard and verify the connection with PING. Includes PowerShell and Bash examples.",
    "Mount Redis Eye inside a Node.js or Next.js admin panel. Reuse session checks, configure Redis profiles, use TLS and set a key prefix.",
    "Configure Redis Eye write permissions, expiry checks and audit events. Learn about read limits and troubleshoot Redis connection errors.",
    "Search the Redis Eye read-only console reference. Find supported Redis commands, accepted arguments and examples for strings, hashes, sets and streams.",
  ],
  fa: [
    "مرورگر کلیدها و کنسول ردیس برای Node.js",
    "راهنمای نصب و اجرای ردیس آی در ویندوز و لینوکس، اتصال به ردیس، انتخاب فارسی و فعال کردن فونت تنها در داشبورد.",
    "داشبورد ردیس آی را به پنل Node.js یا Next.js وصل کنید. نمونهٔ بررسی نشست کاربر، تعریف چند اتصال، پیشوند کلیدها و تنظیم TLS.",
    "راهنمای مجوز ویرایش، انقضای کلیدها، ثبت رویدادها، محدودیت‌های خواندن و رفع خطاهای اتصال به ردیس.",
    "دستورهای مجاز کنسول ردیس آی را با توضیح فارسی، آرگومان‌ها و مثال‌های اجرا برای رشته‌ها، هش‌ها، مجموعه‌ها و جریان‌ها جست‌وجو کنید.",
  ],
  ar: [
    "متصفح مفاتيح Redis ووحدة أوامر لتطبيقات Node.js",
    "ثبّت Redis Eye وشغّل اللوحة محليًا على ويندوز أو لينكس. تعرّف على طريقة الاتصال واختيار العربية وتفعيل خط تنها.",
    "ادمج لوحة Redis Eye في تطبيق Node.js أو Next.js مع التحقق من الجلسات وملفات الاتصال المتعددة وإعدادات TLS وبادئات المفاتيح.",
    "دليل صلاحيات التعديل وانتهاء صلاحية المفاتيح وسجل الأحداث وحدود القراءة واستكشاف أخطاء الاتصال بخادم Redis.",
    "ابحث في أوامر القراءة المتاحة في Redis Eye مع شرح بالعربية وصيغة كل أمر وأمثلة على السلاسل والحقول والمجموعات والتدفقات.",
  ],
};
const notes = {
  en: [
    "Browse key types and filter the sample store by expiry.",
    "Open cart:42 to check its JSON value and 30-minute TTL.",
    "Review memory, latency and hit rate together.",
    "Read name and locale from a hash using HMGET.",
  ],
  fa: [
    "مرور انواع کلید و فیلتر زمان انقضا در فروشگاه نمونه",
    "نمایش مقدار JSON و زمان انقضای ۳۰ دقیقه‌ای سبد خرید",
    "بررسی مصرف حافظه، تأخیر و نرخ موفقیت کش",
    "خواندن نام و زبان کاربر از یک هش با دستور HMGET",
  ],
  ar: [
    "تصفح أنواع المفاتيح وتصفيتها حسب مدة الصلاحية في المتجر التجريبي",
    "فحص قيمة JSON ومدة صلاحية السلة البالغة 30 دقيقة",
    "عرض الذاكرة وزمن الاستجابة ونسبة إصابات الذاكرة المؤقتة",
    "قراءة الاسم واللغة من حقلين باستخدام HMGET",
  ],
};
export function screenshot(language, base, index) {
  const src =
    base +
    "screens/" +
    ["explorer", "inspect", "overview", "console"][index] +
    ".png";
  const alt = notes[language][index];
  return `<figure><a href="${src}"><img src="${src}" width="1440" height="930" loading="lazy" alt="${alt}"></a><figcaption>${alt}</figcaption></figure>`;
}
export function metadata({
  language,
  t,
  index,
  url,
  path,
  pkg,
  repo,
  defaultUrl,
  entry,
}) {
  const docs = index >= 0;
  const titles = {
    en: [
      "Install Redis Eye for Node.js",
      "Integrate Redis Eye with Node.js and Next.js",
      "Redis troubleshooting and access controls",
      "Redis CLI commands with examples and results",
    ],
    fa: [
      "نصب و راه‌اندازی ردیس آی در Node.js",
      "اتصال ردیس آی به Node.js و Next.js",
      "عیب‌یابی ردیس و مدیریت دسترسی",
      "مرجع فارسی دستورهای Redis CLI با مثال و خروجی",
    ],
    ar: [
      "تثبيت Redis Eye في Node.js",
      "دمج Redis Eye مع Node.js وNext.js",
      "تشخيص مشكلات Redis وضبط الصلاحيات",
      "دليل أوامر Redis CLI مع أمثلة ونتائج",
    ],
  };
  const purpose = entry?.description[language];
  const title = entry
    ? `Redis ${entry.name} · ${purpose} | Redis Eye`
    : docs
      ? titles[language][index] + (index < 2 ? "" : " · Redis Eye")
      : "Redis Eye · " + meta[language][0];
  const description = entry
    ? {
        en: `${purpose} with Redis ${entry.name}. Try ${entry.example} in Redis Eye, compare the redis-cli example and interpret the reply.`,
        fa: `دستور ${entry.name} در ردیس برای ${purpose}. مثال ${entry.example} در ردیس آی، اجرای آن در Redis CLI و توضیح خروجی.`,
        ar: `أمر ${entry.name} في Redis من أجل ${purpose}. جرّب ${entry.example} في Redis Eye وقارن مع مثال Redis CLI واقرأ شرح النتيجة.`,
      }[language]
    : docs
      ? meta[language][index + 1]
      : t.summary;
  const image =
    url +
    "screens/" +
    (docs ? (index === 3 ? "console" : "inspect") : "social") +
    ".png";
  const product = {
    "@type": "SoftwareApplication",
    "@id": url + "#app",
    name: "Redis Eye",
    operatingSystem: "Windows, Linux, macOS",
    applicationCategory: "DeveloperApplication",
    softwareVersion: pkg.version,
    softwareRequirements: "Node.js 22.17+ and Redis",
    url,
    downloadUrl: "https://www.npmjs.com/package/" + pkg.name,
    sameAs: repo,
    screenshot: url + "screens/inspect.png",
    inLanguage: ["en", "fa", "ar"],
  };
  const here = url + path;
  const home = url + (language === "en" ? "" : language + "/");
  const crumbs = [{ name: "Redis Eye", item: home }];
  if (docs) crumbs.push({ name: t.guides, item: home + "docs/" });
  if (index > 0)
    crumbs.push({
      name: t.sections[index],
      item: entry ? home + "docs/commands/" : here,
    });
  if (entry) crumbs.push({ name: entry.name, item: here });
  const page = {
    "@type": docs ? "TechArticle" : "WebPage",
    name: title,
    headline: title,
    description,
    image,
    inLanguage: language,
    url: here,
    about: entry
      ? [
          { "@id": url + "#app" },
          {
            "@type": "Thing",
            name: "Redis " + entry.name,
            sameAs: entry.source,
          },
        ]
      : { "@id": url + "#app" },
    ...(entry ? { citation: entry.source, articleSection: t.sections[3] } : {}),
  };
  const graph = [page, product];
  if (docs)
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map((c, i) => ({
        "@type": "ListItem",
        position: i + 1,
        ...c,
      })),
    });
  return `<title>${title}</title><meta name="description" content="${description}">
 <meta name="robots" content="index,follow,max-image-preview:large">
 <link rel="alternate" hreflang="x-default" href="${defaultUrl}">
 <link rel="sitemap" type="application/xml" href="${url}sitemap.xml">
 <meta property="og:site_name" content="Redis Eye"><meta property="og:type" content="${docs ? "article" : "website"}">
 <meta property="og:locale" content="${{ en: "en_US", fa: "fa_IR", ar: "ar_SA" }[language]}">
 <meta property="og:title" content="${title}"><meta property="og:description" content="${description}">
 <meta property="og:url" content="${here}"><meta property="og:image" content="${image}"><meta property="og:image:alt" content="${title}">
 <meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${title}">
 <meta name="twitter:description" content="${description}"><meta name="twitter:image" content="${image}">
 <script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph })}</script>`;
}
