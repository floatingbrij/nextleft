// Small motion toolkit. Everything that follows a hand or can change its mind runs on springs,
// so it can be interrupted at any moment and carries its speed into the next move.
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
const still = () => calm.matches || document.hidden;

const moving = new Set();
let last = 0;
function frame(now) {
  const dt = Math.min((now - (last || now - 16)) / 1000, 1 / 30);
  last = now;
  for (const s of moving) s.step(dt);
  if (moving.size) requestAnimationFrame(frame); else last = 0;
}

export class Spring {
  constructor(value, onChange, { stiffness = 320, damping = 24 } = {}) {
    Object.assign(this, { value, target: value, velocity: 0, onChange, stiffness, damping, done: null });
  }
  /** Heads for a new target from wherever it is, at whatever speed it has. Resolves when it settles or is redirected. */
  to(target, velocity = this.velocity) {
    this.done?.(false);
    this.target = target;
    this.velocity = velocity;
    if (still()) { this.jump(target); return Promise.resolve(true); }
    if (!moving.size) requestAnimationFrame(frame);
    moving.add(this);
    return new Promise((r) => { this.done = r; });
  }
  jump(value) { this.value = this.target = value; this.velocity = 0; moving.delete(this); this.onChange(value, 0); }
  step(dt) {
    for (let i = 0; i < 4; i++) {
      this.velocity += (-this.stiffness * (this.value - this.target) - this.damping * this.velocity) * dt / 4;
      this.value += this.velocity * dt / 4;
    }
    const near = Math.max(Math.abs(this.target), 1) * 0.001;
    if (Math.abs(this.value - this.target) < near && Math.abs(this.velocity) < near * 10) {
      this.jump(this.target);
      this.done?.(true);
      this.done = null;
    } else this.onChange(this.value, this.velocity);
  }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) for (const s of [...moving]) { s.jump(s.target); s.done?.(true); s.done = null; } });

/** Resistance past a limit: the further you pull, the less it gives. */
export const rubber = (distance, limit = 120) => Math.sign(distance) * limit * (1 - 1 / (Math.abs(distance) * 0.55 / limit + 1));

/** Buttons squash when pressed and stretch as they let go. One listener serves the whole page. */
const presses = new WeakMap();
let held = null;
function pressSpring(node) {
  if (!presses.has(node)) presses.set(node, new Spring(1, (v) => { node.style.scale = v === 1 ? '' : `${1 + (1 - v) * 0.5} ${v}`; }, { stiffness: 620, damping: 20 }));
  return presses.get(node);
}
addEventListener('pointerdown', (e) => { const n = e.target.closest?.('[data-press]:not(:disabled)'); if (n) { held = n; pressSpring(n).to(+n.dataset.press || 0.93); } }, { passive: true });
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { if (held) pressSpring(held).to(1, 2.4); held = null; }, { passive: true });

export const centre = (n) => { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };

/** Sends a copy of something along an arc, the way a thrown thing travels. */
export async function toss(node, from, to, { duration = 520, lift = 120 } = {}) {
  if (still()) return;
  const a = centre(from), b = centre(to);
  const peak = Math.min(a.y, b.y) - lift;
  const size = node.dataset.size ?? 40;
  Object.assign(node.style, { position: 'fixed', left: `${-size / 2}px`, top: `${-size / 2}px`, zIndex: 60, pointerEvents: 'none' });
  document.body.append(node);
  const frames = Array.from({ length: 21 }, (_, i) => {
    const t = i / 20, u = 1 - t;
    const x = u * u * a.x + 2 * u * t * ((a.x + b.x) / 2) + t * t * b.x;
    const y = u * u * a.y + 2 * u * t * peak + t * t * b.y;
    return { transform: `translate(${x}px, ${y}px) rotate(${(b.x > a.x ? 1 : -1) * 24 * Math.sin(Math.PI * t)}deg) scale(${1 + 0.35 * Math.sin(Math.PI * t)})` };
  });
  await node.animate(frames, { duration, easing: 'cubic-bezier(.45,.05,.55,.95)' }).finished.catch(() => {});
  node.remove();
}

/** Plays keyframes once, unless the visitor asked for less motion. */
export const play = (node, frames, options) => (still() ? null : node.animate(frames, options));

/** Calls back once, the first time a thing is properly in view. */
export const onArrive = (node, run, threshold = 0.6) => new IntersectionObserver(([e], eye) => { if (e.isIntersecting) { eye.disconnect(); run(); } }, { threshold }).observe(node);
