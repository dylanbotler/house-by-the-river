import { River, random } from "./river.js";
import { Ground, square, LEFT, WIDE, TALL, FINE, COLS, ROWS } from "./ground.js";

const $ = (id) => document.getElementById(id), land = $("land"), pen = land.getContext("2d");
const AGE = 3000, LIMIT = 3000, NEAR = 6;          // years before you arrive, years I'll wait, how far you'll carry water
const ERAS = ["#f2836b", "#f9c46b", "#8fc9a8", "#c9a2d8", "#f7a8a0", "#d6cf6a", "#8fbfe0", "#eab38a"], ERA = 90;
const INK = "#1b2344", WATER = "#1f45d1", LAKE = "#4f8df0", HILL = "#a9cf8d", PLAIN = "#fff0cf";
const HEAT = [[215, 38, 61], [245, 138, 60], [255, 215, 94], [111, 195, 164], [29, 111, 122]];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, tallView = matchMedia("(max-width: 700px)");
const num = (n) => Math.round(n).toLocaleString("en"), years = (n) => `${num(n)} ${n === 1 ? "year" : "years"}`;

const past = document.createElement("canvas"), hills = document.createElement("canvas"), glow = document.createElement("canvas"), heat = document.createElement("canvas");
heat.width = COLS; heat.height = ROWS;
let river, seed, mode, unit, tall, left, wide,   // left and wide: the stretch of river on screen
   home, start, future, fground, fdone, lost, hover, here, ribbon, showHeat, pace;

// The river runs left to right on a wide screen and top to bottom on a narrow one.
const place = (c) => tall ? c.setTransform(0, unit, unit, 0, unit * TALL / 2, -left * unit) : c.setTransform(unit, 0, 0, unit, -left * unit, unit * TALL / 2);
function line(c, xs, ys, width, colour) {
  c.beginPath();
  for (let i = 0; i < xs.length; i++) c.lineTo(xs[i], ys[i]);
  c.lineWidth = width; c.strokeStyle = colour; c.lineJoin = c.lineCap = "round"; c.stroke();
}

function size() {
  const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(land.clientWidth * dpr), hi = Math.round(land.clientHeight * dpr);
  tall = tallView.matches; unit = (tall ? w : hi) / TALL; wide = Math.min(WIDE, (tall ? hi : w) / unit); left = LEFT + (WIDE - wide) / 2;
  for (const c of [land, past, hills, glow]) { c.width = w; c.height = hi; }
  const h = hills.getContext("2d"); place(h);
  for (const side of [1, -1]) for (const [out, colour] of [[1.1, "#7fae6b"], [1.9, HILL]]) {
    h.beginPath(); h.moveTo(LEFT - 2, side * 40);
    for (let x = LEFT - 2; x <= LEFT + WIDE + 2; x += 0.5) h.lineTo(x, side * (river.hills(x, side) + out));
    h.lineTo(LEFT + WIDE + 2, side * 40); h.fillStyle = colour; h.fill();
  }
  const p = past.getContext("2d"); p.setTransform(1, 0, 0, 1, 0, 0); p.fillStyle = PLAIN; p.fillRect(0, 0, past.width, past.height); place(p);
  for (const [x, y, colour, thick] of ribbon) line(p, x, y, thick, colour);
  if (mode === "choose") survey();
  if (mode === "after") shine();
}

// Move the river on, and leave the old channel behind in the colour of its time.
function flow() {
  const era = Math.floor(river.year / ERA), p = past.getContext("2d");
  const lay = (x, y, colour, w) => { line(p, x, y, w, colour); ribbon.push([x, y, colour, w]); };
  if (river.year % 6 === 0) lay(river.x, river.y, ERAS[era % ERAS.length], 1.05);
  for (const [x, y] of river.step()) lay(x, y, LAKE, 0.8);
  if (ribbon.length > 1600) ribbon.splice(0, 200);
}

const nearest = (x, y) => river.x.reduce((m, v, i) => Math.min(m, Math.hypot(v - x, river.y[i] - y)), 99);
const reach = (x, y) => nearest(x, y) - 0.5;
function allowed(x, y) {
  const d = reach(x, y);
  return x > left + 1 && x < left + wide - 1 && Math.abs(y) < river.hills(x, y) && d >= 0.75 && d <= NEAR;
}

