// Front and back panels of the hardware, our own drawings in millimetres. A panel is a list of parts: ports, console, button,
// lamps, power inlets; the physical view asks where they are, draws them and catches the pointer on them.
import { CARDS } from '../engine/index.js';

export const U = 44.45, W19 = 482.6;
const cache = new Map();
const N = n => +/(\d+)$/.exec(n)[1];

// ---------------------------------------------------------------- where everything is
export function specOf(d) {
  const key = d.model + JSON.stringify(d.cards) + d.ports.length; let s = cache.get(key); if (!s) { s = build(d); cache.set(key, s); } return s;
}
function build(d) {
  const m = d.m, P = d.ports, fx = P.filter(p => p.t !== 'MEth' && p.media !== 'radio' && !(d.cards[p.name.replace(/^\D+/, '').split('/')[0]] && m.card)), me = P.find(p => p.t === 'MEth');
  if (d.kind === 'host' && !m.wireless && d.model !== 'Server' && d.model !== 'MCS') return { t: 'pc', place: 'table', w: 238, h: 206, front: [port(fx[0], 206, 146, 'rj45'), { k: 'btn', x: 206, y: 26 }, { k: 'in', x: 206, y: 180, small: 1 }] };
  if (m.wireless) return { t: d.model === 'STA' ? 'sta' : 'phone', place: 'table', w: d.model === 'STA' ? 210 : 74, h: d.model === 'STA' ? 150 : 138, front: [{ k: 'btn', x: d.model === 'STA' ? 105 : 37, y: d.model === 'STA' ? 139 : 129, tiny: 1 }], battery: true };
  if (d.kind === 'ap') return { t: 'ap', place: 'wall', w: 180, h: 132, front: [...fx.slice(0, 2).map((p, i) => port(p, 66 + i * 22, 112, 'rj45')), { k: 'in', x: 124, y: 112, small: 1 }, { k: 'btn', x: 150, y: 112, tiny: 1 }] };
  if (d.kind === 'cloud') return { t: 'cloud', place: 'wall', w: Math.max(120, 40 + fx.length * 26), h: 120, front: fx.map((p, i) => port(p, 60 + i * 26 - (fx.length > 1 ? 14 : 0), 84, p.media)), battery: true };
  const s = { t: 'rack', place: 'rack', w: W19, u: 1, front: [], back: [] }, F = s.front;
  if (d.kind === 'router' && !m.fw) {
    const big = { AR2240: 2, AR3260: 3, NE40E: 2 }[d.model] || 1; s.u = big; s.look = d.model === 'NE40E' ? 'dark' : 'silver'; s.slots = [];
    if (m.card) { const n = Math.min(m.slots, big * 2 * 3), cw = 84, ch = 17.4; for (let i = 0; i < n; i++) { const c = i % 3, r = Math.floor(i / 3), x = 58 + c * (cw + 3), y = 4.4 + r * (ch + 1.3), sl = { n: i + 1, x, y, w: cw, h: ch, card: d.cards[i + 1] || null }; s.slots.push(sl); if (sl.card) { const l = P.filter(p => p.name.replace(/^\D+/, '').startsWith(`${i + 1}/0/`)), st = Math.min(16, (cw - 10) / l.length); l.forEach((p, k) => F.push(port(p, x + 9 + st * (k + .5), y + ch / 2 + .8, CARDS[sl.card].media, l.length > 4 ? .62 : .82))); } } }
    const x0 = m.card ? 330 : 96, y0 = s.u * U / 2; if (fx.length <= 4 && m.card) fx.forEach((p, i) => F.push(port(p, x0 + i * 19, 22.5, p.media))); else { let x = x0, last = null; const sz = fx.length > 9 ? 15.4 : 18.5; fx.forEach(p => { if (last && last !== p.t) x += 12; last = p.t; const dbl = p.media === 'serial'; F.push(port(p, x, big > 1 ? y0 : 22.5, p.media)); x += dbl ? 34 : sz; }); }
    F.push({ k: 'con', x: 418, y: s.u * U - 22 }); s.usb = [438, s.u * U - 27];
  } else if (d.kind === 'router') { s.look = 'red'; fx.forEach((p, i) => F.push(port(p, 118 + Math.floor(i / 2) * 17 + (i > 7 ? 8 : 0), i % 2 ? 30 : 15, p.media))); F.push({ k: 'con', x: 418, y: 22.5 }); s.usb = [438, 17]; }
  else if (d.model === 'Server' || d.model === 'MCS') { s.u = 2; s.look = 'server'; F.push(port(fx[0], 420, 58, 'rj45')); }
  else { const two = fx.length > 5, sfp = fx[0]?.media === 'sfp'; s.look = d.kind === 'hub' ? 'dark' : d.kind === 'ac' ? 'teal' : 'grey'; fx.forEach((p, i) => { const c = two ? Math.floor(i / 2) : i; F.push(port(p, 82 + c * (sfp ? 17.4 : 15.2) + Math.floor(c / 4) * 6, two ? (i % 2 ? 30.2 : 14.6) : 22, p.media)); }); if (d.kind !== 'hub') { F.push({ k: 'con', x: 418, y: me ? 14.6 : 22.5 }); s.usb = [438, 16]; } if (me) F.push(port(me, 418, 30.2, 'rj45')); }
  s.h = s.u * U - .8; F.push({ k: 'btn', x: 39, y: s.u > 1 ? s.h - 14 : 29.5 }); s.back.push({ k: 'in', x: 408, y: s.h / 2 }); return s;
}
const port = (p, x, y, m, sc = 1) => ({ k: 'p', p: p.name, x, y, m, sc });

