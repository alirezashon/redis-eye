import { metadata, screenshot } from "./seo.mjs";
import { readFileSync, writeFileSync, mkdirSync, cpSync } from "node:fs";
import { dirname } from "node:path";
import { marked } from "marked";
import { copy, languages } from "./copy.mjs";
import { commands } from "../dist/commands.mjs";

const read = (file) => readFileSync(file, "utf8");
const pkg = JSON.parse(read("package.json"));
const url = pkg.homepage;
const repo = "https://github.com/alirezashon/redis-eye";
const out = "website/out/";
const save = (path, text) => {
  mkdirSync(dirname(out + path), { recursive: true });
  writeFileSync(out + path, text);
};
const asset = (from, to) => cpSync(from, out + to, { recursive: true });
const escape = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const inline = (s) =>
  s.replace(
    /TTL cart:42|cart:\*|cart:42|PING|JSON|Redis Eye|Node\.js/g,
    '<bdi dir="ltr">$&</bdi>',
  );
const folder = (l) => (l === "en" ? "" : l + "/");
const install = pkg.name;
const icons = {
  globe:
    '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  next: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  external: '<path d="M6 18 18 6M7 6h11v11"/>',
  play: '<path d="m6 4 13 8-13 8Z"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2.5"/><path d="M15 5v-.5A1.5 1.5 0 0 0 13.5 3h-9A1.5 1.5 0 0 0 3 4.5v10A1.5 1.5 0 0 0 4.5 16H5"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  terminal: '<path d="m4 6 6 6-6 6m8 0h8"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  mouse: '<rect x="5" y="1" width="14" height="22" rx="7"/><path d="M12 6v4"/>',
  git: '<path stroke="none" fill="currentColor" d="M12 .8a11.4 11.4 0 0 0-3.6 22.2c.6.1.8-.3.8-.6v-2.1c-3.2.7-3.9-1.4-3.9-1.4-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.7-1.5-2.5-.3-5.2-1.3-5.2-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11.2 11.2 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.7.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.2 5.7.4.3.8 1 .8 2.1v3.1c0 .3.2.7.8.6A11.4 11.4 0 0 0 12 .8Z"/>',
};
const icon = (id) =>
  `<svg class="i-${id}" viewBox="0 0 24 24" aria-hidden="true">${icons[id]}</svg>`;
for (const file of [
  "eye.js",
  "site.js",
  "style.css",
  "logo.svg",
  "google4b703fcf2759de91.html",
  "fonts",
  "screens",
])
  asset("website/" + file, file);
asset("ui/fonts", "fonts");
for (const name of ["app", "commands", "insights", "i18n"])
  asset("dist/" + name + ".mjs", "demo/" + name + ".mjs");
asset("ui/style.css", "demo/style.css");
asset("ui/fonts", "demo/fonts");
asset("website/demo.mjs", "demo/rpc.mjs");
const topics = ["start", "integration", "operations", "commands"];
const route = (i) =>
  i < 0 ? "" : i === 0 ? "docs/" : "docs/" + topics[i] + "/";
