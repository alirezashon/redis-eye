// Native multi-page navigation stays in charge. Carry the blink across a
// same-tab document change, even when the destination is already cached.
const root = new URL(".", import.meta.url);
const key = "redis-eye:transition";
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const loader = document.createElement("div");
loader.className = "eye-loader";
loader.setAttribute("aria-hidden", "true");
loader.hidden = true;
loader.innerHTML = `<svg viewBox="0 0 200 120">
  <defs>
    <linearGradient id="lash" x2=".25" y2="1"><stop stop-color="#ffb489"/><stop offset=".5" stop-color="#ff6d6e"/><stop offset="1" stop-color="#b181ff"/></linearGradient>
    <radialGradient id="retina"><stop offset=".44" stop-color="#fff0b6"/><stop offset=".65" stop-color="#ff715b"/><stop offset=".9" stop-color="#ba5cb7"/><stop offset="1" stop-color="#7b56be"/></radialGradient>
    <clipPath id="opening"><path/></clipPath>
  </defs>
  <path class="halo" stroke="url(#lash)" stroke-width="2.6"/>
  <path class="lid" stroke="url(#lash)" stroke-width="5" fill="#100f21"/>
  <g clip-path="url(#opening)">
    <g class="iris">
      <circle r="31" fill="url(#retina)"/>
      <circle r="24" stroke="#ffb78c" stroke-dasharray="1 2.14" stroke-width="8" opacity=".5"/>
      <circle r="15" fill="#090912"/>
      <circle r="6" cx="-10" cy="-10" fill="white"/>
      <circle r="2.5" cx="5" cy="8" fill="#ffccb6"/>
    </g>
  </g>
</svg>`;
document.body.append(loader);
const lid = loader.querySelector(".lid");
const mask = loader.querySelector("clipPath path");
const halo = loader.querySelector(".halo");
const iris = loader.querySelector(".iris");
let frame;
function clear() {
  cancelAnimationFrame(frame);
  loader.hidden = true;
}
function show({ time, x, y }, arriving) {
  clear();
  loader.hidden = false;
  const began = performance.now() - (Date.now() - time);
  const arrival = performance.now();
  const clamp = (v) => Math.max(0, Math.min(v, 1));
  const blink = (t) => Math.sin(Math.PI * clamp(t / 185)) ** 2;
  function animate(now) {
    const t = Math.max(0, now - began);
    const elapsed = now - arrival;
    const fade = arriving ? Math.max(570 - t, 105 - elapsed) : 6400 - t;
    if (fade <= -170 || (reduce.matches && elapsed > 2500)) {
      clear();
      return;
    }
    const closed = reduce.matches
      ? 0
      : blink(t - 260) + blink(t - 840) + blink((t - 2320) % 2350);
    const look = reduce.matches ? 0 : clamp((335 - t) / 235) ** 2;
    const h = 75 * (1 - closed);
    const mid = 60 + 8 * closed;
    const path = `M26 60Q100 ${mid - h} 174 60Q100 ${mid + h} 26 60Z`;
    mask.setAttribute("d", path);
    lid.setAttribute("d", path);
    halo.setAttribute(
      "d",
      `M48 ${mid - h * 0.45}Q100 ${mid - h * 0.84} 152 ${mid - h * 0.45} M48 ${mid + h * 0.45}Q100 ${mid + h * 0.84} 152 ${mid + h * 0.45}`,
    );
    iris.setAttribute(
      "transform",
      `translate(${100 + look * x * 28} ${60 + look * y * 15})`,
    );
    loader.style.opacity = reduce.matches
      ? 1
      : Math.min(clamp((t + 20) / 115), clamp(1 + fade / 170));
    frame = requestAnimationFrame(animate);
  }
  animate(performance.now());
}
function forget() {
  try {
    sessionStorage.removeItem(key);
  } catch {}
}
try {
  const state = JSON.parse(sessionStorage.getItem(key));
  forget();
  if (
    state?.path === location.pathname &&
    Date.now() - state.time < 6500 &&
    performance.getEntriesByType("navigation")[0]?.type === "navigate" &&
    !reduce.matches
  )
    show(state, true);
} catch {
  /* Storage may be disabled. The outgoing animation still works. */
}

document.addEventListener("click", (e) => {
  const a = e.target.closest("a[href]");
  if (
    !a ||
    e.defaultPrevented ||
    e.button !== 0 ||
    e.metaKey ||
    e.ctrlKey ||
    e.shiftKey ||
    e.altKey ||
    a.target ||
    a.hasAttribute("download")
  )
    return;
  const url = new URL(a.href);
  if (
    !url.href.startsWith(root.href) ||
    !url.pathname.endsWith("/") ||
    url.pathname === location.pathname ||
    url.pathname.endsWith("/play/")
  )
    return;
  const state = {
    path: url.pathname,
    time: Date.now(),
    x: e.detail ? (2 * e.clientX) / innerWidth - 1 : 0,
    y: e.detail ? (2 * e.clientY) / innerHeight - 1 : 0,
  };
  try {
    sessionStorage.setItem(key, JSON.stringify(state));
  } catch {}
  show(state, false);
});
addEventListener("pagehide", clear);
addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    clear();
    forget();
  }
});
