// Where should you build? Tries every spot near the water on many rivers. node where.mjs [rivers]
import { River } from "./docs/river.js";
import { Ground, square } from "./docs/ground.js";
const LEFT = 35, WIDE = 120;   // away from the two ends, where the river is held still
const rivers = +process.argv[2] || 100, START = 3000, LIMIT = 3000, spots = [];
for (let seed = 1; seed <= rivers; seed++) {
  const river = new River(seed);
  while (river.year < START) river.step();
  const { x, y } = river, here = [], n = x.length;
  // Bend at each point, over about three widths.
  const bend = x.map((_, i) => {
    const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), p = Math.max(0, a - 1), q = Math.min(n - 1, b + 1);
    const t = Math.atan2(y[a] - y[p], x[a] - x[p]), u = Math.atan2(y[q] - y[b], x[q] - x[b]);
    let d = u - t; d -= 2 * Math.PI * Math.round(d / 2 / Math.PI); return d / 3.75;
  });
  const tops = [];
  for (let i = 3; i < n - 3; i++) if (Math.abs(bend[i]) > 0.15 && [-3, -2, -1, 1, 2, 3].every((j) => Math.abs(bend[i]) >= Math.abs(bend[i + j]))) tops.push(i);
  for (let gx = LEFT + 5; gx < LEFT + WIDE - 5; gx += 1) for (let gy = -26; gy <= 26; gy += 1) {
    let best = 99, k = 0;
    for (let i = 0; i < n; i++) { const d = Math.hypot(x[i] - gx, y[i] - gy); if (d < best) { best = d; k = i; } }
    const bank = best - 0.5;
    if (bank < 0.5 || bank > 6 || k < 2 || k > n - 3 || Math.abs(gy) > river.hills(gx, gy)) continue;
    const side = Math.sign((x[k + 1] - x[k - 1]) * (gy - y[k]) - (y[k + 1] - y[k - 1]) * (gx - x[k]));
    // How far past the sharpest point of a bend, for spots on its outside bank.
    let past = NaN;
    for (const i of tops) if (Math.sign(bend[i]) !== side && !(Math.abs(k - i) * 0.75 >= Math.abs(past))) past = (k - i) * 0.75;
    here.push({ seed, bank, past, turn: bend[k] * side, sq: square(gx, gy) });   // turn > 0 is the inside of a bend
  }
  const ground = new Ground();
  while (river.year < START + LIMIT) { river.step(); ground.mark(river); }
  for (const s of here) { const t = ground.taken[s.sq]; s.years = t < 0 ? Infinity : t - START; }
  spots.push(...here);
}
const q = (a, p) => a.sort((m, n) => m - n)[Math.floor(a.length * p)];
const show = (name, s) => { const t = s.map((v) => v.years); console.log(name.padEnd(26), String(s.length).padStart(7), "median", q(t, 0.5), "| quarter", q(t, 0.25), "| gone in 100:", (t.filter((v) => v <= 100).length / t.length * 100).toFixed(1) + "%", "| still there at", LIMIT, (t.filter((v) => v === Infinity).length / t.length * 100).toFixed(1) + "%"); };
show("everywhere", spots);
const kinds = { outside: (s) => s.turn < -0.08, straight: (s) => Math.abs(s.turn) <= 0.08, inside: (s) => s.turn > 0.08 };
for (const [k, f] of Object.entries(kinds)) { show(k, spots.filter(f)); for (const [a, b] of [[0.5, 1.5], [1.5, 3], [3, 4.5], [4.5, 6]]) show(`  ${k} ${a}-${b}`, spots.filter((s) => f(s) && s.bank >= a && s.bank < b)); }
console.log("\nOutside bank, 0.5 to 1.5 from the water, by how far downstream of the sharpest point:");
for (let a = -9; a < 12; a += 1.5) show(`  ${a} to ${a + 1.5}`, spots.filter((s) => s.bank < 1.5 && s.past >= a && s.past < a + 1.5));