const sitemap = [];
for (const [language, t] of Object.entries(copy)) {
  const localized = folder(language);
  const rtl = language !== "en";
  const html = read("ui/index.html")
    .replaceAll("__LOCALE__", language)
    .replaceAll("__ROOT__", localized ? "../../demo" : "../demo")
    .replaceAll("__RTL_FONT__", "tanha")
    .replace(
      "<head>",
      '<head><meta name="robots" content="noindex"><meta http-equiv="Content-Security-Policy" content="connect-src \'none\'">',
    );
  save(localized + "play/index.html", html);
  function page(index, body) {
    const docs = index >= 0;
    const path = localized + route(index);
    const base = "../".repeat(path.split("/").length - 1) || "./";
    const home = base + localized;
    const head = metadata({
      language,
      t,
      index,
      url,
      path,
      pkg,
      repo,
      defaultUrl: url + route(index),
    });
    const brand = `<a class="brand" dir="ltr" href="${home}"><img src="${base}logo.svg" alt="" width="42" height="34">Redis Eye</a>`;
    const link = (id, label) =>
      `<a ${docs ? "" : "data-track"} href="${docs ? home : ""}#${id}">${label}</a>`;
    sitemap.push(url + path);
    save(
      path + "index.html",
      `<!doctype html>
<html lang="${language}" dir="${rtl ? "rtl" : "ltr"}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
${head}<meta name="theme-color" content="#090910">
<link rel="canonical" href="${url + path}">${Object.keys(copy)
        .map(
          (l) =>
            `<link rel="alternate" hreflang="${l}" href="${url + folder(l) + route(index)}">`,
        )
        .join("")}
<link rel="icon" href="${base}logo.svg"><link rel="stylesheet" href="${base}style.css">
<script src="${base}site.js" type="module"></script>${docs ? "" : `<script src="${base}eye.js" type="module"></script>`}</head>
<body><a class="skip" href="#main">${t.skip}</a>
<header><div class="wrap top">${brand}
<nav id="navigation" class="navigation">${link("overview", t.overview)}${link("features", t.features)}${link("playground", t.demo)}<a href="${home}docs/" class="${docs ? "active" : ""}">${t.docs}</a></nav>
<div class="tools"><details class="languages"><summary aria-label="${t.language}">${icon("globe")} ${language.toUpperCase()} ${icon("down")}</summary>
<div>${Object.entries(languages)
        .map(
          ([l, name]) =>
            `<a lang="${l}" href="${base + folder(l) + route(index)}" ${l === language ? 'aria-current="page"' : ""}>${name}</a>`,
        )
        .join("")}</div></details>
<a href="${repo}" class="git" aria-label="GitHub">${icon("git")}<span>GitHub</span> ${icon("external")}</a>
<button type="button" aria-expanded="false" aria-controls="navigation" aria-label="${t.menu}" class="toggle">${icon("menu")}</button></div>
</div></header>
<main id="main">${body}</main>
<footer class="wrap">${brand}<a href="${repo}">${t.repo}</a><a href="https://www.npmjs.com/package/${pkg.name}">npm</a><a href="${home}docs/">${t.guides}</a><a href="https://alirezashon.github.io/money-tour/">Money Tour ${icon("external")}</a></footer>
<template id="copy-template"><button class="copy" aria-label="${t.copy}" title="${t.copy}">${icon("copy")}${icon("check")}<span role="status">${t.copied}</span></button></template>
</body></html>`,
    );
  }
  const steps = ["SCAN 0 MATCH cart:*", "GET cart:42", "TTL cart:42"];
  const info = [
    "cart:12 · cart:42 · cart:73",
    '{ "items": 3, "total": 84 }',
    "1,800 s",
  ];
  page(
    -1,
    `<div class="story wrap" id="overview">
 <div class="sky" aria-hidden="true"><div class="art" dir="ltr" data-scene="-1"><canvas width="1560" height="1100" id="optic"></canvas>${info.map((v, i) => `<div class="readout" data-i="${i}"><span>${steps[i]}</span><strong>${v}</strong></div>`).join("")}</div></div>
 <div class="hero"><div class="intro">
 <div class="version" dir="ltr"><span>v${pkg.version}</span>Node.js 22.17+</div>
 <h1 dir="ltr">Redis Eye</h1>
 <p>${inline(t.summary)}</p></div>
 <div class="actions"><pre class="install" dir="ltr">${icon("terminal")}<code><em>npm i</em> ${install}</code></pre>
 <div class="buttons"><a class="button primary" href="docs/">${t.start}${icon("next")}</a><a class="button" href="#playground">${icon("play")}${t.try}</a></div></div>
 <a class="scroll" href="#features">${icon("mouse")}${t.scroll}${icon("down")}</a></div>
 <section id="features">${t.chapters.map(([title, text], i) => `<article class="scene"><div><code dir="ltr">${icon("terminal")} ${steps[i]}</code><h2>${title}</h2><p>${inline(text)}</p></div></article>`).join("")}</section></div>
 <section class="wrap demo" id="playground"><div><div><h2>${t.demoTitle}</h2><p>${inline(t.demoText)}</p></div><a class="button" href="play/" target="_blank" rel="noopener">${t.expand} ${icon("external")}</a></div>
 <iframe src="play/" loading="lazy" title="${t.demoTitle}"></iframe></section>
 <section class="wrap fin"><h2>${t.help}</h2><p>${inline(t.route)}</p><a class="button primary" href="docs/">${t.start}${icon("next")}</a></section>`,
  );
  for (let i = 0; i < topics.length; i++) {
    const r = i ? "../" : "./";
    const docLink = (n) => r + route(n).slice(5);
    let content =
      i === 3
        ? `<h1>${t.sections[i]}</h1><input id="search" type="search" aria-label="${t.search}" placeholder="${t.search} · ${commands.length}"><p hidden id="empty">${t.none}</p>
    ${commands.map((c) => `<section class="command"><h3 dir="ltr">${escape(c.usage)}</h3><p>${c.description[language]}</p><pre><code>${escape(c.example)}</code></pre></section>`).join("")}`
        : marked.parse(
            read(
              "docs/" + topics[i] + (rtl ? "." + language : "") + ".md",
            ).replaceAll("npm i @alirezashon/redis-eye", "npm i " + install),
          );
    const picture = (n) => screenshot(language, basePath, n);
    const basePath = "../".repeat((localized + route(i)).split("/").length - 1);
    if (i === 0) {
      content = content.replace("</p>", "</p>" + picture(1));
      content += picture(0);
    }
    if (i === 1) content += picture(0);
    if (i === 2) content = content.replace("</p>", "</p>" + picture(2));
    if (i === 3) content = content.replace("</h1>", "</h1>" + picture(3));
    page(
      i,
      `<div class="wrap docs"><aside><strong>${t.guides}</strong>${t.sections.map((s, n) => `<a href="${docLink(n)}" ${i === n ? 'aria-current="page"' : ""}>${s}</a>`).join("")}</aside>
   <article>${content}${i < 3 ? `<a class="button next" href="${docLink(i + 1)}">${t.sections[i + 1]} ${icon("next")}</a>` : ""}</article></div>`,
    );
  }
}
save(
  "sitemap.xml",
  '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    sitemap.map((p) => "<url><loc>" + p + "</loc></url>").join("") +
    "</urlset>",
);
save(".nojekyll", "");
