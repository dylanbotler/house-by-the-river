// The plain as a grid. Each square remembers the year the river first reached it.
export const LEFT = 10, WIDE = 180, TALL = 62, FINE = 4;   // the most of the valley you can see, squares per width
export const COLS = WIDE * FINE, ROWS = TALL * FINE;
export const square = (x, y) => {
  const c = Math.floor((x - LEFT) * FINE), r = Math.floor((y + TALL / 2) * FINE);
  return c < 0 || r < 0 || c >= COLS || r >= ROWS ? -1 : r * COLS + c;
};

export class Ground {
  constructor() { this.taken = new Int32Array(COLS * ROWS).fill(-1); }
  mark(river) {
    const { x, y, year } = river, reach = 0.5 * FINE;
    for (let i = 1; i < x.length; i++) for (let h = 0; h < 3; h++) {
      const px = (x[i - 1] + (x[i] - x[i - 1]) * h / 3 - LEFT) * FINE, py = (y[i - 1] + (y[i] - y[i - 1]) * h / 3 + TALL / 2) * FINE;
      if (px < -3 || px > COLS + 3) continue;
      for (let r = Math.max(0, Math.floor(py - reach)); r <= Math.min(ROWS - 1, py + reach); r++)
        for (let c = Math.max(0, Math.floor(px - reach)); c <= Math.min(COLS - 1, px + reach); c++)
          if (this.taken[r * COLS + c] < 0 && (c + 0.5 - px) ** 2 + (r + 0.5 - py) ** 2 <= reach * reach) this.taken[r * COLS + c] = year;
    }
  }
}
