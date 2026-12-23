import { MARK_DOT, MARK_PATH } from "@/lib/brand";

/** One small cube in a finished shape. Shapes are about 8 units tall and centred on the origin. */
export interface Block {
  x: number;
  y: number;
  z: number;
  size: number;
  color: string;
}

export const BLUE = "#2A1BF0";
export const INK = "#0D0B2B";
export const ORANGE = "#FF5A1F";
const WHITE = "#FFFFFF";
const SKY = "#8FA2FF";

/** The logo mark, three cubes deep, with the dot standing slightly forward. */
export function markShape(cell = 3.3): Block[] {
  const ctx = document.createElement("canvas").getContext("2d")!;
  const path = new Path2D(MARK_PATH);
  const unit = 8 / 98;
  const blocks: Block[] = [];
  for (let gx = 14 + cell / 2; gx < 98; gx += cell) {
    for (let gy = 10 + cell / 2; gy < 106; gy += cell) {
      const dot = Math.hypot(gx - MARK_DOT.x, gy - MARK_DOT.y) < MARK_DOT.r;
      if (!dot && !ctx.isPointInPath(path, gx, gy)) continue;
      for (let layer = -1; layer <= 1; layer++) {
        blocks.push({
          x: (gx - 56) * unit,
          y: (58 - gy) * unit,
          z: (layer * cell + (dot ? 7 : 0)) * unit,
          size: cell * unit,
          color: dot ? ORANGE : WHITE,
        });
      }
    }
  }
  return blocks;
}

/** Draws on a grid of cells: later calls to `put` raise a cell and recolour it. */
function relief(cols: number, rows: number, cell: number, base: string) {
  const height = new Map<string, { h: number; color: string }>();
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) height.set(`${c},${r}`, { h: 0, color: base });
  return {
    put(c0: number, r0: number, w: number, h: number, lift: number, color: string) {
      for (let c = c0; c < c0 + w; c++) for (let r = r0; r < r0 + h; r++) height.set(`${c},${r}`, { h: lift, color });
    },
    blocks(): Block[] {
      const out: Block[] = [];
      for (const [key, { h, color }] of height) {
        const [c, r] = key.split(",").map(Number);
        const at = (level: number, tint: string) =>
          out.push({ x: (c - (cols - 1) / 2) * cell, y: ((rows - 1) / 2 - r) * cell, z: level * cell, size: cell, color: tint });
        at(0, h ? base : color);
        if (h) at(h, color);
      }
      return out;
    },
  };
}

/** A shop front in a browser window. */
export function websiteShape(): Block[] {
  const g = relief(32, 23, 0.29, WHITE);
  g.put(0, 0, 32, 3, 1, SKY);
  g.put(1, 1, 1, 1, 2, ORANGE);
  g.put(3, 1, 1, 1, 2, WHITE);
  g.put(5, 1, 1, 1, 2, WHITE);
  g.put(2, 5, 12, 2, 1, BLUE);
  g.put(2, 8, 9, 1, 1, SKY);
  g.put(2, 10, 6, 2, 2, ORANGE);
  g.put(17, 5, 13, 7, 2, BLUE);
  g.put(2, 14, 8, 7, 1, SKY);
  g.put(12, 14, 8, 7, 1, SKY);
  g.put(22, 14, 8, 7, 1, SKY);
  return g.blocks();
}

/** A phone with a conversation that ends in an order button. */
export function phoneShape(): Block[] {
  const g = relief(17, 33, 0.25, WHITE);
  g.put(0, 0, 17, 1, 1, INK);
  g.put(0, 32, 17, 1, 1, INK);
  g.put(0, 0, 1, 33, 1, INK);
  g.put(16, 0, 1, 33, 1, INK);
  g.put(6, 1, 5, 1, 1, INK);
  g.put(2, 5, 9, 3, 1, SKY);
  g.put(6, 10, 9, 4, 1, BLUE);
  g.put(2, 16, 7, 3, 1, SKY);
  g.put(8, 21, 7, 2, 1, BLUE);
  g.put(2, 26, 13, 4, 2, INK);
  return g.blocks();
}

/** Money coming in, month by month. */
export function chartShape(): Block[] {
  const cell = 0.4;
  const out: Block[] = [];
  const heights = [4, 6, 5, 9, 11, 14, 19];
  const cols = heights.length * 3 - 1;
  heights.forEach((h, i) => {
    for (let level = 0; level < h; level++)
      for (let dx = 0; dx < 2; dx++)
        for (let dz = 0; dz < 2; dz++)
          out.push({
            x: (i * 3 + dx - (cols - 1) / 2) * cell,
            y: (level - 9) * cell,
            z: (dz - 0.5) * cell,
            size: cell,
            color: i === heights.length - 1 ? ORANGE : BLUE,
          });
  });
  for (let c = -1; c <= cols; c++)
    for (let d = -2; d <= 2; d++) out.push({ x: (c - (cols - 1) / 2) * cell, y: -10 * cell, z: d * cell, size: cell, color: WHITE });
  return out;
}

