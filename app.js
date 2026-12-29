import { createDisplay, along, lengths, total, ROUTE } from './display.js';

const $ = (id) => document.getElementById(id), paint = createDisplay($('screen')), calm = matchMedia('(prefers-reduced-motion: reduce)');
// The firmware's own demo ride: its streets, its 47 km/h, and its rule for naming a turn.
const streets = ['MG Road', 'Brigade Rd', 'Church St', 'Residency Rd', 'Richmond Rd', 'Lavelle Rd', 'Hosur Rd', 'Koramangala 80ft', 'Inner Ring Rd', 'Destination'];
const TURNS = { slightLeft: [1, 'slight left'], left: [2, 'left'], slight: [4, 'slight right'], right: [5, 'right'], arrive: [8, 'arrive'] };
const bearing = (i) => Math.atan2(ROUTE[i + 1][0] - ROUTE[i][0], ROUTE[i + 1][1] - ROUTE[i][1]) * 180 / Math.PI;
const turnAt = (corner) => { if (corner >= ROUTE.length - 1) return 'arrive'; const d = ((bearing(corner) - bearing(corner - 1) + 540) % 360) - 180; return Math.abs(d) < 50 ? (d > 0 ? 'slight' : 'slightLeft') : d > 0 ? 'right' : 'left'; };
const ends = lengths.map((_, i) => lengths.slice(0, i + 1).reduce((a, b) => a + b));

const ZOOMS = [[150, '150 m'], [300, '300 m'], [600, '600 m'], [1200, '1.2 km']], VIEWS = ['combo', 'arrow', 'map'], NAMES = ['Combo', 'Arrow', 'Map'];
const cfg = { view: 0, zoom: 1, north: false, day: false, autoZoom: true, demo: true };
let gone = 150, menu = false, selected = 0, test = 0, last = 0, seen = true, shown = '';
const rows = () => [['View', NAMES[cfg.view]], ['Map zoom', ZOOMS[cfg.zoom][1]], ['Map turns', cfg.north ? 'North up' : 'Heading up'], ['Theme', cfg.day ? 'Day' : 'Night'], ['Auto zoom', cfg.autoZoom ? 'On' : 'Off'], ['Demo ride', cfg.demo ? 'On' : 'Off'], ['Screen test', ''], ['Back', '']];
const actions = [() => { cfg.view = (cfg.view + 1) % 3; }, () => { cfg.zoom = (cfg.zoom + 1) % 4; }, () => { cfg.north = !cfg.north; }, () => { cfg.day = !cfg.day; }, () => { cfg.autoZoom = !cfg.autoZoom; }, () => { cfg.demo = !cfg.demo; }, screenTest, () => { menu = false; }];

function draw(now) {
  if (test) return paint({ fill: ['#f00', '#0f0', '#00f', '#fff', '#000'][5 - test] });
  const at = Math.min(gone, total), share = Math.min(.9999, at / total), corner = along(share).i + 1, turn = turnAt(corner), dist = Math.max(0, Math.round(ends[corner - 1] - at)), street = streets[corner];
  const speed = gone > total || !cfg.demo ? 0 : 47;
  packet(turn, dist, street);
  if (menu) return paint({ menu: rows(), selected, day: cfg.day });
  paint({ turn, dist, street, share, speed, left: Math.round(total - at), view: VIEWS[cfg.view], day: cfg.day, north: cfg.north, metres: ZOOMS[cfg.zoom][0], autoZoom: cfg.autoZoom, status: cfg.demo ? undefined : 'Paused' });
}
function packet(turn, dist, street) {
  const key = turn + dist; if (key === shown) return; shown = key;
  const hex = (n) => n.toString(16).padStart(2, '0').toUpperCase(), [code, name] = TURNS[turn];
  $('b-turn').textContent = hex(code); $('t-turn').textContent = name;
  $('b-dist').textContent = `${hex(dist & 255)} ${hex(dist >> 8)}`; $('t-dist').textContent = `${dist} metres`;
  $('b-street').textContent = [...new TextEncoder().encode(street)].map(hex).join(' '); $('t-street').textContent = street;
  $('size').textContent = 3 + new TextEncoder().encode(street).length;
}
function screenTest() { test = 5; const step = () => { draw(); if (test) { test--; setTimeout(step, 500); } }; step(); }
function frame(now) {
  if (seen && !document.hidden) { const dt = Math.min(.3, (now - (last || now)) / 1000); if (cfg.demo && !calm.matches) { gone += 13 * dt; if (gone > total + 60) gone = 0; } draw(); }
  last = now; requestAnimationFrame(frame);
}

/* One button, as on the board: a tap moves on, holding for 650 ms selects. */
const key = $('key'); let timer = 0, held = false;
const tap = () => { if (menu) selected = (selected + 1) % 8; else cfg.view = (cfg.view + 1) % 3; say(); };
const hold = () => { held = true; if (menu) actions[selected](); else { menu = true; selected = 0; } say(); };
const say = () => { $('said').textContent = menu ? `Settings: ${rows()[selected].filter(Boolean).join(', ')}` : `${NAMES[cfg.view]} view`; if (calm.matches) draw(); };
const down = () => { if (timer) return; held = false; key.classList.add('down'); timer = setTimeout(hold, 650); };
const up = (count) => { if (!timer) return; clearTimeout(timer); timer = 0; key.classList.remove('down'); if (count && !held) tap(); };
key.addEventListener('pointerdown', (e) => { if (e.button) return; key.setPointerCapture(e.pointerId); down(); });
key.addEventListener('pointerup', () => up(true)); key.addEventListener('pointercancel', () => up(false)); key.addEventListener('contextmenu', (e) => e.preventDefault());
key.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) down(); } });
key.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') up(true); }); key.addEventListener('blur', () => up(false));
key.addEventListener('click', (e) => { if (e.detail === 0 && !e.pointerType) tap(); }); // assistive tech sends a click with no press

const watched = new Set(); const eye = new IntersectionObserver((es) => { for (const e of es) watched[e.isIntersecting ? 'add' : 'delete'](e.target); seen = watched.size > 0; }); eye.observe($('screen')); eye.observe($('packet'));
draw(); requestAnimationFrame(frame);