// ---------------------------------------------------------------- drawing helpers
const rr = (c, x, y, w, h, r, f) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (f) { c.fillStyle = f; c.fill(); } };
const grad = (c, x0, y0, x1, y1, ...s) => { const g = c.createLinearGradient(x0, y0, x1, y1); s.forEach((q, i) => g.addColorStop(i / (s.length - 1), q)); return g; };
const txt = (c, s, x, y, mm, f = '#fff', a = 'left', w = 600) => { c.fillStyle = f; c.font = `${w} ${mm}px "Segoe UI",Roboto,Inter,sans-serif`; c.textAlign = a; c.textBaseline = 'middle'; c.fillText(s, x, y); };
function screw(c, x, y, r = 3.2) { const g = c.createRadialGradient(x - r * .4, y - r * .4, .2, x, y, r); g.addColorStop(0, '#fff'); g.addColorStop(.5, '#b9b7c4'); g.addColorStop(1, '#6b6879'); c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(20,14,36,.75)'; c.lineWidth = r * .22; c.beginPath(); c.moveTo(x - r * .6, y); c.lineTo(x + r * .6, y); c.moveTo(x, y - r * .6); c.lineTo(x, y + r * .6); c.stroke(); }

export function drawJack(c, q) {                                                  // an empty socket
  c.save(); c.translate(q.x, q.y); c.scale(q.sc || 1, q.sc || 1);
  if (q.m === 'sfp') { rr(c, -7.6, -5.4, 15.2, 10.8, .8, grad(c, 0, -5, 0, 5, '#dcdbe4', '#8b899a')); rr(c, -6.6, -4.4, 13.2, 8.8, .5, '#0b0713'); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(-6.6, -4.4, 13.2, 1); c.fillStyle = '#8a6d35'; c.fillRect(-4.4, 1.9, 8.8, .9); }
  else if (q.m === 'serial') { rr(c, -14.5, -6, 29, 12, 2, grad(c, 0, -6, 0, 6, '#d6d4df', '#85838f')); c.beginPath(); c.moveTo(-11, -4); c.lineTo(11, -4); c.lineTo(9.4, 4); c.lineTo(-9.4, 4); c.closePath(); c.fillStyle = '#17102a'; c.fill(); c.fillStyle = '#c9a24a'; for (let i = 0; i < 7; i++) { c.fillRect(-8 + i * 2.6, -1.9, .9, .9); c.fillRect(-7 + i * 2.4, 1, .9, .9); } }
  else { rr(c, -7.2, -6.9, 14.4, 13.4, .9, grad(c, 0, -7, 0, 6, '#cfcdd9', '#7f7d8c')); c.fillStyle = '#0b0713'; c.fillRect(-5.8, -3.6, 11.6, 8.2); c.fillRect(-3, -5.6, 6, 2.2); c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(-5.8, -3.6, 11.6, .7); c.fillStyle = '#c79a43'; for (let i = 0; i < 8; i++) c.fillRect(-3.7 + i * 1.02, 2, .5, 2.5); }
  c.restore();
}
function inlet(c, x, y, k = 1) { c.save(); c.translate(x, y); c.scale(k, k); rr(c, -15, -12, 30, 24, 2, grad(c, 0, -12, 0, 12, '#3a3548', '#1a1626')); c.beginPath(); c.moveTo(-10, -8); c.lineTo(10, -8); c.lineTo(10, 4); c.lineTo(6, 8); c.lineTo(-6, 8); c.lineTo(-10, 4); c.closePath(); c.fillStyle = '#07040d'; c.fill(); c.fillStyle = '#c9b06a'; c.fillRect(-6, -3, 1.5, 5); c.fillRect(-.8, -5.6, 1.6, 5); c.fillRect(4.5, -3, 1.5, 5); c.restore(); }
export function socket(c, x, y) { rr(c, x - 14.5, y - 14.5, 29, 29, 5, grad(c, 0, y - 14, 0, y + 14, '#37314a', '#1c1729')); c.beginPath(); c.arc(x, y, 11.6, 0, 7); c.fillStyle = '#0d0917'; c.fill(); c.fillStyle = '#000'; c.beginPath(); c.arc(x - 4.8, y, 2, 0, 7); c.arc(x + 4.8, y, 2, 0, 7); c.fill(); c.fillStyle = '#c7b88a'; c.fillRect(x - 1.8, y - 11.6, 3.6, 1.8); c.fillRect(x - 1.8, y + 9.8, 3.6, 1.8); }
const vents = (c, x, y, w, h, col = 'rgba(0,0,0,.5)') => { c.fillStyle = col; for (let j = 0; j * 3 < h; j++) for (let i = 0; i * 3.4 < w; i++) { c.beginPath(); c.arc(x + i * 3.4 + (j % 2) * 1.7, y + j * 3, 1.08, 0, 7); c.fill(); } };
const LOOK = { silver: ['#e7e6ee', '#c3c1cf', '#a7a4b6', '#241a3a'], grey: ['#d9d7e2', '#b3b0c2', '#928fa3', '#241a3a'], dark: ['#3f3757', '#2c2541', '#1d1730', '#e9e2ff'], red: ['#4a3148', '#351f35', '#231325', '#ffd9d0'], teal: ['#dbe9e8', '#b2c9c8', '#8fa9a9', '#12302e'], server: ['#322b46', '#231d35', '#171226', '#e9e2ff'] };

// a 19-inch panel, side 'front' or 'back'
export function drawPanel(c, d, s, side) {
  const [a, b, e, ink] = LOOK[s.look], w = s.w, h = s.h; rr(c, 0, 0, w, h, 1.4, grad(c, 0, 0, 0, h, '#2f2842', '#171225')); for (const x of [9.5, w - 9.5]) for (const y of s.u > 1 ? [8, h - 8, h / 2] : [8, h - 8]) { rr(c, x - 6, y - 3.8, 12, 7.6, 3.8, '#05030a'); screw(c, x, y); }
  const X = 21, B = w - 42; rr(c, X, .6, B, h - 1.2, 1.2, side === 'back' ? grad(c, 0, 0, 0, h, '#6a657a', '#4b4659', '#35313f') : grad(c, 0, 0, 0, h, a, b, e)); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(X, .6, B, .7); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(X, h - 1.2, B, .8);
  c.globalAlpha = .05; for (let i = 0; i < 60; i++) { c.fillStyle = i % 2 ? '#fff' : '#000'; c.fillRect(X, (i * 7.37) % h, B, .35); } c.globalAlpha = 1;
  if (side === 'back') { const q = s.back[0]; rr(c, q.x - 58, 5, 82, h - 10, 2, 'rgba(0,0,0,.28)'); inlet(c, q.x, q.y); txt(c, '~100-240 V', q.x - 36, 11, 3.4, '#cfc8e2', 'center'); for (let i = 0; i < 3; i++) { const x = 178 + i * 62, y = h / 2, r = Math.min(h / 2 - 5, 17); c.beginPath(); c.arc(x, y, r + 2, 0, 7); c.fillStyle = '#16111f'; c.fill(); c.strokeStyle = '#8f8a9e'; c.lineWidth = .8; for (let k = 4; k <= r; k += 4) { c.beginPath(); c.arc(x, y, k, 0, 7); c.stroke(); } c.beginPath(); for (let k = 0; k < 8; k++) { c.moveTo(x, y); c.lineTo(x + Math.cos(k * .785) * r, y + Math.sin(k * .785) * r); } c.stroke(); } vents(c, 96, 8, 48, h - 16); return; }
  txt(c, d.m.full, X + 5, 6.6, s.u > 1 ? 5 : 3.9, ink, 'left', 700);
  if (s.look === 'server') { for (let i = 0; i < 6; i++) { const x = 62 + i * 52, y = 12, q = h - 18; rr(c, x, y, 48, q, 1.6, grad(c, x, 0, x + 48, 0, '#4b4266', '#2d2643')); vents(c, x + 5, y + 6, 34, q - 26, 'rgba(0,0,0,.55)'); rr(c, x + 5, y + q - 14, 38, 8, 1.2, '#1a1428'); c.fillStyle = '#9b78ff'; c.fillRect(x + 8, y + q - 11.5, 12, 3); } }
  else if (s.look === 'silver' || s.look === 'red' || d.model === 'NE40E') vents(c, X + 6, s.u > 1 ? h - 9 : h - 7, 20, 5, 'rgba(0,0,0,.4)'); else vents(c, 300, 7, 88, 30, 'rgba(0,0,0,.32)');
  for (const l of s.slots || []) { rr(c, l.x, l.y, l.w, l.h, .8, grad(c, 0, l.y, 0, l.y + l.h, l.card ? '#f1f0f6' : '#cbc9d6', l.card ? '#bdbaca' : '#a19eaf')); c.strokeStyle = 'rgba(20,12,40,.45)'; c.lineWidth = .5; c.strokeRect(l.x, l.y, l.w, l.h); screw(c, l.x + 3.4, l.y + l.h / 2, 1.8); screw(c, l.x + l.w - 3.4, l.y + l.h / 2, 1.8); if (l.card) txt(c, l.card, l.x + 8, l.y + 2.6, 2.6, '#241a3a'); else txt(c, 'SLOT ' + l.n, l.x + l.w / 2, l.y + l.h / 2, 3.2, 'rgba(36,26,58,.45)', 'center'); }
  const P = s.front.filter(q => q.k === 'p' && !(s.slots || []).some(l => l.card && q.y > l.y && q.y < l.y + l.h && q.x > l.x && q.x < l.x + l.w)); if (P.length > 5 && (s.look === 'grey' || s.look === 'teal' || s.look === 'dark')) { const x0 = Math.min(...P.map(q => q.x)) - 10, main = P.filter(q => q.x < 400), x1 = Math.max(...main.map(q => q.x)) + 10; rr(c, x0, 5.2, x1 - x0, 33.2, 1.6, 'rgba(18,10,36,.16)'); }
  for (const q of s.front) if (q.k === 'p') { drawJack(c, q); const n = q.p.replace(/^\D+/, ''), up = q.y < h / 2, small = P.length > 5; txt(c, small ? String(N(q.p)) : q.p.replace(/^.*Ethernet/, x => (x.startsWith('G') ? 'GE' : 'E')).replace('Serial', 'S'), q.x, small ? (up ? 4 : h - 3) : q.y + (q.m === 'serial' ? 10 : 11.5), small ? 2.7 : 2.9, ink, 'center'); void n; } else if (q.k === 'con') { drawJack(c, { ...q, m: 'rj45' }); rr(c, q.x + 9, q.y - 2.6, 8.4, 5.2, .8, '#3f7df0'); txt(c, 'CON', q.x + 13.2, q.y + .1, 3, '#fff', 'center', 700); }
  if (s.usb) { rr(c, s.usb[0], s.usb[1], 6, 13, .6, '#d9d7e2'); rr(c, s.usb[0] + 1, s.usb[1] + 1, 4, 11, .4, '#0b0713'); c.fillStyle = '#efeef5'; c.fillRect(s.usb[0] + 1.5, s.usb[1] + 2, 1.3, 9); }
  txt(c, 'PWR', 30, s.u > 1 ? 16 : 12.6, 2.6, ink); txt(c, 'SYS', 30, s.u > 1 ? 22 : 17.4, 2.6, ink);
}
export const lampsOf = s => (s.t === 'rack' ? [[27, s.u > 1 ? 16 : 12.6, 'pwr'], [27, s.u > 1 ? 22 : 17.4, 'sys']] : []);

// ---- things on the table and on the wall
export function drawTable(c, d, s) {
  if (s.t === 'pc') {
    rr(c, 52, 152, 62, 6, 2, '#1c1530'); c.fillStyle = grad(c, 0, 126, 0, 154, '#4a4165', '#2a233e'); c.fillRect(75, 124, 16, 30); rr(c, 2, 2, 164, 124, 6, grad(c, 0, 0, 0, 124, '#5b5178', '#2c2441')); rr(c, 8, 8, 152, 104, 2, '#0b0716'); txt(c, d.name, 84, 119, 6, '#d9ccff', 'center');
    rr(c, 14, 166, 122, 26, 4, grad(c, 0, 166, 0, 192, '#4a4165', '#2b243f')); c.fillStyle = 'rgba(255,255,255,.18)'; for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) c.fillRect(18 + i * 9.6, 170 + r * 7, 7.8, 5); rr(c, 145, 170, 14, 21, 7, '#5b5178');
    rr(c, 174, 2, 62, 200, 5, grad(c, 174, 0, 236, 0, '#6a5f8a', '#443a60', '#2d2543')); rr(c, 179, 42, 52, 78, 3, 'rgba(0,0,0,.25)'); vents(c, 185, 50, 40, 62, 'rgba(0,0,0,.45)'); rr(c, 181, 128, 49, 70, 3, '#1b1430'); txt(c, 'LAN', 190, 134, 4.4, '#bdb1dc', 'center'); drawJack(c, s.front[0]); inlet(c, 206, 180, .82);
  } else if (s.t === 'sta') { rr(c, 10, 2, 190, 112, 6, grad(c, 0, 0, 0, 112, '#cfc6e8', '#8f84b0')); rr(c, 16, 8, 178, 98, 2, '#0b0716'); c.beginPath(); c.moveTo(4, 118); c.lineTo(206, 118); c.lineTo(210, 146); c.lineTo(0, 146); c.closePath(); c.fillStyle = grad(c, 0, 118, 0, 146, '#d9d2ee', '#a59bc6'); c.fill(); c.fillStyle = 'rgba(30,18,60,.65)'; for (let r = 0; r < 2; r++) for (let i = 0; i < 16; i++) c.fillRect(14 + i * 11.6, 121 + r * 6, 9.6, 4.4); }
  else if (s.t === 'phone') { rr(c, 2, 2, 70, 134, 10, grad(c, 0, 0, 0, 134, '#cfc6e8', '#8f84b0')); rr(c, 6, 10, 62, 110, 4, '#0b0716'); }
  else if (s.t === 'ap') { rr(c, 20, 2, 140, 90, 26, grad(c, 0, 0, 0, 92, '#ffffff', '#cfcadd')); rr(c, 40, 14, 100, 62, 20, 'rgba(120,100,170,.1)'); txt(c, d.m.full, 90, 70, 6, '#6b5f8c', 'center'); rr(c, 46, 96, 118, 32, 4, grad(c, 0, 96, 0, 128, '#d9d5e6', '#a8a2bb')); for (const q of s.front) if (q.k === 'p') drawJack(c, q); inlet(c, 124, 112, .52); }
  else if (s.t === 'cloud') { rr(c, 2, 2, s.w - 4, s.h - 4, 9, grad(c, 0, 0, 0, s.h, '#eef7ff', '#b9d6ee')); rr(c, 10, 60, s.w - 20, 48, 5, '#dbeaf7'); txt(c, d.name, s.w / 2, 20, 9, '#24416b', 'center', 700); txt(c, d.host.internet ? 'INTERNET' : 'LAB SERVER', s.w / 2, 36, 6.4, '#4a78a8', 'center'); for (const q of s.front) drawJack(c, q); }
}
// the screen of a PC, laptop or phone
export function drawScreen(c, d, s, st, k) {
  const [x, y, w, h] = s.t === 'pc' ? [8, 8, 152, 104] : s.t === 'sta' ? [16, 8, 178, 98] : [6, 10, 62, 110]; if (st === 'off') return; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = grad(c, x, y, x + w, y + h, '#3a2290', '#1c1046', '#0f6b63'); c.fillRect(x, y, w, h); if (st === 'boot') { c.strokeStyle = '#c8ff2e'; c.lineWidth = 3; c.beginPath(); c.arc(x + w / 2, y + h / 2, 11, k * 7, k * 7 + 4.2); c.stroke(); } else { const a = d.ifs?.get(d.ports[0]?.name)?.ip[0]?.a, t = a ? [24, 16, 8, 0].map(z => (a >>> z) & 255).join('.') : '0.0.0.0', f = s.t === 'phone' ? 7.4 : 12.5; txt(c, d.name, x + w / 2, y + h / 2 - 10, f * 1.1, '#fff', 'center', 700); txt(c, t, x + w / 2, y + h / 2 + 8, f, a ? '#c8ff2e' : '#ffb83d', 'center', 600); if (s.t !== 'phone') { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x, y + h - 11, w, 11); c.fillStyle = '#c8ff2e'; c.fillRect(x + 4, y + h - 8.5, 6, 6); } } c.fillStyle = 'rgba(255,255,255,.07)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w * .62, y); c.lineTo(x + w * .3, y + h); c.lineTo(x, y + h); c.fill(); c.restore();
}
export { rr, grad, txt, screw, vents };