/** 100 columns, one for each percent of the price, pulled apart into the payments of a plan. */
export function paymentShape(parts: readonly number[]): Block[] {
  const cell = 0.56;
  const gap = 1.9;
  const colors = [WHITE, ORANGE, SKY];
  const slices = parts.map((p) => p / 10);
  const total = 10 + gap * (parts.length - 1);
  const out: Block[] = [];
  let start = 0;
  slices.forEach((cols, i) => {
    for (let c = 0; c < cols; c++)
      for (let d = 0; d < 10; d++)
        for (let level = 0; level < 5; level++)
          out.push({
            x: (start + c - (total - 1) / 2) * cell,
            y: (level - 2) * cell,
            z: (d - 4.5) * cell,
            size: cell,
            color: colors[i],
          });
    start += cols + gap;
  });
  return out;
}

/** Pictures for the inner pages, one letter per cube: w white, b blue, o orange, s sky, k ink. */
const PICTURES = {
  shop: `
    .oowwoowwoowwoo.
    .oowwoowwoowwoo.
    oowwoowwoowwooww
    oowwoowwoowwooww
    .wwwwwwwwwwwwww.
    .wsssssswwbbbww.
    .wsssssswwbbbww.
    .wsssssswwbbbww.
    .wsssssswwbobww.
    .wwwwwwwwwbbbww.
    .wwwwwwwwwbbbww.
    kkkkkkkkkkkkkkkk`,
  code: `
    ....ww.......oo..ww....
    ...www.......oo..www...
    ..www.......oo....www..
    .www........oo.....www.
    www........oo.......www
    ww.........oo........ww
    ww........oo.........ww
    www.......oo........www
    .www.....oo........www.
    ..www....oo.......www..
    ...www..oo.......www...
    ....ww..oo.......ww....`,
  path: `
    ...........oooo.
    ..........oooooo
    ..........oooooo
    ...........oooo.
    ............ww..
    .......wwwwwww..
    .......ww.......
    ......ssss......
    ......ssss......
    .......ww.......
    ..wwwwwww.......
    ..ww............
    .ssss...........
    .ssss...........`,
  person: `
    .....wwwwww.....
    ....wwwwwwww....
    ....wwwwwwww....
    ....wwwwwwww....
    ....wwwwwwww....
    .....wwwwww.....
    ................
    ....ssswwsss....
    ..sssssoosssss..
    .ssssssoossssss.
    sssssssoosssssss
    sssssssoosssssss
    sssssssoosssssss
    ssssssssssssssss`,
  page: `
    wwwwwwwwwww...
    wwwwwwwwwwww..
    wwkkkkkkwwwww.
    wwkkkkkkwwwwww
    wwwwwwwwwwwwww
    wwsssssssssoww
    wwwwwwwwwwwoww
    wwssssssssssww
    wwwwwwwwwwwwww
    wwssssssssssww
    wwwwwwwwwwwwww
    wwssssssswwwww
    wwwwwwwwwwwwww
    wwwwwwwwwwwwww`,
  question: `
    ...wwwwwww...
    ..wwwwwwwww..
    .wwww...wwww.
    .www.....www.
    .........www.
    ........wwww.
    ......wwwww..
    .....wwwww...
    .....www.....
    .....www.....
    .............
    .....ooo.....
    .....ooo.....
    .....ooo.....`,
  letter: `
    wwwwwwwwwwwwwwwwww
    wswwwwwwwwwwwwwwsw
    wwswwwwwwwwwwwwsww
    wwwswwwwwwwwwwswww
    wwwwswwwwwwwwswwww
    wwwwwswwwwwwswwwww
    wwwwwwsoooosswwwww
    wwwwwwwoooowwwwwww
    wwwwwwwoooowwwwwww
    wwwwwwwwwwwwwwwwww
    wwwwwwwwwwwwwwwwww
    wwwwwwwwwwwwwwwwww`,
} as const;

export type Picture = keyof typeof PICTURES;

/** Raises each picture into blocks: colours stand in front of the white, and everything is two cubes deep. */
export function pictureShape(name: Picture): Block[] {
  const rows = PICTURES[name].trim().split("\n").map((r) => r.trim());
  const cols = Math.max(...rows.map((r) => r.length));
  const colors: Record<string, string> = { w: WHITE, b: BLUE, o: ORANGE, s: SKY, k: INK };
  // Each letter becomes 2 by 2 cubes, small enough to fly like the shapes on the home page.
  const cell = Math.min(8.6 / cols, 7.6 / rows.length) / 2;
  const out: Block[] = [];
  rows.forEach((row, r) =>
    [...row].forEach((letter, c) => {
      const color = colors[letter];
      if (!color) return;
      const front = letter === "w" ? 0 : letter === "o" ? 2 : 1;
      for (let i = 0; i < 4; i++)
        for (const level of [front - 1, front])
          out.push({
            x: (c * 2 + (i % 2) - cols + 0.5) * cell,
            y: (rows.length - r * 2 - (i >> 1) - 0.5) * cell,
            z: level * cell,
            size: cell,
            color,
          });
    }),
  );
  return out;
}
