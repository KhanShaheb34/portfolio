import { breeze, type Point } from './breeze';
import { birdSpecks, FLOCK_SIZE } from './hero-sky';
import type { HillScene } from './tea-hills';

export const STAR_EVENT = 'sylhet-star';
const FLIGHT_MS = 4600;
type Flight = Point & { start: number; direction: number; seed: number };
const unit = (x: number) => Math.max(0, Math.min(1, x));

function flock(ctx: CanvasRenderingContext2D, f: Flight, age: number) {
  const size = 0.48 + unit(age * 2) * 0.64 - age * 0.11;
  const x = f.x + f.direction * (31 * age + 11 * age * age);
  const y =
    f.y -
    Math.min(f.y * 0.59, 185) * (1 - Math.exp(-1.35 * age)) -
    age * 16 +
    Math.sin(age * 4) * 3;
  ctx.fillStyle = '#293e41';
  ctx.globalAlpha = unit(age * 6) * unit(4.6 - age) * 0.84;
  ctx.beginPath();
  for (const p of birdSpecks(age * 12)) {
    const px = x + (p.x - FLOCK_SIZE.width / 2) * size;
    const py = y + (p.y - FLOCK_SIZE.height / 2) * size;
    ctx.moveTo(px, py);
    ctx.arc(px, py, p.r * size + 0.18, 0, Math.PI * 2);
  }
  ctx.fill();
}

function fireflies(ctx: CanvasRenderingContext2D, f: Flight, age: number) {
  for (let i = 0; i < 10; i++) {
    const seed = f.seed + i * 2.4;
    const t = Math.max(0, age - i * 0.035);
    const x =
      f.x +
      Math.sin(seed) * (18 + 68 * Math.sin(t * 0.7)) +
      9 * Math.sin(t * 3 + seed);
    const y =
      f.y -
      (1 - Math.exp(-0.8 * t)) * (48 + i * 12) +
      11 * Math.sin(t * 2 + seed);
    ctx.globalAlpha =
      unit(t * 5) *
      unit((4.6 - age) * 0.65) *
      (0.65 + 0.35 * Math.sin(t * 5 + seed));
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
}

// Keep the long flight on a transparent layer so the tea can come to rest
// independently. Allocate its backing pixels only after a tap.
function flights(layer: HTMLCanvasElement, scene: HillScene) {
  let frame = 0;
  let flying: Flight[] = [];
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    flying = [];
    layer.width = 0;
  };
  const paint = (now: number) => {
    flying = flying.filter((f) => now - f.start < FLIGHT_MS);
    const ctx = layer.getContext('2d');
    if (!(flying.length && ctx)) {
      stop();
      return;
    }
    ctx.setTransform(scene.dpr, 0, 0, scene.dpr, 0, 0);
    ctx.clearRect(0, 0, scene.width, scene.height);
    const draw = scene.disc.moon ? fireflies : flock;
    for (const f of flying) {
      draw(ctx, f, Math.max(0, now - f.start) / 1000);
    }
    frame = requestAnimationFrame(paint);
  };
  return {
    stop,
    launch(point: Point) {
      if (!frame) {
        layer.width = Math.round(scene.width * scene.dpr);
        layer.height = Math.round(scene.height * scene.dpr);
        frame = requestAnimationFrame(paint);
      }
      flying = flying.slice(-1);
      flying.push({
        ...point,
        start: performance.now(),
        direction: point.x > scene.width / 2 ? -1 : 1,
        seed: Math.random() * 6,
      });
    },
  };
}

export function playOnHills(
  canvas: HTMLCanvasElement,
  layer: HTMLCanvasElement,
  scene: HillScene
) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return () => {
      /* No drawing context to release. */
    };
  }
  const wind = breeze(ctx, scene);
  const birds = flights(layer, scene);
  let last: (Point & { time: number }) | undefined;
  const point = (event: MouseEvent) => {
    const box = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left) * scene.width) / box.width,
      y: ((event.clientY - box.top) * scene.height) / box.height,
    };
  };
  const move = (event: PointerEvent) => {
    if (calm.matches || event.pointerType === 'touch') {
      return;
    }
    const p = point(event);
    const prev = last;
    last = { ...p, time: event.timeStamp };
    if (
      !prev ||
      event.timeStamp - prev.time > 120 ||
      p.y < scene.horizon(p.x) - 15
    ) {
      return;
    }
    const dt = Math.max(8, event.timeStamp - prev.time);
    wind.push(p, {
      x: Math.tanh((p.x - prev.x) / dt),
      y: Math.tanh((p.y - prev.y) / dt),
    });
  };
  const tap = (event: MouseEvent) => {
    if (calm.matches) {
      return;
    }
    const p = point(event);
    if (p.y >= scene.horizon(p.x)) {
      wind.push(p);
      birds.launch(p);
    } else if (scene.disc.moon) {
      canvas.dispatchEvent(
        new CustomEvent(STAR_EVENT, { bubbles: true, detail: p })
      );
    }
  };
  const stop = () => {
    last = undefined;
    wind.stop();
    birds.stop();
  };
  const events = new AbortController();
  const options = { signal: events.signal, passive: true };
  canvas.addEventListener('pointermove', move, options);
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
