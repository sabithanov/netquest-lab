// The topology view: devices, cables, notes and areas on an SVG canvas; mouse, touch and keyboard; moving packets.
import { deviceArt, icon } from './icons.js';
import { t, esc } from './i18n.js';
import { RANGE, IP } from '../engine/index.js';
import { rifOf, forwarding, carries } from '../engine/l2.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (n, a = {}, p = null) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) if (v !== null && v !== undefined) e.setAttribute(k, v); p?.appendChild(e); return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Topo {
  constructor(app, stage) {
    this.app = app; this.stage = stage; this.v = { x: 0, y: 0, z: 1 }; this.nodes = new Map(); this.lines = new Map(); this.sel = new Set(); this.tool = 'select'; this.first = null; this.ptr = new Map(); this.busyFx = 0;
    stage.innerHTML = '<div id="dots"></div>'; this.dots = stage.firstChild; this.svg = el('svg', { id: 'cv' }, stage); this.world = el('g', {}, this.svg); this.L = {}; for (const k of ['zones', 'cover', 'links', 'nodes', 'notes', 'labels', 'fx']) this.L[k] = el('g', { class: 'l-' + k }, this.world);
    this.svg.addEventListener('pointerdown', e => this.down(e)); addEventListener('pointermove', e => this.move(e)); addEventListener('pointerup', e => this.up(e)); addEventListener('pointercancel', e => this.up(e, true)); this.svg.addEventListener('wheel', e => { e.preventDefault(); this.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016))); }, { passive: false }); this.svg.addEventListener('dblclick', e => this.dbl(e)); this.svg.addEventListener('contextmenu', e => { e.preventDefault(); this.context(e); });
    new ResizeObserver(() => this.place()).observe(stage);
  }
  get net() { return this.app.net; } get meta() { return this.app.meta; } get k() { return this.meta.opts.scale || 1; }

  // ---- the window onto the drawing
  place() { const { x, y, z } = this.v; this.world.setAttribute('transform', `translate(${x} ${y}) scale(${z})`); const s = 26 * z * (z < .55 ? 2 : 1); this.dots.style.backgroundSize = `${s}px ${s}px`; this.dots.style.backgroundPosition = `${x % s}px ${y % s}px`; this.app.onZoom?.(z); this.placeBar(); }
  rect() { return this.stage.getBoundingClientRect(); }
  toWorld(cx, cy) { const r = this.rect(); return [(cx - r.left - this.v.x) / this.v.z, (cy - r.top - this.v.y) / this.v.z]; }
  toScreen(x, y) { const r = this.rect(); return [x * this.v.z + this.v.x + r.left, y * this.v.z + this.v.y + r.top]; }
  zoomAt(cx, cy, f) { const r = this.rect(), z = Math.max(.18, Math.min(4, this.v.z * f)), k = z / this.v.z, x = cx - r.left, y = cy - r.top; this.v = { z, x: x - (x - this.v.x) * k, y: y - (y - this.v.y) * k }; this.place(); }
  zoomBy(f) { const r = this.rect(); this.glide({ ...this.after(r.left + r.width / 2, r.top + r.height / 2, f) }); }
  after(cx, cy, f) { const r = this.rect(), z = Math.max(.18, Math.min(4, this.v.z * f)), k = z / this.v.z, x = cx - r.left, y = cy - r.top; return { z, x: x - (x - this.v.x) * k, y: y - (y - this.v.y) * k }; }
  glide(to, ms = 420) { if (calm) { this.v = to; this.place(); return; } const a = { ...this.v }, t0 = performance.now(); cancelAnimationFrame(this.gl); const f = now => { const q = Math.min(1, (now - t0) / ms), e = 1 - (1 - q) ** 3; this.v = { x: a.x + (to.x - a.x) * e, y: a.y + (to.y - a.y) * e, z: a.z + (to.z - a.z) * e }; this.place(); if (q < 1) this.gl = requestAnimationFrame(f); }; this.gl = requestAnimationFrame(f); }
  bounds() { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; const g = (x, y, X, Y) => { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, X); d = Math.max(d, Y); }; for (const n of this.net.devices) g(n.x - 48, n.y - 46, n.x + 48, n.y + 58); for (const n of this.meta.notes) g(n.x, n.y, n.x + n.w, n.y + (n.h || 20)); for (const n of this.meta.shapes) g(n.x, n.y, n.x + n.w, n.y + n.h); return a > c ? null : [a, b, c, d]; }
  fitView() { const b = this.bounds(), R = this.rect(), r = { width: R.width - (this.pad || 0), height: R.height }, top = 14, bot = 84; if (!b) return { x: r.width / 2, y: r.height / 2, z: 1 }; const w = b[2] - b[0], h = b[3] - b[1], z = Math.min(1.35, (r.width - 40) / w, (r.height - top - bot) / h); return { z, x: (r.width - w * z) / 2 - b[0] * z, y: top + (r.height - top - bot - h * z) / 2 - b[1] * z }; }
  fit(now) { const v = this.fitView(); if (now) { this.v = v; this.place(); } else this.glide(v, 550); }

  // ---- drawing
  render() { for (const k of Object.keys(this.L)) this.L[k].replaceChildren(); this.nodes.clear(); this.lines.clear(); this.sel.clear(); this.first = null; this.meta.shapes.forEach(s => this.drawShape(s)); this.meta.notes.forEach(n => this.drawNote(n)); for (const d of this.net.devices) this.drawNode(d); for (const l of this.net.links) this.drawLink(l); this.status(); this.placeBar(); }
  drawNode(d, fresh) {
    const g = el('g', { class: 'node' + (fresh ? ' in' : ''), 'data-id': d.id }, this.L.nodes), k = this.k; g.dev = d;
    g.innerHTML = `<circle r="${36 * k}" fill="transparent"/><ellipse class="foot" cy="${25 * k}" rx="${30 * k}" ry="${11 * k}"/><ellipse class="halo" cy="${14 * k}" rx="${41 * k}" ry="${23 * k}"/><circle class="ring" cx="${-14 * k / .577 * 0}" cy="0" r="${40 * k}" pathLength="100" stroke-dasharray="0 100"/><g transform="scale(${k})"><g class="art">${deviceArt(d.m.icon)}</g></g><text class="name"></text><text class="sub"></text>`;
    g.querySelector('.ring').setAttribute('transform', `translate(0 ${14 * k})`); g.name_ = g.querySelector('.name'); g.sub_ = g.querySelector('.sub'); g.ring = g.querySelector('.ring'); this.nodes.set(d.id, g); this.putNode(d); if (fresh) setTimeout(() => g.classList.remove('in'), 650); return g;
  }
  putNode(d) {
    const g = this.nodes.get(d.id); if (!g) return; const k = this.k; g.setAttribute('transform', `translate(${d.x} ${d.y})`); g.name_.textContent = d.name;
    if (d.lab) { g.name_.style.textAnchor = 'start'; g.name_.setAttribute('x', d.lab[0]); g.name_.setAttribute('y', d.lab[1] + 12); } else { g.name_.style.textAnchor = ''; g.name_.setAttribute('x', 0); g.name_.setAttribute('y', 50 * k); g.sub_.setAttribute('y', 63 * k); }
  }
  geom(l) {                                                                       // both ends of a cable; cables between the same devices run side by side
    const A = l.a.dev, B = l.b.dev, par = this.net.links.filter(x => (x.a.dev === A && x.b.dev === B) || (x.a.dev === B && x.b.dev === A)), i = par.indexOf(l), off = (i - (par.length - 1) / 2) * 15 * this.k, flip = A.id < B.id ? 1 : -1;
    const dx = B.x - A.x, dy = B.y - A.y, n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n, px = -uy * off * flip, py = ux * off * flip, R = 33 * this.k, trim = Math.min(R / Math.hypot(ux, uy * 1.15), n * .3), cy = 6 * this.k;
    return { x1: A.x + ux * trim + px, y1: A.y + uy * trim + py + cy, x2: B.x - ux * trim + px, y2: B.y - uy * trim + py + cy, ux, uy, n };
  }
  drawLink(l, fresh) {
    const g = el('g', { class: 'link ' + l.kind + (fresh ? ' new' : ''), 'data-id': l.id }, this.L.links); g.link = l; g.innerHTML = '<path class="hit"/><path class="sh"/><path class="w"/><path class="flow"/><circle class="e a" r="4.200"/><circle class="e b" r="4.200"/>'; const lb = el('g', {}, this.L.labels); lb.innerHTML = '<text class="plabel"></text><text class="plabel"></text>'; g.lb = lb; this.lines.set(l.id, g); this.putLink(l); if (l.color) g.querySelector('.w').style.stroke = l.color; if (fresh) setTimeout(() => g.classList.remove('new'), 600); return g;
  }
  putLink(l) {
    const g = this.lines.get(l.id); if (!g) return; const m = this.geom(l), d = `M${m.x1} ${m.y1}L${m.x2} ${m.y2}`, len = Math.hypot(m.x2 - m.x1, m.y2 - m.y1); g.style.setProperty('--len', len); for (const p of g.querySelectorAll('path')) p.setAttribute('d', d); const [a, b] = g.querySelectorAll('circle'); const low = (d, s) => (s * m.uy > .5 && !d.lab ? (d.kind === 'host' || d.kind === 'cloud' ? 34 : 20) * this.k : 0), la = Math.min(low(l.a.dev, 1), len * .2), lb = Math.min(low(l.b.dev, -1), len * .2), q = Math.min(9, len * .12); a.setAttribute('cx', m.x1 + m.ux * (q + la)); a.setAttribute('cy', m.y1 + m.uy * (q + la)); b.setAttribute('cx', m.x2 - m.ux * (q + lb)); b.setAttribute('cy', m.y2 - m.uy * (q + lb));
    const [ta, tb] = g.lb.children, side = Math.abs(m.ux) > .8 ? [0, -10] : [m.ux * m.uy >= 0 ? 26 : -26, 0], w = Math.abs(m.uy) > .94 ? [30, 0] : side, k = Math.min(30, len * .26); ta.textContent = l.a.short.replace('Serial', 'S'); tb.textContent = l.b.short.replace('Serial', 'S');
    g.at = [{ e: ta, x: m.x1 + w[0], y: m.y1 + w[1], ux: m.ux, uy: m.uy, k: k + la, len }, { e: tb, x: m.x2 + w[0], y: m.y2 + w[1], ux: -m.ux, uy: -m.uy, k: k + lb, len }]; if (!this.lay) this.lay = requestAnimationFrame(() => { this.lay = 0; this.labels(); });
  }
  // port names slide along their cable until they do not cover each other
  labels() {
    const done = []; for (const g of this.lines.values()) for (const q of g.at || []) { const w = q.e.textContent.length * 6.4 + 4; let p = null; for (const f of [0, 13, 26, 40, 55]) { const s = Math.min(q.k + f, q.len * .46), x = q.x + q.ux * s, y = q.y + q.uy * s; p = [x - w / 2, y - 6, x + w / 2, y + 6, x, y]; if (!done.some(o => p[0] < o[2] && p[2] > o[0] && p[1] < o[3] && p[3] > o[1])) break; } done.push(p); q.e.setAttribute('x', p[4]); q.e.setAttribute('y', p[5]); }
  }
  relink(d) { const seen = new Set(); for (const p of d.ports) if (p.link) { const o = p.link.a === p ? p.link.b.dev : p.link.a.dev; for (const l of this.net.links) if (!seen.has(l) && ((l.a.dev === d && l.b.dev === o) || (l.b.dev === d && l.a.dev === o))) { seen.add(l); this.putLink(l); } } this.airs(); }
  drawShape(s) { const g = el('g', { class: 'zone' }, this.L.zones); g.shape = s; s.$g = g; this.putShape(s); }
  putShape(s) { const g = s.$g, dk = document.documentElement.dataset.theme !== 'light', st = `fill="${s.fill === false ? 'transparent' : s.c}" fill-opacity="${dk ? .2 : .42}" stroke="${s.c}" stroke-opacity="${dk ? .75 : 1}"`; const body = s.k === 'rect' ? `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="14" ${st}/>` : s.k === 'line' ? `<path d="M${s.x} ${s.y}L${s.x + s.w} ${s.y + s.h}" ${st}/>` : `<ellipse cx="${s.x + s.w / 2}" cy="${s.y + s.h / 2}" rx="${s.w / 2}" ry="${s.h / 2}" ${st}/>`; g.innerHTML = body + (this.sel.has(s) ? `<circle class="hnd" cx="${s.x + s.w}" cy="${s.y + s.h}" r="7"/>` : ''); g.classList.toggle('sel', this.sel.has(s)); }
  drawNote(n) { const g = el('g', { class: 'note' }, this.L.notes); g.note = n; n.$g = g; this.putNote(n); }
  putNote(n) {
    const g = n.$g, L = n.t.split('\n'), long = Math.max(3, ...L.map(x => x.length)), fs = Math.min(n.s || 12, Math.max(7, (n.w || 200) / (long * .6))), lh = n.h && L.length ? Math.min(fs * 1.45, Math.max(fs * 1.12, n.h / L.length)) : fs * 1.32, w = Math.max(n.w || 0, long * fs * .6) + 8, h = L.length * lh + 6; n.$w = w; n.$h = h; n.h ||= h;
    const dark = n.bg && n.bg !== '#ffffff', page = document.documentElement.dataset.theme !== 'light'; g.innerHTML = `<rect x="${n.x - 4}" y="${n.y - 3}" width="${w}" height="${h}" fill="${dark ? n.bg : page ? '#2a1b48' : '#ffffff'}" fill-opacity="${dark ? 1 : .8}" stroke="${dark ? 'none' : 'rgba(160,140,210,.35)'}"/>` + L.map((x, i) => `<text x="${n.x}" y="${n.y + fs + i * lh}" font-size="${fs}" font-family="var(--mono)" font-weight="500" fill="${dark ? n.c || '#1b0f33' : page ? '#f0e9ff' : n.c || '#1b0f33'}">${esc(x)}</text>`).join(''); g.classList.toggle('sel', this.sel.has(n));
  }
  airs() {                                                                        // radio links and coverage
    const C = this.L.cover; const want = []; for (const d of this.net.devices) { if (d.kind === 'ap' && d.vaps?.length && this.net.running(d)) want.push(`<ellipse class="cover" cx="${d.x}" cy="${d.y}" rx="${RANGE}" ry="${RANGE}"/>`); if (d.assoc) want.push(`<g class="link air up"><path class="w" d="M${d.x} ${d.y}L${d.assoc.ap.x} ${d.assoc.ap.y}"/></g>`); } const s = want.join(''); if (C.$s !== s) { C.$s = s; C.innerHTML = s.replace('class="cover"', 'class="cover" fill="var(--cy)" fill-opacity=".045" stroke="var(--cy)" stroke-opacity=".5" stroke-dasharray="5 8"').replace(/class="cover"(?! fill)/g, 'class="cover" fill="var(--cy)" fill-opacity=".045" stroke="var(--cy)" stroke-opacity=".5" stroke-dasharray="5 8"'); }
  }
  // lamps of the devices and of the cables
  status() {
    const net = this.net, storms = new Set(net.loops?.() || []);
    for (const d of net.devices) {
      const g = this.nodes.get(d.id); if (!g) continue; const st = net.running(d) ? 'on' : net.booting(d) ? 'boot' : 'off'; if (g.st !== st) { const was = g.st; g.st = st; g.classList.remove('on', 'off', 'boot', 'ready'); g.classList.add(st); if (st === 'boot') { const s = Math.max(.1, d.bootEnd - net.now()); g.ring.animate([{ strokeDasharray: '0 100' }, { strokeDasharray: '100 0' }], { duration: s * 1000, fill: 'forwards' }); } else if (st === 'on' && was === 'boot') { g.classList.add('ready'); this.pulse(d.x, d.y + 14 * this.k); setTimeout(() => g.classList.remove('ready'), 600); } }
      const a = d.kind === 'host' && net.running(d) ? d.ifs?.get(d.ports[0]?.name)?.ip[0] : d.kind === 'cloud' ? d.ifs?.values().next().value?.ip[0] : null, s = a && !d.lab ? `${IP.str4(a.a)}/${a.l}` : ''; if (g.sub_.textContent !== s) g.sub_.textContent = s;
    }
    for (const l of net.links) {
      const g = this.lines.get(l.id); if (!g) continue; const up = l.a.up && l.b.up; if (g.up !== up) { g.up = up; g.classList.toggle('up', up); if (up && !calm) { const f = g.querySelector('.flow'); f.classList.remove('go'); void f.getBBox; requestAnimationFrame(() => f.classList.add('go')); } }
      g.classList.toggle('storm', storms.has(l)); [l.a, l.b].forEach((p, i) => { const e = g.children[4 + i], blk = up && this.blocked(p); e.setAttribute('class', `e ${i ? 'b' : 'a'}${up ? (blk ? ' blk' : ' up') : ''}`); });
    }
    if (storms.size && !this.stormy) this.app.toast(t('storm'), { bad: true }); this.stormy = storms.size > 0; this.airs();
  }
  blocked(p) { const r = p.dev.cfg && rifOf(p); if (!r || !r.l2 || !p.dev.stp?.[0]) return false; const vs = [...p.dev.vl].filter(v => carries(r, v)); return vs.length > 0 && vs.every(v => !forwarding(p.dev, r, v)); }

  // ---- effects
  pulse(x, y, c = 'var(--lime)') { if (calm) return; const e = el('ellipse', { cx: x, cy: y, rx: 20, ry: 11, fill: 'none', stroke: c, 'stroke-width': 3 }, this.L.fx); e.animate([{ rx: '20px', ry: '11px', opacity: .9 }, { rx: '86px', ry: '49px', opacity: 0 }], { duration: 750, easing: 'cubic-bezier(.1,.7,.2,1)' }).onfinish = () => e.remove(); }
  path(trail) { const P = []; for (const s of trail || []) { const a = s.from; let b, m = null; if (s.port) { const l = s.port.link; if (!l) continue; const A = l.a === s.port; b = A ? l.b.dev : l.a.dev; const g = this.geom(l); m = A ? [[g.x1, g.y1], [g.x2, g.y2]] : [[g.x2, g.y2], [g.x1, g.y1]]; } else b = s.to; if (!a || !b) continue; if (!P.length) P.push([a.x, a.y]); if (m) P.push(...m); P.push([b.x, b.y]); } return P; }
  // a glowing packet runs along a path of points
  run(P, color, speed = 1) {
    if (P.length < 2 || calm || document.hidden || this.busyFx > 26) return Promise.resolve(); this.busyFx++; const seg = [], S = []; let L = 0; for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); seg.push(d); S.push(L); L += d; }
    const g = el('g', { class: 'pk' }, this.L.fx); g.style.setProperty('--k', color); const n = 9, dots = Array.from({ length: n }, (_, i) => el('circle', { class: 'g', r: (7.500 - i * .7) * (i ? .72 : 1), opacity: i ? .5 - i * .05 : .4 }, g)), head = el('circle', { class: 'c', r: 4.200 }, g), dur = Math.max(260, Math.min(1500, L / 1.050)) / speed, at = s => { s = Math.max(0, Math.min(L, s)); let i = seg.length - 1; while (i > 0 && S[i] > s) i--; const q = seg[i] ? (s - S[i]) / seg[i] : 0; return [P[i][0] + (P[i + 1][0] - P[i][0]) * q, P[i][1] + (P[i + 1][1] - P[i][1]) * q]; }, t0 = performance.now();
    return new Promise(done => { const f = now => { const q = Math.min(1, (now - t0) / dur), s = q * L; const [x, y] = at(s); head.setAttribute('cx', x); head.setAttribute('cy', y); dots.forEach((c, i) => { const [a, b] = at(s - i * 8); c.setAttribute('cx', a); c.setAttribute('cy', b); }); if (q < 1) requestAnimationFrame(f); else { g.remove(); this.busyFx--; done([x, y]); } }; requestAnimationFrame(f); });
  }
  async packet({ from, r, kind }) {
    if (!r || !this.app.isTopo()) return; const col = { icmp: '#c8ff2e', http: '#ffb83d', telnet: '#66e4ff', ssh: '#66e4ff', ftp: '#ff9d4d', mcast: '#ff7ad9', mpls: '#b99bff', radius: '#ffd24d', hwtacacs: '#ffd24d' }[kind] || '#c8ff2e'; void from;
    if (r.ok) { const a = r.out?.trail || r.trail, b = r.back?.trail; const e = await this.run(this.path(a), col); if (e) this.spark(e[0], e[1], col); if (b?.length) await this.run(this.path(b), '#66e4ff'); return; }
    if (r.dir === 'back') { await this.run(this.path(r.out?.trail), col); const e = await this.run(this.path(r.trail), '#66e4ff'); const d = r.dev; this.boom(...(e || [d.x, d.y])); return; } const e = await this.run(this.path(r.trail), col); this.boom(...(e || [r.dev.x, r.dev.y]));
  }
  spark(x, y, c) { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, e = el('circle', { cx: x, cy: y, r: 2.600, fill: c }, this.L.fx); e.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * 34}px,${Math.sin(a) * 24}px)`, opacity: 0 }], { duration: 420, easing: 'ease-out' }).onfinish = () => e.remove(); } }
  boom(x, y) { if (calm) return; const g = el('g', { class: 'boom', transform: `translate(${x} ${y})` }, this.L.fx); g.innerHTML = '<circle r="15" fill="var(--red)" opacity=".28"/><path d="M-7-7L7 7M7-7L-7 7" stroke="var(--red)" stroke-width="5" stroke-linecap="round"/>'; g.animate([{ opacity: 0, scale: .3 }, { opacity: 1, scale: 1.25, offset: .3 }, { opacity: 1, scale: 1, offset: .7 }, { opacity: 0, scale: .8 }], { duration: 900 }).onfinish = () => g.remove(); }

  // ---- selection and its little bar
  select(l, add = false) { if (!add) this.sel.clear(); for (const x of l) { if (add && this.sel.has(x)) this.sel.delete(x); else this.sel.add(x); } for (const g of this.nodes.values()) g.classList.toggle('sel', this.sel.has(g.dev)); for (const g of this.lines.values()) g.classList.toggle('sel', this.sel.has(g.link)); this.meta.shapes.forEach(s => this.putShape(s)); this.meta.notes.forEach(n => n.$g.classList.toggle('sel', this.sel.has(n))); this.bar(); }
  bar() {
    this.barEl?.remove(); this.barEl = null; if (this.sel.size !== 1 || this.tool !== 'select') return; const o = [...this.sel][0], b = document.createElement('div'); b.className = 'bar'; const add = (ic, k, f, c = '') => { const x = document.createElement('button'); x.className = 'ib ' + c; x.innerHTML = icon(ic, 18); x.title = x.ariaLabel = t(k); x.onclick = f; b.append(x); };
    if (o.ports) { if (o.cfg) add('cli', 'cli', () => this.app.openCli(o)); if (o.kind !== 'cloud' && o.kind !== 'hub' || true) add('power', o.on ? 'stop' : 'start', () => { this.app.power(o); this.bar(); }, o.on ? 'on' : ''); if (!o.m.wireless) add('cable', 'cable', () => { this.app.setTool('auto'); this.startCable(o); }); add('gear', 'settings', () => this.app.openDevice(o)); add('trash', 'del', () => this.app.remove([o]), 'bad'); }
    else if (o.a && o.b) add('trash', 'toBack', () => this.app.remove([o]), 'bad'); else { if (o.t !== undefined) add('edit', 'editText', () => this.app.editNote(o)); add('sun', 'color', e => this.app.colorMenu(o, e.currentTarget)); add('trash', 'del', () => this.app.remove([o]), 'bad'); } this.stage.append(b); this.barEl = b; this.placeBar();
  }
  placeBar() { const b = this.barEl; if (!b || !this.sel.size) return; const o = [...this.sel][0], r = this.rect(); let x, y; if (o.ports) { [x, y] = [o.x, o.y - 44 * this.k]; } else if (o.a && o.b) { const g = this.geom(o); [x, y] = [(g.x1 + g.x2) / 2, (g.y1 + g.y2) / 2 - 12]; } else [x, y] = [o.x + (o.$w || o.w) / 2, o.y - 6]; const sx = x * this.v.z + this.v.x, sy = y * this.v.z + this.v.y - 46, w = b.offsetWidth / 2 + 6; b.style.left = Math.max(w, Math.min(r.width - w, sx)) + 'px'; b.style.top = Math.max(6, Math.min(r.height - 110, sy)) + 'px'; }

  // ---- tools
  setTool(tool) { this.tool = tool; this.svg.setAttribute('class', tool === 'select' ? '' : 't-cable'); this.first = null; this.rub?.remove(); this.rub = null; for (const g of this.nodes.values()) g.classList.remove('pick'); this.bar(); }
  startCable(d, port = null) { this.first = { d, port }; this.nodes.get(d.id)?.classList.add('pick'); this.rub ??= el('path', { class: 'rub' }, this.L.fx); this.rub.setAttribute('d', `M${d.x} ${d.y}L${d.x} ${d.y}`); }
  hitAt(e) { const p = document.elementFromPoint(e.clientX, e.clientY); return p?.closest?.('.node') || p?.closest?.('.link') || p?.closest?.('.note') || p?.closest?.('.zone') || null; }
  async tapDevice(d, e) {
    if (d.m.wireless) { this.app.toast(t('wifiNoCable', { n: d.name })); return; } const media = this.tool === 'auto' ? null : this.tool; const pick = async (o, other) => (media === null ? this.app.autoPort(o, other) : this.app.pickPort(o, e, media, other));
    if (!this.first) { const p = media === null ? null : await pick(d); if (media !== null && !p) return; this.startCable(d, p); return; } const f = this.first; if (f.d === d) { this.setTool(this.tool); return; }
    let a = f.port, b; if (media === null) { [a, b] = this.app.autoPair(f.d, d); } else b = await pick(d, a); if (!a || !b) { if (media === null) this.app.toast(t('noPorts'), { bad: true }); return; } this.app.connect(a, b); this.setTool(this.tool);
  }

  // ---- pointer
  down(e) {
    if (e.button === 1 || (e.button === 0 && e.altKey)) e.preventDefault(); this.app.closeMenus(); this.svg.setPointerCapture?.(e.pointerId); this.ptr.set(e.pointerId, [e.clientX, e.clientY]); if (this.ptr.size === 2) { this.act = { k: 'pinch' }; const [a, b] = [...this.ptr.values()]; this.pin = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; return; } if (this.ptr.size > 2) return;
    const [x, y] = this.toWorld(e.clientX, e.clientY), g = e.button === 1 ? null : e.target.closest('.node,.link,.note,.zone'), base = { sx: e.clientX, sy: e.clientY, x, y, moved: false, e };
    if (e.button === 2) { this.act = null; return; } if (this.tool === 'note') { this.app.addNote(x, y); this.app.setTool('select'); this.act = null; return; } if (this.tool === 'rect' || this.tool === 'ellipse') { this.act = { ...base, k: 'draw', s: { k: this.tool, x, y, w: 1, h: 1, c: '#9b78ff', fill: true } }; this.meta.shapes.push(this.act.s); this.drawShape(this.act.s); return; }
    if (this.tool !== 'select') { this.act = g?.dev ? { ...base, k: 'cable', d: g.dev } : { ...base, k: 'pan', v: { ...this.v } }; if (g?.dev && !this.first && this.tool === 'auto') this.act.from = g.dev; return; }
    if (e.target.classList.contains('hnd')) { const s = g.shape; this.act = { ...base, k: 'size', s, w: s.w, h: s.h }; return; }
    if (g && (g.dev || g.note || g.shape)) { const o = g.dev || g.note || g.shape; if (!this.sel.has(o)) this.select([o], e.shiftKey); else if (e.shiftKey) this.select([o], true); this.act = { ...base, k: 'move', o, was: [...this.sel].filter(q => q.x !== undefined).map(q => [q, q.x, q.y]) }; return; } if (g?.link) { this.select([g.link], e.shiftKey); this.act = { ...base, k: 'none' }; return; }
    this.act = e.shiftKey ? { ...base, k: 'marq', r: el('rect', { class: 'marq' }, this.L.fx) } : { ...base, k: 'pan', v: { ...this.v } }; if (this.act.k === 'pan') this.svg.classList.add('pan');
  }
  move(e) {
    if (this.ptr.has(e.pointerId)) this.ptr.set(e.pointerId, [e.clientX, e.clientY]); if (this.rub && this.first) { const [x, y] = this.toWorld(e.clientX, e.clientY); this.rub.setAttribute('d', `M${this.first.d.x} ${this.first.d.y}L${x} ${y}`); } const a = this.act; if (!a) return;
    if (a.k === 'pinch') { if (this.ptr.size < 2) return; const [p, q] = [...this.ptr.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]), x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2; this.v.x += x - this.pin.x; this.v.y += y - this.pin.y; this.zoomAt(x, y, d / this.pin.d); this.pin = { d, x, y }; return; }
    if (!a.moved && Math.hypot(e.clientX - a.sx, e.clientY - a.sy) < 4) return; a.moved = true; const [x, y] = this.toWorld(e.clientX, e.clientY), dx = x - a.x, dy = y - a.y;
    if (a.k === 'pan') { this.v.x = a.v.x + e.clientX - a.sx; this.v.y = a.v.y + e.clientY - a.sy; this.place(); } else if (a.k === 'cable' && a.from && !this.first) this.startCable(a.from); else if (a.k === 'move') { for (const [o, ox, oy] of a.was) { o.x = Math.round(ox + dx); o.y = Math.round(oy + dy); if (o.ports) { this.nodes.get(o.id)?.classList.add('drag'); this.putNode(o); this.relink(o); } else if (o.t !== undefined) this.putNote(o); else this.putShape(o); } this.placeBar(); }
    else if (a.k === 'draw') { a.s.x = Math.min(a.x, x); a.s.y = Math.min(a.y, y); a.s.w = Math.abs(dx); a.s.h = Math.abs(dy); this.putShape(a.s); } else if (a.k === 'size') { a.s.w = Math.max(20, a.w + dx); a.s.h = Math.max(20, a.h + dy); this.putShape(a.s); } else if (a.k === 'marq') { a.box = [Math.min(a.x, x), Math.min(a.y, y), Math.abs(dx), Math.abs(dy)]; ['x', 'y', 'width', 'height'].forEach((k, i) => a.r.setAttribute(k, a.box[i])); }
  }
  up(e, cancel) {
    const had = this.ptr.delete(e.pointerId), a = this.act; if (!had) return; if (a?.k === 'pinch') { if (!this.ptr.size) this.act = null; return; } this.act = null; this.svg.classList.remove('pan'); if (!a || cancel) return;
    if (a.k === 'pan' && !a.moved) { if (this.first) this.setTool(this.tool); this.select([]); } else if (a.k === 'cable') { const g = this.hitAt(e); if (a.moved && this.first && g?.dev && g.dev !== a.d) this.tapDevice(g.dev, e); else if (!a.moved) this.tapDevice(a.d, e); else if (a.from) this.setTool(this.tool); }
    else if (a.k === 'move') { for (const g of this.nodes.values()) g.classList.remove('drag'); if (a.moved) { const now = a.was.map(([o]) => [o, o.x, o.y]), put = l => { for (const [o, x, y] of l) { o.x = x; o.y = y; if (o.ports) { this.putNode(o); this.relink(o); } else if (o.t !== undefined) this.putNote(o); else this.putShape(o); } this.net.touch(); }; this.app.did(() => put(a.was), () => put(now)); if (a.was.some(([o]) => o.kind === 'ap' || o.m?.wireless)) this.net.touch(); } else this.tap2(a, e); }
    else if (a.k === 'draw') { if (a.s.w < 12 || a.s.h < 12) { this.meta.shapes.splice(this.meta.shapes.indexOf(a.s), 1); a.s.$g.remove(); } else { const s = a.s; this.app.did(() => { this.meta.shapes.splice(this.meta.shapes.indexOf(s), 1); s.$g.remove(); }, () => { this.meta.shapes.push(s); this.drawShape(s); }); this.app.setTool('select'); this.select([s]); } } else if (a.k === 'size') { const s = a.s, w = s.w, h = s.h; this.app.did(() => { s.w = a.w; s.h = a.h; this.putShape(s); }, () => { s.w = w; s.h = h; this.putShape(s); }); } else if (a.k === 'marq') { a.r.remove(); if (a.box) { const [x, y, w, h] = a.box, inn = o => o.x > x && o.x < x + w && o.y > y && o.y < y + h; this.select([...this.net.devices.filter(inn), ...this.meta.notes.filter(inn)]); } }
  }
  // touch: the second tap on the same device opens it (dblclick does not come on every phone)
  tap2(a, e) { if (e.pointerType !== 'touch') return; const n = performance.now(); if (this.last?.o === a.o && n - this.last.t < 380) { this.last = null; this.openO(a.o); } else this.last = { o: a.o, t: n }; }
  openO(o) { if (o.ports) this.app.openDefault(o); else if (o.t !== undefined) this.app.editNote(o); }
  // the pointer is captured by the drawing, so the element under it is asked for by its place
  under(e, q) { return document.elementFromPoint(e.clientX, e.clientY)?.closest(q); }
  dbl(e) { if (this.tool !== 'select') return; const g = this.under(e, '.node,.note'); if (g) this.openO(g.dev || g.note); }
  context(e) { const g = this.under(e, '.node,.link,.note,.zone'), o = g && (g.dev || g.link || g.note || g.shape); if (o && !this.sel.has(o)) this.select([o]); this.app.contextMenu(o, e.clientX, e.clientY); }
}