// Everywhere you could build.
function survey() {
  here = [];
  const far = new Float32Array(COLS * ROWS).fill(99), R = Math.ceil((NEAR + 1.5) * FINE);
  for (let i = 0; i < river.x.length; i++) {
    const cx = Math.floor((river.x[i] - LEFT) * FINE), cy = Math.floor((river.y[i] + TALL / 2) * FINE);
    for (let r = Math.max(0, cy - R); r <= Math.min(ROWS - 1, cy + R); r++) for (let c = Math.max(0, cx - R); c <= Math.min(COLS - 1, cx + R); c++) {
      const k = r * COLS + c, d = Math.hypot((c + 0.5) / FINE + LEFT - river.x[i], (r + 0.5) / FINE - TALL / 2 - river.y[i]);
      if (d < far[k]) far[k] = d;
    }
  }
  for (let k = 0; k < far.length; k++) {
    const x = (k % COLS + 0.5) / FINE + LEFT, y = (Math.floor(k / COLS) + 0.5) / FINE - TALL / 2, d = far[k] - 0.5;
    if (d > NEAR + 1 || x < left || x > left + wide) continue;
    here.push([k, d >= 0.75 && d <= NEAR && Math.abs(y) < river.hills(x, y)]);   // the rest only tidy the edges of the colours
  }
}

function drawHouse(x, y, s, gone) {
  const [px, py] = tall ? [(y + TALL / 2) * unit, (x - left) * unit] : [(x - left) * unit, (y + TALL / 2) * unit];
  pen.setTransform(s, 0, 0, s, px, py);
  pen.lineWidth = 0.22; pen.strokeStyle = INK; pen.lineJoin = "round";
  if (gone) { pen.beginPath(); pen.moveTo(-0.4, -0.4); pen.lineTo(0.4, 0.4); pen.moveTo(0.4, -0.4); pen.lineTo(-0.4, 0.4); pen.lineCap = "round"; pen.lineWidth = 0.55; pen.strokeStyle = "#fff"; pen.stroke(); pen.lineWidth = 0.28; pen.strokeStyle = INK; pen.stroke(); return; }
  pen.fillStyle = "#fff"; pen.beginPath(); pen.rect(-0.8, -1, 1.6, 1.15); pen.fill(); pen.stroke();
  pen.fillStyle = "#e0342f"; pen.beginPath(); pen.moveTo(-1.15, -0.95); pen.lineTo(0, -2); pen.lineTo(1.15, -0.95); pen.closePath(); pen.fill(); pen.stroke();
  pen.fillStyle = INK; pen.fillRect(-0.22, -0.55, 0.44, 0.7);
}

function draw() {
  pen.setTransform(1, 0, 0, 1, 0, 0); pen.drawImage(past, 0, 0);
  place(pen); pen.imageSmoothingEnabled = true;
  if (mode === "choose") { line(pen, river.x, river.y, 2 * NEAR + 1, "rgba(255,252,240,.68)"); }
  if (showHeat) { pen.fillStyle = "rgba(255,240,207,.72)"; pen.fillRect(LEFT, -TALL / 2, WIDE, TALL); pen.setTransform(1, 0, 0, 1, 0, 0); pen.drawImage(glow, 0, 0); place(pen); }
  const [x, y] = showHeat ? start : [river.x, river.y];
  line(pen, x, y, 1.35, INK); line(pen, x, y, 0.95, WATER);
  pen.setTransform(1, 0, 0, 1, 0, 0); pen.drawImage(hills, 0, 0);
  const s = Math.max(unit * 1.1, land.width / land.clientWidth * 9);
  for (const h of lost) drawHouse(h.x, h.y, s, h.gone);
  if (home) drawHouse(home.x, home.y, s, home.gone && !showHeat);
  if (mode === "choose" && hover) {
    pen.globalAlpha = allowed(hover.x, hover.y) ? 0.75 : 0.2; drawHouse(hover.x, hover.y, s); pen.globalAlpha = 1;
  }
  $("year").querySelector("b").textContent = num(mode === "past" ? river.year : home ? home.lasted : 0);
}

const say = (t) => { $("say").textContent = t; };
function to(next) {
  mode = next;
  $("skip").hidden = mode !== "run";
  $("where").hidden = $("again").hidden = mode !== "after";
  if (mode !== "after") { showHeat = false; $("key").hidden = true; $("where").setAttribute("aria-pressed", "false"); }
}

function choose() {
  if (home) lost.push(home);
  home = null; survey(); to("choose");
  say(lost.length ? "The river’s still going. Where do you want the next one?" : "Pick a spot for your house.");
}

function build(x, y) {
  if (mode !== "choose") return;
  if (!allowed(x, y)) { const d = reach(x, y); say(d < 0.75 ? "That’s in the river, or as good as." : Math.abs(y) >= river.hills(x, y) ? "That’s too far up the slope. It has to be down on the flat." : "That’s too far to carry water. Stay on the pale strip."); return; }
  home = { x, y, sq: square(x, y), lasted: 0 };
  start = [river.x, river.y].map((a) => a.slice());
  // A copy of the river runs on ahead, so I know how every other spot would have done.
  future = Object.assign(Object.create(River.prototype), river, { x: river.x.slice(), y: river.y.slice() });
  fground = new Ground(); fdone = river.year + LIMIT; home.built = river.year; pace = 0;
  to("run"); say("Built. Now you wait.");
}

const ahead = () => { future.step(); fground.mark(future); };
const fate = (k) => { const t = fground.taken[k]; return t < 0 ? Infinity : t - home.built; };

