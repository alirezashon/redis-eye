const lang = document.querySelector(".languages");
const menu = document.querySelector(".navigation");
const toggle = document.querySelector(".toggle");
function closeMenu() {
  toggle.setAttribute("aria-expanded", "false");
  menu.classList.remove("open");
}
toggle.onclick = () => {
  toggle.setAttribute("aria-expanded", String(menu.classList.toggle("open")));
  lang.open = false;
};
document.addEventListener("click", (e) => {
  if (!lang.contains(e.target)) lang.open = false;
  if (!toggle.contains(e.target)) closeMenu();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (lang.open) {
      lang.open = false;
      lang.querySelector("summary").focus();
    }
    if (menu.classList.contains("open")) {
      closeMenu();
      toggle.focus();
    }
  }
});
for (const link of lang.querySelectorAll("a")) {
  link.hash = location.hash;
  addEventListener("hashchange", () => (link.hash = location.hash));
}
for (const pre of document.querySelectorAll("pre")) {
  const button = document
    .getElementById("copy-template")
    .content.firstElementChild.cloneNode(true);
  const code = pre.querySelector("code");
  let timer;
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(code.innerText.trim());
      button.classList.add("done");
      clearTimeout(timer);
      timer = setTimeout(() => button.classList.remove("done"), 1750);
    } catch {
      const r = document.createRange();
      r.selectNodeContents(code);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
    }
  };
  pre.append(button);
}
const search = document.querySelector("#search");
if (search) {
  const filters = [...document.querySelectorAll("[data-filter]")];
  const families = [...document.querySelectorAll(".family")];
  const status = document.querySelector("#matches");
  const rows = [...document.querySelectorAll(".command")];
  const normalize = (s) =>
    s
      .toLowerCase()
      .replaceAll("ي", "ی")
      .replaceAll("ك", "ک")
      .replace(/\u200c/g, " ");
  const entries = rows.map((row) => [
    row,
    normalize(row.textContent + " " + row.dataset.search),
  ]);
  function update() {
    const active = filters.find((f) => f.hash === location.hash) ?? filters[0];
    const group = active.dataset.filter;
    const query = normalize(search.value.trim());
    const terms = query.split(/\s+/);
    for (const f of filters) {
      if (f === active) f.setAttribute("aria-current", "true");
      else f.removeAttribute("aria-current");
    }
    let count = 0;
    for (const [row, text] of entries) {
      row.hidden =
        (group !== "all" && row.parentElement.id !== group) ||
        !terms.every((word) => text.includes(word));
      if (!row.hidden) count++;
    }
    for (const section of families) {
      const size = section.querySelectorAll(".command:not([hidden])").length;
      section.hidden = !size;
      section.querySelector("small").textContent = size;
    }
    document.querySelector("#empty").hidden = count !== 0;
    status.hidden = group === "all" && !query;
    status.querySelector("span").textContent =
      active.dataset.label + " · " + count + " / " + rows.length;
  }
  search.oninput = update;
  const setGroup = (hash) => {
    history.replaceState(null, "", location.pathname + location.search + hash);
    lang.querySelectorAll("a").forEach((l) => (l.hash = hash));
    update();
    if (search.getBoundingClientRect().top < 100)
      search.scrollIntoView({ block: "center" });
  };
  for (const f of filters)
    f.addEventListener("click", (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      setGroup(f.hash === "#all" ? "" : f.hash);
    });
  status.querySelector("button").onclick = () => {
    search.value = "";
    setGroup("");
    search.focus();
  };
  addEventListener("keydown", (e) => {
    if (
      e.key === "/" &&
      document.activeElement !== search &&
      !e.altKey &&
      !e.ctrlKey &&
      !e.metaKey
    ) {
      e.preventDefault();
      search.focus();
      search.select();
    } else if (e.target === search && e.key === "Enter" && !e.isComposing) {
      const visible = rows.filter((row) => !row.hidden);
      const exact = visible.find(
        (row) => normalize(row.dataset.name) === normalize(search.value.trim()),
      );
      (exact ?? visible[0])?.click();
    }
  });
  addEventListener("hashchange", update);
  addEventListener("pageshow", update);
  update();
}
const anchors = document.querySelectorAll("[data-track]");
if (anchors.length) {
  const sections = Array.from(anchors, (link) =>
    document.querySelector(link.hash),
  );
  const highlight = () => {
    const current = sections.findLastIndex(
      (el) => el.getBoundingClientRect().top < innerHeight * 0.4,
    );
    anchors.forEach((link, i) =>
      link.classList.toggle("active", i === Math.max(0, current)),
    );
  };
  addEventListener("scroll", highlight, { passive: true });
  highlight();
}
