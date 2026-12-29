import { createDisplay, along, lengths, total, ROUTE } from './display.js';
import { Spring, calm, onArrive, play, rubber } from './motion.js';

const $ = (id) => document.getElementById(id), paint = createDisplay($('screen'));

/* ---- The firmware's own demo ride: its streets, its cruising speed and its rule for naming a turn. ---- */
const streets = ['MG Road', 'Brigade Rd', 'Church St', 'Residency Rd', 'Richmond Rd', 'Lavelle Rd', 'Hosur Rd', 'Koramangala 80ft', 'Inner Ring Rd', 'Destination'];
const TURNS = { slightLeft: [1, 'slight left'], left: [2, 'left'], slight: [4, 'slight right'], right: [5, 'right'], arrive: [8, 'arrive'] };
const CRUISE = 47, TOP = 100; // km/h
const bearing = (i) => Math.atan2(ROUTE[i + 1][0] - ROUTE[i][0], ROUTE[i + 1][1] - ROUTE[i][1]) * 180 / Math.PI;
/** Degrees the road bends at a corner: positive is right. */
const bend = (corner) => corner >= ROUTE.length - 1 ? 0 : ((bearing(corner) - bearing(corner - 1) + 540) % 360) - 180;
const turnAt = (corner) => { if (corner >= ROUTE.length - 1) return 'arrive'; const d = bend(corner); return Math.abs(d) < 50 ? (d > 0 ? 'slight' : 'slightLeft') : d > 0 ? 'right' : 'left'; };
const ends = lengths.map((_, i) => lengths.slice(0, i + 1).reduce((a, b) => a + b)); // metres from the start to each corner

const ZOOMS = [[150, '150 m'], [300, '300 m'], [600, '600 m'], [1200, '1.2 km']], VIEWS = ['combo', 'arrow', 'map'], NAMES = ['Combo', 'Arrow', 'Map'];
const cfg = { view: 0, zoom: 1, north: false, day: false, autoZoom: true, demo: true };
let gone = 150;           // metres ridden
let menu = false, selected = 0;
let test = 0;             // colours left in the screen test
let last = 0, seen = true, lastCorner = 0, lastKey = '';
const reveal = new Spring(0, () => draw(), { stiffness: 210, damping: 29 });
const bar = new Spring(0, () => draw(), { stiffness: 520, damping: 40 });

/* ---- The display hangs from its mount: taps rock it, and it leans into every turn. ---- */
const lean = new Spring(0, (v) => { $('bezel').style.rotate = `${v.toFixed(2)}deg`; }, { stiffness: 38, damping: 5.2 });

/* ---- The throttle. Roll it either way; past the stop it only stretches, and it springs shut. ---- */
const PX_PER_KMH = 2;
let speed = CRUISE;
const grip = $('grip');
const throttle = new Spring(0, (x) => {
  $('ribs').style.transform = `translateX(${x}px)`;
  speed = Math.max(0, Math.min(TOP, CRUISE + x / PX_PER_KMH));
  const whole = Math.round(speed);
  if (+grip.getAttribute('aria-valuenow') !== whole) { grip.setAttribute('aria-valuenow', whole); grip.setAttribute('aria-valuetext', `${whole} kilometres an hour`); }
  if (calm.matches) draw();
}, { stiffness: 70, damping: 11 });
{
  const MAX = (TOP - CRUISE) * PX_PER_KMH, MIN = -CRUISE * PX_PER_KMH;
  let from = null;
  grip.addEventListener('pointerdown', (e) => { grip.setPointerCapture(e.pointerId); from = e.clientX - throttle.value; });
  grip.addEventListener('pointermove', (e) => {
    if (from === null) return;
    const x = e.clientX - from;
    throttle.jump(x > MAX ? MAX + rubber(x - MAX, 40) : x < MIN ? MIN + rubber(x - MIN, 40) : x);
  });
  for (const end of ['pointerup', 'pointercancel']) grip.addEventListener(end, () => { if (from !== null) throttle.to(0, 0); from = null; });
  grip.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
    const to = e.key === 'Home' ? MIN : e.key === 'End' ? MAX : step ? Math.max(MIN, Math.min(MAX, throttle.target + step * PX_PER_KMH)) : null;
    if (to === null) return;
    e.preventDefault(); throttle.to(to);
  });
  grip.addEventListener('blur', () => { if (from === null) throttle.to(0); });
}