function finish() {
  while (future.year < fdone) ahead();
  const mine = fate(home.sq), all = here.filter((h) => h[1]).map((h) => fate(h[0])), worse = all.filter((t) => t < mine).length / all.length, safe = all.filter((t) => t === Infinity).length / all.length;
  home.gone = mine !== Infinity; home.lasted = home.gone ? mine : LIMIT;
  const pct = Math.round(worse * 100);
  say(home.gone
    ? `The river took your house after ${years(mine)}. ${pct < 1 ? "Hardly anywhere would have gone sooner." : pct > 99 ? "Hardly anywhere would have lasted longer." : `That beats ${pct}% of the strip.`}`
    : `Still standing after 3,000 years, so I’ve stopped waiting. ${Math.max(1, Math.round(safe * 100))}% of the strip got this far.`);
  const h = heat.getContext("2d"), img = h.createImageData(COLS, ROWS);
  here.forEach(([k]) => {
    const f = Math.sqrt(Math.min(1, fate(k) / LIMIT)) * (HEAT.length - 1), a = Math.min(HEAT.length - 2, Math.floor(f));
    img.data.set([0, 1, 2].map((j) => HEAT[a][j] + (HEAT[a + 1][j] - HEAT[a][j]) * (f - a)).concat(255), k * 4);
  });
  h.putImageData(img, 0, 0); shine();
  to("after");
}

// The colours, trimmed to the strip.
function shine() {
  const g = glow.getContext("2d"); place(g); g.globalCompositeOperation = "source-over"; g.clearRect(LEFT, -TALL, WIDE, 2 * TALL);
  line(g, start[0], start[1], 2 * NEAR + 1, "#000");
  g.globalCompositeOperation = "source-in"; g.drawImage(heat, LEFT, -TALL / 2, WIDE, TALL);
}

function live(steps) {
  for (let i = 0; i < steps && mode === "run"; i++) {
    if (future.year <= river.year) ahead();
    flow(); for (const h of lost) h.gone ||= nearest(h.x, h.y) < 0.5;   // old houses can still go
    home.lasted = river.year - home.built;
    const t = fground.taken[home.sq];
    if ((t >= 0 && t <= river.year) || home.lasted >= LIMIT) finish();
  }
}

function frame() {
  const t = performance.now();
  if (mode === "past") {
    while (river.year < AGE && performance.now() - t < (calm ? 200 : 12)) flow();
    if (river.year >= AGE) choose();
  } else if (mode === "run") {
    pace = Math.min(5, pace + 0.012);
    live(calm ? 60 : Math.max(1, Math.round(pace)));
    while (mode === "run" && future.year < fdone && performance.now() - t < 9) ahead();
  }
  if (!(calm && mode === "past")) draw();
  requestAnimationFrame(frame);
}

function fresh(n) {
  seed = n; river = new River(seed); ribbon = []; lost = []; home = hover = null;
  to("past"); say("The river’s been here a while. Give it a second."); size();
}

const spot = (e) => {
  const b = land.getBoundingClientRect(), u = (e.clientX - b.left) / b.width, v = (e.clientY - b.top) / b.height;
  return tall ? { x: left + v * wide, y: (u - 0.5) * TALL } : { x: left + u * wide, y: (v - 0.5) * TALL };
};
land.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") hover = spot(e); });
land.addEventListener("pointerleave", () => { hover = null; });
land.addEventListener("click", (e) => { const s = spot(e); build(s.x, s.y); });
land.addEventListener("keydown", (e) => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (mode !== "choose") return;
  if (d) {
    e.preventDefault(); hover ??= { x: left + wide / 2, y: 0 };
    const [a, b] = tall ? [d[1], d[0]] : d;
    hover = { x: Math.min(left + wide - 1, Math.max(left + 1, hover.x + a)), y: Math.min(30, Math.max(-30, hover.y + b)) };
    say(allowed(hover.x, hover.y) ? `You can build here, ${reach(hover.x, hover.y).toFixed(1)} river widths from the water.` : "You can’t build here.");
  } else if (e.key === "Enter" && hover) { e.preventDefault(); build(hover.x, hover.y); }
});
$("skip").onclick = () => { live(LIMIT); $("again").focus(); };
$("again").onclick = () => { choose(); land.focus({ preventScroll: true }); };
$("where").onclick = () => { showHeat = !showHeat; $("key").hidden = !showHeat; $("where").setAttribute("aria-pressed", showHeat); };
$("fresh").onclick = () => { const n = Math.floor(random(Date.now() | 0)() * 1e6); history.replaceState(null, "", `#${n}`); fresh(n); };
let was = 0;
addEventListener("resize", () => { const now = tallView.matches ? land.clientWidth : `${land.clientWidth} ${land.clientHeight}`; if (now !== was) { was = now; size(); } });
fresh(/^#\d+$/.test(location.hash) ? +location.hash.slice(1) : 3);
requestAnimationFrame(frame);
