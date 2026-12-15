import type { Dot, HillScene } from './tea-hills';

export type Point = { x: number; y: number };
type Gust = Point & { dx: number; dy: number; start: number; ring: boolean };
type Field = Gust & { gain: number; radius: number };

const TILE = 80;
const REACH = 68;
const RIPPLE_MS = 1250;
const WIND_MS = 620;

// Include neighbours that can lean across an edge. Keep the original paint
// order within each tile, including the stationary trees and sky.
function tilesFor(scene: HillScene) {
  const columns = Math.ceil(scene.width / TILE);
  const tiles = Array.from(
    { length: columns * Math.ceil(scene.height / TILE) },
    (_, index) => ({
      x: (index % columns) * TILE,
      y: Math.floor(index / columns) * TILE,
      dots: [] as Dot[],
      rest: null as HTMLCanvasElement | null,
    })
  );
  const visit = (
    point: Point,
    radius: number,
    run: (tile: (typeof tiles)[number]) => void
  ) => {
    const right = Math.min(columns - 1, Math.floor((point.x + radius) / TILE));
    const bottom = Math.min(
      Math.ceil(scene.height / TILE) - 1,
      Math.floor((point.y + radius) / TILE)
    );
    for (
      let row = Math.max(0, Math.floor((point.y - radius) / TILE));
      row <= bottom;
      row++
    ) {
      for (
        let col = Math.max(0, Math.floor((point.x - radius) / TILE));
        col <= right;
        col++
      ) {
        const tile = tiles.at(row * columns + col);
        if (tile) {
          run(tile);
        }
      }
    }
  };
  for (const dot of scene.dots) {
    visit(dot, 12, (tile) => tile.dots.push(dot));
  }
  return { tiles, visit };
}

function bend(dot: Dot, fields: Field[]) {
  let x = 0;
  let y = 0;
  for (const f of fields) {
    const dx = dot.x - f.x;
    const dy = dot.y - f.y;
    const square = dx * dx + dy * dy;
    if (f.ring) {
      const d = Math.sqrt(square);
      const q = (d - f.radius) / 14;
      if (Math.abs(q) > 3) {
        continue;
      }
      const v = Math.exp(-q * q) * f.gain;
      x += ((v * dx) / (d + 2)) * 7;
      y += v * ((dy / (d + 2)) * 3 - 4);
    } else if (square < REACH * REACH) {
      const v = Math.exp(-square / 1150) * f.gain;
      x += v * (f.dx * 6 + dx * 0.16);
      y += v * (f.dy * 2 + dy * 0.07 - 1);
    }
  }
  return { x, y };
}

function paintDot(
  ctx: CanvasRenderingContext2D,
  dot: Dot,
  fields: Field[],
  height: number
) {
  const { x, y } =
    dot.kind === 'land' || dot.kind === 'tree'
      ? bend(dot, fields)
      : { x: 0, y: 0 };
  // Foreground leaves bend furthest. Vary the response within a row so
  // that the individual dots catch the wind at slightly different rates.
  const depth = (Math.max(0.22, 1 - (height - dot.y) / 245) * dot.r) / 1.55;
  ctx.fillStyle = dot.color;
  ctx.beginPath();
  ctx.arc(
    dot.x + depth * 8 * Math.tanh(x / 8),
    dot.y + depth * 5 * Math.tanh(y / 5),
    dot.r,
    0,
    Math.PI * 2
  );
  ctx.fill();
}

type Tile = ReturnType<typeof tilesFor>['tiles'][number];

// Clip in device pixels. At fractional zoom even a tiny overlap between
// tiles accumulates a seam. Save just the touched patches and put back
// their original pixels when the breeze moves on.
function repaint(
  ctx: CanvasRenderingContext2D,
  scene: HillScene,
  tile: Tile,
  fields: Field[] | null
) {
  if (!(fields || tile.rest)) {
    return;
  }
  const { dpr } = scene;
  const x = Math.round(tile.x * dpr);
  const y = Math.round(tile.y * dpr);
  const w = Math.round((tile.x + TILE) * dpr) - x;
  const h = Math.round((tile.y + TILE) * dpr) - y;
  if (!tile.rest) {
    const patch = document.createElement('canvas');
    patch.width = w;
    patch.height = h;
    const buffer = patch.getContext('2d');
    if (!buffer) {
      return;
    }
    buffer.drawImage(ctx.canvas, x, y, w, h, 0, 0, w, h);
    tile.rest = patch;
  }
  ctx.save();
  ctx.resetTransform();
  ctx.clearRect(x, y, w, h);
  if (fields) {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.scale(dpr, dpr);
    for (const dot of tile.dots) {
      paintDot(ctx, dot, fields, scene.height);
    }
  } else {
    ctx.drawImage(tile.rest, x, y);
    tile.rest = null;
  }
  ctx.restore();
}

function fieldAt(gust: Gust, now: number): Field {
  const age = Math.max(0, now - gust.start) / (gust.ring ? RIPPLE_MS : WIND_MS);
  return { ...gust, radius: gust.ring ? age * 155 : 0, gain: (1 - age) ** 2 };
}

/** Redraw only the tiles in the breeze, once more at rest when it passes. */
export function breeze(ctx: CanvasRenderingContext2D, scene: HillScene) {
  let index: ReturnType<typeof tilesFor> | undefined;
  let gusts: Gust[] = [];
  let frame = 0;

  const paint = (now: number) => {
    frame = 0;
    index ??= tilesFor(scene);
    const fields: Field[] = [];
    const active = new Set<Tile>();
    gusts = gusts.filter((f) => now - f.start < (f.ring ? RIPPLE_MS : WIND_MS));
    for (const gust of gusts) {
      const field = fieldAt(gust, now);
      fields.push(field);
      index.visit(field, field.ring ? field.radius + 48 : REACH, (tile) => {
        // A ripple leaves the rows inside its ring at rest.
        const dx = tile.x + TILE / 2 - field.x;
        const dy = tile.y + TILE / 2 - field.y;
        const distance = Math.hypot(dx, dy);
        const edge = field.ring ? Math.abs(distance - field.radius) : distance;
        if (edge <= TILE * Math.SQRT1_2 + (field.ring ? 42 : REACH)) {
          active.add(tile);
        }
      });
    }
    for (const tile of index.tiles) {
      repaint(ctx, scene, tile, active.has(tile) ? fields : null);
    }
    if (gusts.length) {
      frame = requestAnimationFrame(paint);
    }
  };

  return {
    push(point: Point, velocity?: Point) {
      const ring = !velocity;
      // One expanding wave and a short wake, even on a high polling rate mouse.
      const trail = gusts.filter((g) => !g.ring).slice(-3);
      gusts = ring ? trail : gusts.filter((g) => g.ring).concat(trail);
      gusts.push({
        ...point,
        dx: velocity?.x ?? 0,
        dy: velocity?.y ?? 0,
        start: performance.now(),
        ring,
      });
      frame ||= requestAnimationFrame(paint);
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      gusts = [];
      if (index) {
        paint(performance.now());
      }
    },
  };
}
