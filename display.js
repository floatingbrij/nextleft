// The handlebar display, redrawn from its firmware: same layout, colours, arrows, zoom levels, menu and demo ride.
const NIGHT = { bg: '#000', fg: '#fff', dim: '#8a8a8a', panel: '#141820', route: '#2e9bff', edge: '#0a2a55', passed: '#444', accent: '#00e0ff', warn: '#ffb000', grid: '#1c222b', good: '#30d158' };
const DAY = { bg: '#f2f2f2', fg: '#000', dim: '#555', panel: '#fff', route: '#0a66d9', edge: '#9cc4f2', passed: '#aaa', accent: '#0060c0', warn: '#e07000', grid: '#dadada', good: '#1a9e40' };
const ROUTE = [[0, 0], [0, 320], [140, 470], [420, 470], [420, 700], [240, 880], [240, 1080], [520, 1180], [520, 1420], [300, 1420], [300, 1640]];
const RIGHT = [[-.35, .95], [-.35, .05], [-.31, -.1], [-.2, -.21], [-.05, -.25], [.25, -.25]];
const ARROWS = { straight: [[0, .95], [0, -.3]], right: RIGHT, left: RIGHT.map(([x, y]) => [-x, y]), slight: [[-.18, .95], [-.18, .2], [.3, -.3]], slightLeft: [[.18, .95], [.18, .2], [-.3, -.3]] };
const FONT = '"Helvetica Neue", Arial, sans-serif';
const lengths = ROUTE.slice(1).map((p, i) => Math.hypot(p[0] - ROUTE[i][0], p[1] - ROUTE[i][1]));
const total = lengths.reduce((a, b) => a + b);

export { total, lengths, ROUTE };
export function along(share) {
  let d = Math.max(0, Math.min(.9999, share)) * total, i = 0;
  while (d > lengths[i]) d -= lengths[i++];
  const [a, b] = [ROUTE[i], ROUTE[i + 1]], t = d / lengths[i];
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, i, bearing: Math.atan2(b[0] - a[0], b[1] - a[1]) };
}