/* ---- Drawing ---- */
const rows = () => [['View', NAMES[cfg.view]], ['Map zoom', ZOOMS[cfg.zoom][1]], ['Map turns', cfg.north ? 'North up' : 'Heading up'], ['Theme', cfg.day ? 'Day' : 'Night'], ['Auto zoom', cfg.autoZoom ? 'On' : 'Off'], ['Demo ride', cfg.demo ? 'On' : 'Off'], ['Screen test', ''], ['Back', '']];
const actions = [() => { cfg.view = (cfg.view + 1) % 3; }, () => { cfg.zoom = (cfg.zoom + 1) % 4; }, () => { cfg.north = !cfg.north; }, () => { cfg.day = !cfg.day; }, () => { cfg.autoZoom = !cfg.autoZoom; }, () => { cfg.demo = !cfg.demo; }, screenTest, () => { menu = false; reveal.to(0); }];

function draw() {
  if (test) return paint({ fill: ['#f00', '#0f0', '#00f', '#fff', '#000'][5 - test] });
  const at = Math.min(gone, total), share = Math.min(.9999, at / total), corner = along(share).i + 1, turn = turnAt(corner), dist = Math.max(0, Math.round(ends[corner - 1] - at)), street = streets[corner];
  steer(corner, dist);
  packet(turn, dist, street);
  paint({ turn, dist, street, share, speed: gone > total || !cfg.demo ? 0 : speed, left: Math.round(total - at), view: VIEWS[cfg.view], day: cfg.day, north: cfg.north, metres: ZOOMS[cfg.zoom][0], autoZoom: cfg.autoZoom, status: cfg.demo ? undefined : 'Paused', menu: rows(), menuShare: Math.max(0, Math.min(1, reveal.value)), selected: bar.value });
}
function steer(corner, dist) {
  if (corner !== lastCorner) {
    if (corner > lastCorner && lastCorner) lean.to(0, Math.sign(bend(lastCorner)) * 82);
    lastCorner = corner;
  } else if (dist < 14 && !lean.target && bend(corner)) lean.to(-Math.sign(bend(corner)) * 1.6); // a bike dips the other way first
}

/* ---- The Bluetooth message for what the screen shows. A new street gets the full show; a new distance just changes. ---- */
let lastStreet = '';
function packet(turn, dist, street) {
  const key = turn + dist; if (key === lastKey) return; lastKey = key;
  const hex = (n) => n.toString(16).padStart(2, '0').toUpperCase(), [code, name] = TURNS[turn];
  $('b-dist').textContent = `${hex(dist & 255)} ${hex(dist >> 8)}`; $('t-dist').textContent = `${dist} ${dist === 1 ? 'metre' : 'metres'}`;
  if (street === lastStreet) return;
  lastStreet = street;
  const bytes = [...new TextEncoder().encode(street)];
  $('b-turn').textContent = hex(code); $('t-turn').textContent = name; $('t-street').textContent = street; $('size').textContent = 3 + bytes.length;
  $('b-street').replaceChildren(...bytes.flatMap((b) => [Object.assign(document.createElement('span'), { textContent: hex(b) }), ' ']));
  if (watched.has($('packet'))) send();
}
function send() {
  const point = (t) => { const u = 1 - t; return `translate(${u * u * 62 + 2 * u * t * 180 + t * t * 298}px, ${u * u * 74 - 2 * u * t * 46 + t * t * 74}px)`; };
  play($('message'), Array.from({ length: 17 }, (_, i) => ({ opacity: 1, transform: point(i / 16) })), { duration: 460, easing: 'cubic-bezier(.65,0,.35,1)' });
  play($('receiver'), [{ transform: 'none' }, { transform: 'scale(1.07,.9)', offset: .3 }, { transform: 'scale(.97,1.04)', offset: .65 }, { transform: 'none' }], { duration: 320, delay: 430 });
  [$('b-turn'), $('b-dist'), ...$('b-street').querySelectorAll('span')].forEach((n, i) => play(n, [{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'none' }], { duration: 220, delay: 400 + i * 32, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }));
}
function screenTest() { test = 5; const step = () => { draw(); if (test) { test--; setTimeout(step, 500); } }; step(); }
function frame(now) {
  if (seen && !document.hidden) { const dt = Math.min(.3, (now - (last || now)) / 1000); if (cfg.demo && !calm.matches) { gone += speed / 3.6 * dt; if (gone > total + 60) { gone = 0; lastCorner = 0; } } draw(); }
  last = now; requestAnimationFrame(frame);
}

