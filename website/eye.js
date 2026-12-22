// Cache the luminous filaments and iris separately. Only the eyelids, iris
// position and aperture move, and a resting eye schedules no animation frames.
const canvas = document.querySelector("#optic");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const W = 1560,
  H = 1100,
  tau = Math.PI * 2;
let seed = 147;
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function layer(width = W, height = H) {
  const bitmap = document.createElement("canvas");
  bitmap.width = width;
  bitmap.height = height;
  const c = bitmap.getContext("2d");
  c.translate(width / 2, height / 2);
  return c;
}
function dot(c, x, y, r, color) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fillStyle = color;
  c.fill();
}
function ring(c, r, color, width = 1) {
  c.beginPath();
  c.arc(0, 0, r, 0, tau);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function gradient(g, stops) {
  stops.forEach(([p, col]) => g.addColorStop(p, col));
  return g;
}
function glow(c, x, y, r, col, opacity = 1) {
  c.save();
  c.globalAlpha = opacity;
  dot(
    c,
    x,
    y,
    r,
    gradient(c.createRadialGradient(x, y, 0, x, y, r), [
      [0, col],
      [0.32, col + "69"],
      [1, col + "00"],
    ]),
  );
  c.restore();
}
function sparkle(c, x, y, size, col) {
  glow(c, x, y, size * 4, col, 0.45);
  dot(c, x, y, size * 0.6, col);
  c.beginPath();
  c.moveTo(x - size * 3.6, y);
  c.lineTo(x + size * 3.6, y);
  c.moveTo(x, y - size * 3.6);
  c.lineTo(x, y + size * 3.6);
  c.lineWidth = 0.7;
  c.strokeStyle = col;
  c.stroke();
}
const field = layer(),
  lids = layer(),
  iris = layer(560, 560);
function createField() {
  field.globalCompositeOperation = "lighter";
  glow(field, 90, -92, 514, "#a42c34", 0.37);
  glow(field, -54, 115, 470, "#562ee6", 0.32);
  for (let i = 0; i < 2600; i++) {
    const x = (rand() - 0.5) * 1480,
      y = (rand() - 0.5) * 950;
    const col = y < 0 ? "#ff926b" : "#b693ff";
    field.globalAlpha =
      rand() * 0.68 * (1 - Math.abs(x) / 790) * (1 - Math.abs(y) / 520);
    dot(field, x, y, rand() ** 3 * 1.9 + 0.44, col);
  }
  field.globalAlpha = 1;
  // Faint concentric calibration marks, like the edge of an optical instrument.
  for (const r of [302, 365, 380]) {
    field.setLineDash(r === 365 ? [3, 15] : []);
    ring(field, r, "#bf95ff21", 1.2);
  }
  field.setLineDash([]);
  for (let i = 0; i < 120; i++) {
    field.rotate(tau / 120);
    field.fillStyle = i % 5 ? "#e4cfff35" : "#ffc4bb80";
    field.fillRect(-0.6, 374, 1.3, i % 5 ? 4 : 12);
  }
  for (const [x, y, s] of [
    [-334, -292, 3],
    [373, 230, 3.4],
    [-502, 139, 2],
    [265, -331, 2],
    [93, 349, 2.4],
    [-162, 274, 1.8],
    [548, -122, 1.7],
  ])
    sparkle(field, x, y, s, "#ffdfdb");
}
// A family of curves through the two corners. The outer threads turn back on
// themselves to form a pair of interference patterns beyond the aperture.
function edge(c, x, y) {
  c.bezierCurveTo(-160 * x, -300 * y, 160 * x, -300 * y, 474 * x, 0);
}
function createLids() {
  const c = lids;
  c.globalCompositeOperation = "lighter";
  for (const sign of [1, -1]) {
    const warm = sign === 1;
    const color = gradient(
      c.createLinearGradient(-748, 0, 748, 0),
      warm
        ? [
            [0, "#8738ff00"],
            [0.18, "#db3eff"],
            [0.38, "#ff4860"],
            [0.65, "#ff7542"],
            [0.84, "#ff3042"],
            [1, "#fb2d6100"],
          ]
        : [
            [0, "#ff486300"],
            [0.16, "#fe545b"],
            [0.37, "#aa65ff"],
            [0.61, "#7455ff"],
            [0.79, "#c148ff"],
            [1, "#ae53ff00"],
          ],
    );
    c.strokeStyle = color;
    c.fillStyle = color;
    // The bright inner rim and soft bloom.
    for (const [w, a] of [
      [74, 0.035],
      [45, 0.05],
      [24, 0.075],
      [13, 0.14],
      [6, 0.38],
      [2, 0.95],
    ]) {
      c.beginPath();
      c.moveTo(-474, 0);
      edge(c, 1, sign);
      c.lineWidth = w;
      c.globalAlpha = a;
      c.stroke();
    }
    for (let j = 0; j < 215; j++) {
      const d = j / 214;
      const amp = d ** 1.55;
      const f = rand(),
        bend = Math.sin(d * 10 + 0.65) * amp;
      const xShift = bend * 148 + (f - 0.5) * amp * 180;
      const yShift = sign * (bend * 118 + (f - 0.5) * amp * 138);
      const y = -sign * (298 + amp * (70 + rand() * 183)) + yShift * 0.45;
      const x = 474 + (rand() - 0.5) * amp * 243;
      const A = [-x + xShift, yShift],
        B = [-160 - xShift * 0.8, y - yShift * 0.78],
        C = [160 + xShift * 0.8, y + yShift * 0.9],
        D = [x + xShift, -yShift];
      c.lineWidth = rand() * 1.55 + 0.45;
      c.globalAlpha =
        (j % 11 === 0 ? 0.62 : 0.09 + rand() * 0.29) * (1 - 0.83 * d);
      c.beginPath();
      c.moveTo(-762, sign * (152 - amp * 380) + yShift);
      c.quadraticCurveTo(A[0] - 120, A[1] + sign * (110 + amp * 75), ...A);
      c.bezierCurveTo(...B, ...C, ...D);
      c.quadraticCurveTo(
        D[0] + 144,
        D[1] + sign * (127 + amp * 185),
        762,
        sign * (130 - amp * 460) - yShift,
      );
      c.stroke();
      for (let k = 0; k < 25; k++) {
        const t = rand(),
          u = 1 - t;
        const at = (n) =>
          u ** 3 * A[n] +
          3 * u * u * t * B[n] +
          3 * u * t * t * C[n] +
          t ** 3 * D[n];
        c.globalAlpha = rand() ** 2 * 0.88;
        dot(
          c,
          at(0) + (rand() - 0.5) * 26,
          at(1) + (rand() - 0.5) * (d * 160 + 22),
          0.45 + rand() ** 4 * 2.5,
          color,
        );
      }
    }
    c.globalAlpha = 1;
    glow(c, sign * 175, -sign * 198, 151, warm ? "#ff5126" : "#814bff", 0.44);
    glow(c, sign * 465, 0, 86, warm ? "#ff552e" : "#9e36ff", 0.48);
  }
}
function createIris() {
  const c = iris;
  const base = gradient(c.createRadialGradient(0, 0, 66, 0, 0, 194), [
    [0, "#581330"],
    [0.17, "#fe4932"],
    [0.28, "#ce2a2c"],
    [0.65, "#641121"],
    [0.93, "#290e1c"],
    [1, "#090611"],
  ]);
  dot(c, 0, 0, 198, "#0c0713");
  dot(c, 0, 0, 194, base);
  c.globalCompositeOperation = "lighter";
  glow(c, 42, -117, 153, "#fc5325", 0.65);
  glow(c, -24, 119, 148, "#9327a3", 0.59);
  for (let j = 0; j < 2600; j++) {
    c.rotate(tau / 2600);
    const hue = Math.sin((j * tau) / 2600);
    const color =
      hue > 0.35 && rand() < 0.66
        ? "#b04dff"
        : rand() < 0.38
          ? "#ff572c"
          : "#ffae7b";
    const r = 71 + rand() * 34,
      length = (212 - r) * (0.15 + 0.83 * rand()),
      az = rand() * 14 - 7;
    c.globalAlpha = rand() ** 2 * 0.68;
    c.lineWidth = rand() * 2 + 0.33;
    c.strokeStyle = gradient(c.createLinearGradient(r, 0, r + length, 0), [
      [0, color + "00"],
      [0.3, color],
      [0.75, color + "aa"],
      [1, color + "00"],
    ]);
    c.beginPath();
    c.moveTo(r, 0);
    c.bezierCurveTo(r + 18, az, r + length * 0.61, -az * 0.56, r + length, az);
    c.stroke();
    c.globalAlpha = rand() * 0.64;
    dot(c, 90 + rand() * 99, 0, rand() ** 4 * 1.68 + 0.2, color);
  }
  c.globalAlpha = 1;
  for (const [r, color, w] of [
    [80, "#ff8e45", 1.6],
    [81, "#ff5e266b", 5],
    [174, "#ffada559", 1],
    [191, "#ff8b6e80", 1.5],
    [199, "#ff6e5960", 1],
    [208, "#ff807940", 1],
  ])
    ring(c, r, color, w);
  for (let i = 0; i < 180; i++) {
    c.rotate(tau / 180);
    c.fillStyle = i % 5 ? "#ffd9cf70" : "#ffd8c5db";
    c.fillRect(-0.5, 178, 1, i % 5 ? 4 : 9);
  }
  c.globalCompositeOperation = "source-over";
  dot(
    c,
    0,
    0,
    79,
    gradient(c.createRadialGradient(0, 0, 37, 0, 0, 79), [
      [0, "#05050d"],
      [0.78, "#10091a"],
      [1, "#46182a"],
    ]),
  );
  ring(c, 78, "#ff875e", 2);
  c.save();
  c.rotate(-0.56);
  c.scale(1, 0.48);
  glow(c, -5, -190, 98, "#fff0de", 0.58);
  dot(c, -5, -192, 24, "#fff8f0de");
  dot(c, 34, -187, 8, "#fff8f0cf");
  c.restore();
  sparkle(c, 77, 94, 3.2, "#fff2c7");
}
createField();
createLids();
createIris();
const ctx = canvas.getContext("2d");
let start = -1000,
  x = 0,
  y = 0,
  wantedX = 0,
  wantedY = 0,
  frame,
  stage = -1;
function draw(time) {
  frame = 0;
  const progress = Math.min(1, (time - start) / 340);
  const opening = motion.matches
    ? 1
    : 1 - 0.996 * Math.sin(Math.PI * progress) ** 3;
  x += (wantedX - x) * 0.16;
  y += (wantedY - y) * 0.16;
  ctx.setTransform(1, 0, 0, 1, W / 2, H / 2);
  ctx.clearRect(-W / 2, -H / 2, W, H);
  ctx.drawImage(field.canvas, -W / 2, -H / 2);
  ctx.save();
  ctx.scale(1, opening);
  ctx.beginPath();
  ctx.moveTo(-474, 0);
  edge(ctx, 1, 1);
  edge(ctx, -1, -1);
  ctx.closePath();
  ctx.clip();
  ctx.scale(1, 1 / opening);
  ctx.fillStyle = "#0a0814cc";
  ctx.fillRect(-500, -250, 1000, 500);
  ctx.drawImage(iris.canvas, Math.round(x) - 280, Math.round(y) - 280);
  ctx.restore();
  ctx.scale(1, opening);
  ctx.drawImage(lids.canvas, -W / 2, -H / 2);
  if (progress < 1 || Math.abs(wantedX - x) + Math.abs(wantedY - y) > 0.6)
    request();
}
function request() {
  if (!frame) frame = requestAnimationFrame(draw);
}
function blink() {
  if (motion.matches) return;
  start = performance.now();
  request();
}
function watch() {
  const h = innerHeight;
  const next = Array.from(document.querySelectorAll(".scene")).findLastIndex(
    (el) => el.getBoundingClientRect().top < h * 0.56,
  );
  if (next !== stage) {
    stage = next;
    const art = canvas.parentNode;
    art.dataset.scene = stage;
    if (art.getBoundingClientRect().bottom > 0) blink();
  }
}
addEventListener(
  "pointermove",
  (e) => {
    if (motion.matches || e.pointerType === "touch") return;
    const b = canvas.getBoundingClientRect();
    if (b.bottom < 0) return;
    wantedX =
      Math.max(-1, Math.min(1, (e.clientX - b.left - b.width / 2) / 380)) * 28;
    wantedY =
      Math.max(-1, Math.min(1, (e.clientY - b.top - b.height / 2) / 310)) * 19;
    request();
  },
  { passive: true },
);
motion.addEventListener("change", () => {
  wantedX = wantedY = 0;
  request();
});
addEventListener("scroll", watch, { passive: true });
addEventListener("resize", watch);
draw(0);
watch();
// Fit the mobile artwork to the free space between the text and the installer.
function positionArt() {
  const sky = document.querySelector(".sky");
  if (!matchMedia("(max-width:740px)").matches) return;
  const a = document.querySelector(".intro").getBoundingClientRect();
  const b = document.querySelector(".actions").getBoundingClientRect();
  const center = (a.bottom + b.top) / 2;
  sky.style.setProperty(
    "--offset",
    center -
      sky.getBoundingClientRect().top -
      canvas.getBoundingClientRect().height / 2 +
      "px",
  );
}
new ResizeObserver(positionArt).observe(document.querySelector(".hero"));
document.fonts.ready.then(positionArt);
positionArt();
