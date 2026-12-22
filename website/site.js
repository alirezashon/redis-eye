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
  search.oninput = () => {
    const q = search.value.trim().toLowerCase();
    let count = 0;
    for (const row of document.querySelectorAll(".command")) {
      row.hidden = !row.textContent.toLowerCase().includes(q);
      if (!row.hidden) count++;
    }
    document.querySelector("#empty").hidden = count > 0;
  };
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