export function createDisplay(canvas) {
  const k = Math.min(devicePixelRatio || 1, 2) * 1.5;
  canvas.width = 240 * k; canvas.height = 320 * k;
  const c = canvas.getContext('2d');
  let heading = null;

  function arrow(cx, cy, s, kind, colour) {
    if (kind === 'arrive') { c.fillStyle = '#ff3b30'; c.beginPath(); c.arc(cx, cy - s * .15, s * .42, 0, 7); c.fill(); c.beginPath(); c.moveTo(cx - s * .36, cy + s * .08); c.lineTo(cx, cy + s * .8); c.lineTo(cx + s * .36, cy + s * .08); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy - s * .15, s * .16, 0, 7); c.fill(); return; }
    const p = ARROWS[kind], end = p.at(-1), before = p.at(-2);
    c.strokeStyle = c.fillStyle = colour; c.lineWidth = s * .26; c.lineCap = c.lineJoin = 'round';
    c.beginPath(); p.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](cx + x * s, cy + y * s)); c.stroke();
    let dx = end[0] - before[0], dy = end[1] - before[1]; const l = Math.hypot(dx, dy); dx /= l; dy /= l;
    const ex = cx + end[0] * s, ey = cy + end[1] * s;
    c.beginPath(); c.moveTo(ex + dx * s * .42, ey + dy * s * .42); c.lineTo(ex - dx * s * .04 - dy * s * .34, ey - dy * s * .04 + dx * s * .34); c.lineTo(ex - dx * s * .04 + dy * s * .34, ey - dy * s * .04 - dx * s * .34); c.fill();
  }
  const write = (text, x, y, size, colour, align = 'left', weight = 700) => { c.font = `${weight} ${size}px ${FONT}`; c.fillStyle = colour; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(text, x, y); return c.measureText(text).width; };

  function map(y0, h, T, share, o) {
    c.save(); c.beginPath(); c.rect(0, y0, 240, h); c.clip();
    c.fillStyle = T.bg; c.fillRect(0, y0, 240, h);
    const me = along(share);
    heading = heading === null ? me.bearing : heading + Math.atan2(Math.sin(me.bearing - heading), Math.cos(me.bearing - heading)) * .12;
    const turn = o.north ? 0 : heading, ax = 120, ay = y0 + h * (o.north ? .5 : .72), ppm = (ay - y0) / (o.metres * (o.autoZoom ? 1 + Math.min(o.speed, 100) / 50 : 1)), co = Math.cos(turn), si = Math.sin(turn);
    const at = (x, y) => { const dx = x - me.x, dy = y - me.y; return [ax + (dx * co - dy * si) * ppm, ay - (dx * si + dy * co) * ppm]; };
    const line = (pts, w, colour) => { c.strokeStyle = colour; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...at(...p))); c.stroke(); };
    for (let q = -10; q < 24; q++) { line([[q * 100, -800], [q * 100, 2600]], 1, T.grid); line([[-900, q * 100], [1500, q * 100]], 1, T.grid); }
    const gone = [...ROUTE.slice(0, me.i + 1), [me.x, me.y]], left = [[me.x, me.y], ...ROUTE.slice(me.i + 1)];
    line(gone, 8, T.passed); line(left, 13, T.edge); line(left, 8, T.route);
    const [dx, dy] = at(...ROUTE.at(-1)); c.fillStyle = '#ff3b30'; c.beginPath(); c.arc(dx, dy, 8, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(dx, dy, 3, 0, 7); c.fill();
    c.save(); c.translate(ax, ay); c.rotate(o.north ? heading : me.bearing - heading); c.fillStyle = T.edge; c.beginPath(); c.arc(0, 0, 17, 0, 7); c.fill();
    for (const [m, col] of [[1, '#fff'], [.72, T.accent]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, -14 * m); c.lineTo(-10 * m, 11 * m); c.lineTo(0, 5 * m); c.lineTo(10 * m, 11 * m); c.fill(); }
    c.restore(); c.restore();
  }

  function menu(n) {
    const T = n.day ? DAY : NIGHT;
    c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = T.bg; c.fillRect(0, 0, 240, 320); c.fillStyle = T.panel; c.fillRect(0, 0, 240, 40);
    write('Settings', 14, 27, 19, T.fg);
    c.fillStyle = T.accent; c.beginPath(); c.roundRect(6, 46 + n.selected * 32, 228, 28, 8); c.fill();
    n.menu.forEach(([label, value], i) => {
      const y = 46 + i * 32, on = i === Math.round(n.selected);
      write(label, 16, y + 19, 14, on ? '#000' : T.fg); write(value, 224, y + 19, 14, on ? '#000' : T.dim, 'right', 400);
    });
    write('tap = next   hold = change', 120, 315, 10, T.dim, 'center', 400);
  }

  /** Draws one frame: { turn, dist, unit, street, share, speed, left, view, day } */
  return function draw(n) {
    if (n.fill) { c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = n.fill; c.fillRect(0, 0, 240, 320); return; }
    if (n.menuShare >= 1) return menu(n);
    const T = n.day ? DAY : NIGHT, near = n.turn !== 'arrive' && n.dist <= 60, view = n.view ?? 'combo';
    c.setTransform(k, 0, 0, k, 0, 0);
    const tint = near ? (n.day ? '#ffe7b8' : '#3a2600') : T.panel, ink = near ? T.warn : T.fg;
    const distance = String(n.dist);
    if (view === 'arrow') {
      c.fillStyle = near ? tint : T.bg; c.fillRect(0, 0, 240, 294); arrow(120, 96, 84, n.turn, ink);
      c.font = `700 52px ${FONT}`; const w = c.measureText(distance).width; write(distance, 120 - w / 2 - 14, 236, 52, ink); write('m', 120 + w / 2 - 6, 236, 28, T.dim); write(n.street, 120, 272, 20, T.fg, 'center');
    } else if (view === 'map') {
      map(0, 294, T, n.share, n); c.fillStyle = tint; c.beginPath(); c.roundRect(6, 6, 150, 64, 12); c.fill(); arrow(34, 30, 20, n.turn, ink); const w = write(distance, 62, 38, 26, ink); write('m', 65 + w, 38, 14, T.dim); write(n.street, 16, 62, 14, T.fg);
    } else {
      c.fillStyle = tint; c.fillRect(0, 0, 240, 140); arrow(58, 52, 46, n.turn, ink);
      const w = write(distance, 116, 68, 42, ink); write('m', 121 + w, 68, 20, T.dim);
      if (n.dist < 500) { c.fillStyle = T.grid; c.beginPath(); c.roundRect(116, 82, 114, 7, 3); c.fill(); c.fillStyle = ink; c.beginPath(); c.roundRect(116, 82, Math.max(7, 114 * (1 - n.dist / 500)), 7, 3); c.fill(); }
      write(n.street, 120, 127, 21, T.fg, 'center'); map(141, 153, T, n.share, n);
    }
    c.fillStyle = T.panel; c.fillRect(0, 294, 240, 26); c.fillStyle = T.grid; c.fillRect(0, 294, 240, 1);
    const w = write(String(Math.round(n.speed)), 8, 313, 16, T.fg); write('km/h', 12 + w, 313, 10, T.dim, 'left', 400);
    write(n.status ?? `${n.left} m left`, 136, 313, 14, T.fg, 'center'); c.fillStyle = T.good; c.beginPath(); c.arc(229, 308, 4, 0, 7); c.fill();
    // The menu grows out of the button below the screen.
    if (n.menuShare > 0) { c.save(); c.beginPath(); c.arc(120, 350, n.menuShare * 372, 0, 7); c.clip(); menu(n); c.restore(); }
  };
}
