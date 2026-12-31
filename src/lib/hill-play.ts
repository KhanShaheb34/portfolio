import type { HillScene } from './tea-hills';

export const STAR_EVENT = 'sylhet-star';
const FLIGHT_MS = 4600;
const FADE_MS = 400;
const DAY = { count: 5, delay: 70, spread: 0, spacing: 82, interval: 210 };
const NIGHT = { count: 10, delay: 32, spread: 2, spacing: 38, interval: 90 };
type Point = { x: number; y: number };
type Flight = Point & {
  start: number;
  fadeAt?: number;
  direction: number;
  seed: number;
  slot: number;
};
const unit = (x: number) => Math.max(0, Math.min(1, x));

// Each bird climbs steeply out of the leaves, then glides away. A pale
// edge under the wings keeps the ink visible against the dark tea rows.
function bird(
  ctx: CanvasRenderingContext2D,
  f: Flight,
  age: number,
  fade: number
) {
  const lift = 1 - Math.exp(-age * 1.55);
  const beat = Math.sin(13 * age + f.seed);
  // Fan out on either side of the leader as the flock gains height.
  const trail = Math.abs(f.slot) * (6 + lift * 9);
  const x = f.x + f.direction * (age * (44 + 8 * age) - trail);
  const y = f.y - lift * (f.y * 0.62 + 8 - f.slot * 14) - age * 12 + beat * 1.3;
  const size = (1.12 + f.seed * 0.045) * (1 - 0.12 * age);
  const opacity = fade * unit(age * 9) * unit(FLIGHT_MS / 1000 - age);
  ctx.beginPath();
  for (let i = -6; i <= 6; i++) {
    const u = Math.abs(i) / 6;
    const wing = 3 * Math.sin(u * Math.PI * 0.8) + (3.8 - lift) * beat * u * u;
    const px = x + i * size;
    const py = y - wing * size;
    ctx.moveTo(px, py);
    ctx.arc(px, py, (0.88 - u * 0.24) * size, 0, Math.PI * 2);
  }
  ctx.globalAlpha = opacity * (1 - lift) * 0.75;
  ctx.strokeStyle = '#fffbe1';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.globalAlpha = opacity * 0.93;
  ctx.fillStyle = '#263b40';
  ctx.fill();
}

function firefly(
  ctx: CanvasRenderingContext2D,
  f: Flight,
  age: number,
  fade: number
) {
  const x =
    f.x +
    f.direction * (18 + 8 * f.seed) * Math.sin(age * 0.72) +
    8 * Math.sin(age * 3 + f.seed);
  const y =
    f.y -
    (1 - Math.exp(-0.8 * age)) * (44 + 18 * f.seed) +
    9 * Math.sin(age * 2 + f.seed);
  ctx.globalAlpha =
    fade *
    unit(age * 6) *
    unit((FLIGHT_MS / 1000 - age) * 0.65) *
    (0.68 + 0.32 * Math.sin(age * 5 + f.seed));
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 9);
  glow.addColorStop(0, '#fff69590');
  glow.addColorStop(1, '#fff69500');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 9, y - 9, 18, 18);
  ctx.fillStyle = '#fff9ad';
  ctx.beginPath();
  ctx.arc(x, y, 1.55, 0, Math.PI * 2);
  ctx.fill();
}

function takeOff(scene: HillScene, point: Point, sweep: number) {
  const night = scene.disc.moon;
  const { count, spread, delay } = night ? NIGHT : DAY;
  const inward = point.x < scene.width / 2 ? 1 : -1;
  const nearEdge = Math.min(point.x, scene.width - point.x) < 100;
  const heading = nearEdge || !sweep ? inward : Math.sign(sweep);
  const now = performance.now();
  return Array.from({ length: sweep ? 1 : count }, (_, i) => {
    const side = i % 2 ? -1 : 1;
    return {
      x: point.x + side * i * spread,
      slot: -side * Math.ceil(i / 2),
      y: point.y + i * 2,
      start: now + i * delay,
      direction: night ? side * inward : heading,
      seed: Math.random() * Math.PI * 2,
    };
  });
}

