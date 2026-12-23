import { readFileSync } from "node:fs";
import { marked } from "marked";
import { planCommand } from "../dist/commands.mjs";
import { screenshot } from "./seo.mjs";
import { groups, reference, cliUrl } from "./reference.mjs";

export const topics = ["start", "integration", "operations", "commands"];
export const route = (i) =>
  i < 0 ? "" : i === 0 ? "docs/" : "docs/" + topics[i] + "/";
const byGroup = Object.entries(groups).map(([id, labels]) => ({
  id,
  labels,
  items: reference.filter((c) => c.group === id),
}));
const anchors = [
  ["install", "run", "connect", "inspect", "language"],
  ["handler", "routing", "profiles"],
  ["search", "diagnose", "edits", "limits", "troubleshooting"],
];
const languages = {
  sh: "Shell",
  text: "Redis Eye",
  powershell: "PowerShell",
  bash: "Bash",
  ts: "TypeScript",
  json: "JSON",
};
const symbols = {
  start: "M13 2 3 14h8l-1 8 11-13h-9z",
  integration: "m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18",
  operations:
    "M3 7h4m4 0h10M3 17h10m4 0h4 M7 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0",
  commands: "M3 5h18v14H3z M7 9l3 3-3 3m6 0h4",
  keys: "M9 14a6.5 6.5 0 1 1 3 2l-2 2H8v3H3v-4l5-5M16 7h.1",
  server: "M3 4h18v6H3z M3 14h18v6H3zM6 7h1m-1 10h1",
  strings: "M4 7V4h16v3m-8-3v16m-4 0h8",
  hashes: "M10 3 6 21M18 3l-4 18M4 9h17M3 15h17",
  lists: "M4 6h1m-1 6h1m-1 6h1M9 6h12M9 12h12M9 18h12",
  sets: "M2 12a6 6 0 1 0 12 0 6 6 0 1 0-12 0M10 12a6 6 0 1 0 12 0 6 6 0 1 0-12 0",
  sorted: "M3 5h11M3 10h8M3 15h5m10-9v14m-4-4 4 4 4-4",
  streams: "M2 12h5l3-9 4 18 3-9h5",
  geo: "M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0M9 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  search: "M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0M15 15l6 6",
  all: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
};
const glyph = (name) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${symbols[name]}"/></svg>`;

