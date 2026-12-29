// A meandering river, after Howard and Knutson (1984). All lengths are in river widths.
// The bank wears where the bed bends, and most of the push comes from the bends just upstream.
export const STEP = 1;            // years per step
const DS = 0.75;                  // distance between points on the river
const SPEED = 0.2;                // widths a year, times width / radius of the bend
const FRICTION = 0.4;             // how fast the river forgets an upstream bend, per width
export const VALLEY = 27;         // from the middle of the plain to the hills
const HARD = 0.04;                // how fast the hills wear, next to the plain
const NECK = 1.15;                // two reaches this close join up and leave a lake

export function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class River {
  constructor(seed, length = 200) {
    const r = random(seed);
    this.year = 0; this.length = length; this.lakes = 0;
    const waves = Array.from({ length: 24 }, () => [0.15 + r() * 0.8, r() * 6.283, r() * 0.25]);
    this.above = [r() * 6.283, r() * 6.283];   // the bends that arrive from further up
    this.bluff = [r() * 6.283, r() * 6.283, r() * 6.283, r() * 6.283];
    this.x = []; this.y = [];
    for (let x = 0; x <= length; x += DS) {
      const ease = Math.min(1, x / 10, (length - x) / 10);
      this.x.push(x);
      this.y.push(ease * waves.reduce((s, [k, p, a]) => s + a * Math.sin(k * x + p), 0));
    }
    this.respace();
  }

  // How far the hills are from the middle, on the side y is on.
  hills(x, y) {
    const [a, b, c, d] = this.bluff;
    return y > 0 ? VALLEY + 1.6 * Math.sin(x / 9 + a) + 0.7 * Math.sin(x / 3.7 + b) : VALLEY + 1.6 * Math.sin(x / 10 + c) + 0.7 * Math.sin(x / 4.1 + d);
  }

  // One step. Returns the loops that were cut off, as [xs, ys].
  step() {
    const { x, y } = this, n = x.length, push = new Float64Array(n);
    let total = 0;
    for (let i = 1; i < n; i++) total += Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]);
    const slack = (total / this.length) ** (-2 / 3);
    const nx = new Float64Array(n), ny = new Float64Array(n);
    let weight = 1 / FRICTION;
    let sum = weight * 0.13 * (Math.sin(this.year / 90 + this.above[0]) + Math.sin(this.year / 211 + this.above[1]));
    for (let i = 1; i < n - 1; i++) {
      const ax = x[i] - x[i - 1], ay = y[i] - y[i - 1], bx = x[i + 1] - x[i], by = y[i + 1] - y[i];
      const ds = (Math.hypot(ax, ay) + Math.hypot(bx, by)) / 2;
      const bend = Math.atan2(ax * by - ay * bx, ax * bx + ay * by) / ds;
      const fade = Math.exp(-FRICTION * ds);
      sum = sum * fade + bend * ds; weight = weight * fade + ds;
      push[i] = SPEED * slack * (-bend + 2.5 * sum / weight);
      const tx = x[i + 1] - x[i - 1], ty = y[i + 1] - y[i - 1], t = Math.hypot(tx, ty) || 1;
      nx[i] = ty / t; ny[i] = -tx / t;
    }
    for (let i = 1; i < n - 1; i++) {
      const ease = Math.min(1, i / 20, (n - 1 - i) / 20);
      const hill = Math.abs(y[i]) > this.hills(x[i], y[i]) && ny[i] * push[i] * y[i] > 0 ? HARD : 1;
      x[i] += nx[i] * push[i] * STEP * ease * hill; y[i] += ny[i] * push[i] * STEP * ease * hill;
      this.push = push;
    }
    this.year += STEP;
    const cut = this.cut();
    this.respace();
    return cut;
  }

  cut() {
    const loops = [], far = Math.ceil(4 / DS);
    for (;;) {
      const { x, y } = this, cells = new Map(), key = (a, b) => a * 100003 + b;
      let found = null;
      for (let i = 0; i < x.length && !found; i++) {
        const cx = Math.floor(x[i] / NECK), cy = Math.floor(y[i] / NECK);
        for (let a = cx - 1; a <= cx + 1 && !found; a++) for (let b = cy - 1; b <= cy + 1 && !found; b++)
          for (const j of cells.get(key(a, b)) || [])
            if (i - j > far && Math.hypot(x[i] - x[j], y[i] - y[j]) < NECK) { found = [j, i]; break; }
        const k = key(cx, cy); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i);
      }
      if (!found) return loops;
      const [j, i] = found;
      loops.push([x.slice(j, i + 1), y.slice(j, i + 1)]); this.lakes++;
      this.x = [...x.slice(0, j + 1), ...x.slice(i)]; this.y = [...y.slice(0, j + 1), ...y.slice(i)];
    }
  }

  // Even out the points, and rub off kinks too small for a river to have.
  respace() {
    const { x, y } = this, n = x.length, at = [0];
    for (let i = 1; i < n; i++) at.push(at[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]));
    const m = Math.round(at[n - 1] / DS), X = [], Y = [];
    for (let k = 0, i = 1; k <= m; k++) {
      const s = at[n - 1] * k / m;
      while (i < n - 1 && at[i] < s) i++;
      const f = (s - at[i - 1]) / (at[i] - at[i - 1] || 1);
      X.push(x[i - 1] + f * (x[i] - x[i - 1])); Y.push(y[i - 1] + f * (y[i] - y[i - 1]));
    }
    const s = 0.04;
    this.x = X.map((v, i) => i && i < m ? v + s * (X[i - 1] + X[i + 1] - 2 * v) : v);
    this.y = Y.map((v, i) => i && i < m ? v + s * (Y[i - 1] + Y[i + 1] - 2 * v) : v);
  }
}