// ---- plugs; a is the angle the cord leaves by
export function drawPlug(c, q, kind, col) {
  c.save(); c.translate(q.x, q.y); const k = q.sc || 1; c.scale(k, k);
  if (kind === 'copper' || kind === 'console') { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-5.4, -2, 11.6, 12); rr(c, -5.5, -4.6, 11, 9, 1, grad(c, 0, -4, 0, 5, 'rgba(236,242,255,.96)', 'rgba(170,184,214,.96)')); c.fillStyle = '#c79a43'; for (let i = 0; i < 8; i++) c.fillRect(-3.7 + i * 1.02, -3.9, .5, 2.6); rr(c, -4.8, 1.6, 9.6, 11, 2, kind === 'console' ? '#2f6df0' : col); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(-3.6, 3, 1.4, 8); }
  else if (kind === 'fiber') { rr(c, -6.4, -4.2, 12.8, 9, 1, '#1f4fd0'); c.fillStyle = '#cfe0ff'; c.fillRect(-4.6, -3, 3.4, 5); c.fillRect(1.2, -3, 3.4, 5); rr(c, -5.6, 4, 4.4, 9, 1.4, '#e9edf7'); rr(c, 1.2, 4, 4.4, 9, 1.4, '#e9edf7'); }
  else if (kind === 'serial') { rr(c, -14, -6.4, 28, 14, 2, grad(c, 0, -6, 0, 8, '#5b5178', '#2a233e')); screw(c, -11, 0, 2); screw(c, 11, 0, 2); rr(c, -6, 6, 12, 10, 2, '#1c1530'); }
  else if (kind === 'power') { rr(c, -11, -9, 22, 18, 3, grad(c, 0, -9, 0, 9, '#4a4458', '#1c1826')); rr(c, -5, 7, 10, 10, 2.4, '#14101c'); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(-9, -7, 18, 1.4); }
  else if (kind === 'wall') { c.beginPath(); c.arc(0, 0, 12, 0, 7); c.fillStyle = grad(c, 0, -12, 0, 12, '#4a4458', '#1c1826'); c.fill(); rr(c, -5, 6, 10, 13, 3, '#14101c'); c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.arc(0, -2, 6, 0, 7); c.fill(); }
  c.restore();
}