export function renderDocs({ language, t, page, pkg, npm, icon, escape }) {
  const local = language !== "en";
  const pick = (...args) => args[{ en: 0, fa: 1, ar: 2 }[language]];
  const art = (base) =>
    `<img class="stack" alt="" src="${base}stack.svg" width="330" height="210">`;
  const npmLink = `<a class="resource" href="${npm}" dir="ltr">${icon("npm")} Redis Eye v${pkg.version} ${icon("external")}</a>`;
  const guide = `<a class="resource" href="${cliUrl}" dir="ltr">${icon("terminal")} Redis CLI ${icon("external")}</a>`;
  const all = pick("All commands", "همهٔ دستورها", "كل الأوامر");
  const docsLink = (index, detail) =>
    "../".repeat((index > 0 ? 1 : 0) + (detail ? 1 : 0)) || "./";
  const family = (id) => pick(...groups[id]);
  const nav = (i, detail, more) => {
    const root = docsLink(i, detail);
    return `<aside><strong>${t.guides}</strong>
     <nav class="guides">${t.sections.map((label, n) => `<a href="${root + route(n).slice(5)}" ${i === n ? 'aria-current="' + (detail ? "location" : "page") + '"' : ""}>${glyph(topics[n])}${label}</a>`).join("")}</nav>
     ${more}<div class="resources">${npmLink}${guide}</div></aside>`;
  };
  const shell = (i, body, links, entry) =>
    page(
      i,
      `<div class="wrap docs ${i === 3 && !entry ? "catalog" : ""}">${nav(i, entry, links)}<article>${body}</article></div>`,
      entry,
    );
  const commandLink = (cmd, prefix) =>
    `<a class="text-link" href="${prefix + cmd.slug}/"><code>${cmd.name}</code></a>`;
  const connections = (text, prefix) =>
    text.replace(
      /\b(?:OBJECT (?:FREQ|ENCODING|REFCOUNT|IDLETIME)|[A-Z]{3,})\b/g,
      (name) => {
        const command = reference.find((c) => c.name === name);
        return command ? commandLink(command, prefix) : name;
      },
    );
  const bar = (label, code) =>
    `<div class="snippet"><div dir="ltr">${icon("terminal")} ${label}</div><pre dir="ltr"><code>${code}</code></pre></div>`;

  for (let i = 0; i < 3; i++) {
    const root = docsLink(i, false);
    const base = root + "../" + (local ? "../" : "");
    const pic = (n) => screenshot(language, base, n);
    const outline = [];
    let content = marked
      .parse(
        readFileSync(
          "docs/" + topics[i] + (local ? "." + language : "") + ".md",
          "utf8",
        ),
      )
      .replace(/<code>([A-Z]+)<\/code>/g, (whole, name) => {
        const cmd = reference.find((c) => c.name === name);
        return cmd ? commandLink(cmd, root + "commands/") : whole;
      })
      .replace(
        /<pre><code class="language-(\w+)">([\s\S]*?)<\/code><\/pre>/g,
        (_, lang, code) =>
          lang === "text"
            ? `<div class="console-lines">${code
                .trimEnd()
                .split("\n")
                .map((line) => bar(languages.text, line))
                .join("")}</div>`
            : bar(languages[lang] ?? lang, code.trimEnd()),
      )
      .replace(/<h2>(.*?)<\/h2>/g, (_, title) => {
        const id = anchors[i][outline.length];
        if (!id) throw new Error(`Missing section anchor for ${title}`);
        outline.push(`<a href="#${id}" data-track>${title}</a>`);
        return `<h2 id="${id}"><a href="#${id}">${title}</a></h2>`;
      });
    const first = content.indexOf("</p>") + 4;
    content =
      `<div class="doc-intro"><div><div class="eyebrow">${glyph(topics[i])} ${t.guides}</div>${content.slice(0, first)}</div>${art(base)}</div>` +
      content.slice(first);
    if (i === 0) {
      content = content
        .replace("</pre></div>", "</pre></div>" + npmLink)
        .replace('<h2 id="language">', pic(1) + '<h2 id="language">');
    } else if (i === 1) content += pic(0);
    else
      content = content.replace('<h2 id="edits">', pic(2) + '<h2 id="edits">');
    const toc = `<nav class="toc"><strong>${pick("On this page", "در این صفحه", "في هذه الصفحة")}</strong>${outline.join("")}</nav>`;
    const next = `<div class="doc-next"><a href="${root + route(i + 1).slice(5)}">${t.sections[i + 1]} ${icon("next")}</a>${i < 2 ? `<a href="${root}commands/">${icon("terminal")} ${t.sections[3]}</a>` : ""}</div>`;
    shell(i, content + next, toc);
  }
  const filter = (id, label, count) =>
    `<a href="#${id}" data-filter="${id}" data-label="${label}">${glyph(id)}${label}<small>${count}</small></a>`;
  const menu = `<nav class="families"><strong>${pick("Browse by group", "گروه‌های دستور", "مجموعات الأوامر")}</strong>
    ${filter("all", all, reference.length)}
    ${byGroup.map(({ id, items }) => filter(id, family(id), items.length)).join("")}</nav>`;
  const row = (c, prefix = "") =>
    `<a class="command" data-name="${c.name}" data-search="${escape("redis redis-cli ردیس " + c.example + " " + c.usage + " " + c.description.en + " " + family(c.group) + " " + c.group)}" href="${prefix + c.slug}/"><code>${c.name}</code><span>${c.description[language]}</span>${icon("next")}</a>`;
  const heading = pick(
    "Redis CLI commands",
    "دستورهای Redis CLI",
    "أوامر Redis CLI",
  );
  const intro = pick(
    "Explore the read-only commands supported by Redis Eye. Compare syntax, copy examples and make sense of each reply.",
    "دستورهای فقط‌خواندنی ردیس آی را مرور کنید. برای هر دستور، شیوهٔ اجرا در ترمینال و کنسول، مثال و معنی پاسخ را ببینید.",
    "تصفّح أوامر القراءة التي يدعمها Redis Eye. قارن الصيغة في الطرفية ووحدة الأوامر وانسخ الأمثلة وافهم كل نتيجة.",
  );
  const popular = ["ttl", "get", "ping", "hget", "xrange"];
  const list = byGroup
    .map(
      ({ id, items }) =>
        `<section class="family" id="${id}"><h2>${glyph(id)} ${family(id)} <small>${items.length}</small></h2>${items.map((c) => row(c)).join("")}</section>`,
    )
    .join("");
  shell(
    3,
    `<div class="doc-intro" id="all"><div><div class="eyebrow">${glyph("commands")} ${t.sections[3]}</div><h1>${heading}</h1><p>${intro}</p></div>${art(local ? "../../../" : "../../")}</div>
    <div class="finder"><label>${glyph("search")}<input id="search" type="search" autocomplete="off" spellcheck="false" aria-label="${t.search}" placeholder="${t.search} · TTL, GET…" aria-keyshortcuts="/"><kbd>/</kbd></label>
    <div class="quick">${pick("Popular", "پرکاربرد", "الأكثر شيوعًا")} ${popular.map((slug) => `<a href="${slug}/" dir="ltr">${slug.toUpperCase()}</a>`).join("")}</div></div>
    <div id="matches" role="status" hidden><span></span><button>${pick("Clear filters", "پاک کردن فیلترها", "مسح المرشحات")}</button></div>
    <p hidden id="empty">${t.none}</p>${list}
    <h2>${pick("Using the Redis Eye console", "کار با کنسول ردیس آی", "استخدام وحدة أوامر Redis Eye")}</h2>
    <p>${pick(
      "Enter one command at a time without the redis-cli prefix. Press Tab to complete an example, then Enter to run it. The console only accepts the forms listed here.",
      "دستورها را یکی‌یکی و بدون عبارت redis-cli وارد کنید. کلید Tab نمونه را کامل می‌کند و Enter آن را اجرا می‌کند. کنسول فقط شکل‌های این راهنما را می‌پذیرد.",
      "أدخل أمرًا واحدًا في كل مرة دون كتابة redis-cli. اضغط Tab لإكمال المثال ثم Enter لتنفيذه. تقبل الوحدة الصيغ الموضحة هنا فقط.",
    )}</p>${guide}${screenshot(language, local ? "../../../" : "../../", 3)}`,
    menu,
  );

  for (const c of reference) {
    const { args, keyIndex } = planCommand(c.example);
    const group = byGroup.find((g) => g.id === c.group);
    const nearby = group.items.filter((x) => x !== c);
    const choices = `<nav class="toc siblings"><strong>${family(c.group)}</strong>${group.items.map((x) => `<a dir="ltr" href="../${x.slug}/" ${x === c ? 'aria-current="page"' : ""}>${x.name}</a>`).join("")}</nav>`;
    const note =
      keyIndex == null
        ? pick(
            "Use the same connection and database in both tools. A profile's key prefix has no effect on this command.",
            "در هر دو ابزار از یک اتصال و پایگاه داده استفاده کنید. پیشوند کلیدهای پروفایل روی این دستور تأثیری ندارد.",
            "استخدم الاتصال وقاعدة البيانات نفسيهما في الأداتين. لا تؤثر بادئة المفاتيح في هذا الأمر.",
          )
        : pick(
            "With the profile prefix <code>store:</code>, Redis Eye adds it automatically. In the terminal, include it in the full key name.",
            "اگر پیشوند پروفایل <code>store:</code> باشد، ردیس آی آن را خودکار اضافه می‌کند. در ترمینال نام کامل کلید را همراه پیشوند بنویسید.",
            "إذا كانت بادئة الاتصال <code>store:</code> يضيفها Redis Eye تلقائيًا. في الطرفية اكتب الاسم الكامل للمفتاح مع البادئة.",
          );
    if (keyIndex != null) args[keyIndex] = "store:" + args[keyIndex];
    const shellExample = "redis-cli " + args.join(" ");
    let bounds = "";
    if (["LRANGE", "ZRANGE", "ZREVRANGE", "GETRANGE"].includes(c.name)) {
      const max = c.name === "GETRANGE" ? "4096" : "100";
      bounds = pick(
        `Use at most ${max} positions. Both offsets must be negative or both nonnegative, from -10000 to 10000.`,
        `حداکثر ${max} موقعیت انتخاب کنید. هر دو اندیس باید منفی یا هر دو نامنفی و در بازهٔ ‎-10000‎ تا ۱۰۰۰۰ باشند.`,
        `اختر حتى ${max} موضعًا. يجب أن يكون الفهرسان سالبين معًا أو غير سالبين معًا ضمن النطاق من ‎-10000‎ إلى 10000.`,
      );
    } else if (["XRANGE", "XREVRANGE"].includes(c.name)) {
      bounds = pick(
        "Redis Eye requires COUNT with a value from 1 to 100.",
        "در ردیس آی نوشتن COUNT با عدد ۱ تا ۱۰۰ الزامی است.",
        "يشترط Redis Eye كتابة COUNT مع عدد من 1 إلى 100.",
      );
    }
    const example = (label, value) =>
      bar(label, escape(value).replace(c.name, `<b>${c.name}</b>`));
    const html = `<nav class="crumb"><a href="../">${t.sections[3]}</a><span>/</span><a href="../#${c.group}">${family(c.group)}</a></nav>
    <div class="detail">
      <h1><bdi dir="ltr">${c.name}</bdi></h1>
      <p>${c.description[language]}</p>
      <div class="facts">${icon("check")} ${pick("Read only", "فقط خواندن", "للقراءة فقط")}<span>${pick("Since", "از نسخهٔ", "منذ")} <bdi dir="ltr">Redis ${c.since}</bdi></span></div>
    </div>
    <h2>${pick("Redis Eye syntax", "ساختار دستور در ردیس آی", "صيغة الأمر في Redis Eye")}</h2>
    <div class="syntax" dir="ltr"><code><b>${c.name}</b>${escape(c.usage.slice(c.name.length))}</code></div>
    ${bounds ? `<p>${bounds}</p>` : ""}
    <h2>${pick("Run the example", "اجرای نمونه", "تشغيل المثال")}</h2>
    <p>${note}</p>
    ${example("Redis CLI", shellExample)}${example("Redis Eye", c.example)}
    <section class="reply"><h2>${pick("Sample result", "نمونهٔ پاسخ", "مثال على النتيجة")}</h2><code dir="ltr">${escape(c.result)}</code><p>${connections(c.explanation[language], "../")}</p></section>
    <div class="sources"><a class="resource" href="${c.source}" dir="ltr">Redis Docs · ${c.name} ${icon("external")}</a>${guide}</div>
    <section class="family"><h2>${pick("Related commands", "دستورهای مرتبط", "أوامر ذات صلة")}</h2>${nearby
      .slice(0, 4)
      .map((x) => row(x, "../"))
      .join("")}</section>
    <div class="doc-next"><a href="../">${all} ${icon("next")}</a><a href="../../">${t.start}</a></div>`;
    shell(3, html, choices, c);
  }
}