// The transparent layer owns all moving pixels. Leave the painting untouched.
function flights(layer: HTMLCanvasElement, scene: HillScene) {
  const night = scene.disc.moon;
  const draw = night ? firefly : bird;
  let frame = 0;
  let flying: Flight[] = [];
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    flying = [];
    layer.width = 0;
  };
  const paint = (now: number) => {
    flying = flying.filter(
      (f) =>
        now - f.start < FLIGHT_MS &&
        (f.fadeAt === undefined || now - f.fadeAt < FADE_MS)
    );
    const ctx = layer.getContext('2d');
    if (!(flying.length && ctx)) {
      stop();
      return;
    }
    ctx.setTransform(scene.dpr, 0, 0, scene.dpr, 0, 0);
    ctx.clearRect(0, 0, scene.width, scene.height);
    for (const f of flying) {
      if (now > f.start) {
        const fade =
          f.fadeAt === undefined ? 1 : unit(1 - (now - f.fadeAt) / FADE_MS);
        draw(ctx, f, (now - f.start) / 1000, fade);
      }
    }
    frame = requestAnimationFrame(paint);
  };
  return {
    stop,
    launch(point: Point, sweep = 0) {
      if (!frame) {
        layer.width = Math.round(scene.width * scene.dpr);
        layer.height = Math.round(scene.height * scene.dpr);
        frame = requestAnimationFrame(paint);
      }
      // Keep the latest gesture responsive. Allow two flocks in the air
      // and one more fading out, even under continuous input.
      const count = night ? NIGHT.count : DAY.count;
      flying.push(...takeOff(scene, point, sweep));
      flying = flying.slice(-3 * count);
      const now = performance.now();
      for (const older of flying.slice(0, -2 * count)) {
        older.fadeAt ??= now;
      }
    },
  };
}

export function playOnHills(
  canvas: HTMLCanvasElement,
  layer: HTMLCanvasElement,
  scene: HillScene
) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const effects = flights(layer, scene);
  const night = scene.disc.moon;
  let anchor: Point | undefined;
  const gesture = { brushed: false, next: 0 };
  const { spacing, interval } = night ? NIGHT : DAY;
  const point = (event: MouseEvent) => {
    const box = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left) * scene.width) / box.width,
      y: ((event.clientY - box.top) * scene.height) / box.height,
    };
  };
  // Rate-limit within one continuous stroke, never across separate gestures.
  const endStroke = () => {
    anchor = undefined;
    gesture.next = 0;
  };
  const reset = () => {
    endStroke();
    gesture.brushed = false;
  };
  const move = (event: PointerEvent) => {
    if (calm.matches || !event.isPrimary) {
      return;
    }
    const p = point(event);
    if (p.y < scene.horizon(p.x)) {
      endStroke();
      return;
    }
    anchor ??= p;
    const dx = p.x - anchor.x;
    const dy = p.y - anchor.y;
    // Wait for horizontal intent on touch so a vertical scroll stays quiet.
    if (event.pointerType === 'touch' && Math.abs(dx) <= Math.abs(dy)) {
      return;
    }
    if (
      Math.hypot(dx, dy) < (gesture.next ? spacing : 18) ||
      event.timeStamp < gesture.next
    ) {
      return;
    }
    effects.launch(p, dx || 1);
    gesture.brushed = true;
    anchor = p;
    gesture.next = event.timeStamp + interval;
  };
  const tap = (event: MouseEvent) => {
    if (calm.matches || gesture.brushed) {
      return;
    }
    const p = point(event);
    if (p.y >= scene.horizon(p.x)) {
      effects.launch(p);
    } else if (night) {
      canvas.dispatchEvent(
        new CustomEvent(STAR_EVENT, { bubbles: true, detail: p })
      );
    }
  };
  const stop = () => {
    reset();
    effects.stop();
  };
  const events = new AbortController();
  const options = { signal: events.signal, passive: true };
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      reset();
      anchor = point(event);
    },
    options
  );
  canvas.addEventListener('pointermove', move, options);
  // Touch can leave before its synthetic click. Keep the drag flag until
  // the next pointerdown so lifting a finger doesn't launch a second flock.
  canvas.addEventListener('pointerleave', endStroke, options);
  canvas.addEventListener('pointercancel', reset, options);
  canvas.addEventListener('click', tap, options);
  document.addEventListener('visibilitychange', stop, options);
  calm.addEventListener('change', stop, options);
  const view =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver((entries) => {
          if (!entries.at(-1)?.isIntersecting) {
            stop();
          }
        });
  view?.observe(canvas);
  return () => {
    events.abort();
    view?.disconnect();
    stop();
  };
}