/* ---- One button, as on the board: a tap moves on, holding for 650 ms selects. The ring fills to show the hold coming. ---- */
const HOLD = 650, key = $('key'), well = key.parentElement;
let timer = 0, held = false;
const say = () => { $('said').textContent = menu ? `Settings: ${rows()[selected].filter(Boolean).join(', ')}` : `${NAMES[cfg.view]} view`; if (calm.matches) draw(); };
const tap = () => { if (menu) { selected = (selected + 1) % 8; bar.to(selected); } else cfg.view = (cfg.view + 1) % 3; lean.to(0, lean.velocity + 30); say(); };
const hold = () => { held = true; well.classList.remove('filling'); if (menu) actions[selected](); else { menu = true; selected = 0; bar.jump(0); reveal.to(1); } lean.to(0, lean.velocity - 42); say(); };
const down = () => { if (timer) return; held = false; well.classList.add('filling'); timer = setTimeout(hold, HOLD); };
const up = (count) => { if (!timer) return; clearTimeout(timer); timer = 0; well.classList.remove('filling'); if (count && !held) tap(); };
key.addEventListener('pointerdown', (e) => { if (e.button) return; key.setPointerCapture(e.pointerId); down(); });
key.addEventListener('pointerup', () => up(true)); key.addEventListener('pointercancel', () => up(false)); key.addEventListener('contextmenu', (e) => e.preventDefault());
key.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) down(); } });
key.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') up(true); }); key.addEventListener('blur', () => up(false));
key.addEventListener('click', (e) => { if (e.detail === 0 && !e.pointerType) tap(); }); // assistive tech sends a click with no press

/* ---- The sign's arrow crouches, rises, then shoots left past its mark. Once a visit. ---- */
if (!sessionStorage.getItem('arrow')) {
  sessionStorage.setItem('arrow', '1');
  const glide = 'cubic-bezier(.65,0,.35,1)';
  play($('arrow'), [{ transform: 'translateY(0) scaleY(1)' }, { transform: 'translateY(6px) scaleY(.9)', offset: .22 }, { transform: 'none', offset: .6 }, { transform: 'none' }], { duration: 760, easing: glide });
  play($('arrow').querySelector('.shaft'), [{ strokeDasharray: '1 1', strokeDashoffset: .72 }, { strokeDasharray: '1 1', strokeDashoffset: .78, offset: .22 }, { strokeDasharray: '1 1', strokeDashoffset: 0 }], { duration: 560, easing: glide });
  play($('arrow').querySelector('.head'), [{ opacity: 0, transform: 'translateX(70px) scaleX(.5)' }, { opacity: 1, transform: 'translateX(-20px) scaleX(1.2)', offset: .55 }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 430, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'backwards' });
}

/* ---- Reading order for the three rules, and the pin that ends the trip. ---- */
const rules = document.querySelector('.rules ul'), pin = $('pin');
rules.classList.add('waiting'); pin.classList.add('waiting');
onArrive(rules, () => { rules.classList.remove('waiting'); [...rules.children].forEach((n, i) => play(n, [{ opacity: 0, translate: '-18px 0' }, { opacity: 1, translate: '0 0' }], { duration: 380, delay: i * 90, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' })); }, .25);
onArrive($('end'), () => { pin.classList.remove('waiting'); play(pin, [{ opacity: 0, transform: 'translateY(-150px) scale(.9,1.15)', easing: 'cubic-bezier(.6,0,.9,.4)' }, { opacity: 1, transform: 'scale(1.3,.68)', offset: .5 }, { transform: 'translateY(-16px) scale(.92,1.1)', offset: .7 }, { transform: 'scale(1.06,.95)', offset: .87 }, { transform: 'none' }], { duration: 720 }); }, .5);

const watched = new Set(), eye = new IntersectionObserver((es) => { for (const e of es) { const fresh = e.isIntersecting && !watched.has(e.target); watched[e.isIntersecting ? 'add' : 'delete'](e.target); if (fresh && e.target.id === 'packet') send(); } seen = watched.size > 0; }, { threshold: .2 });
eye.observe($('screen')); eye.observe($('packet'));
draw(); requestAnimationFrame(frame);
