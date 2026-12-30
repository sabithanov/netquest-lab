// Projects: our own JSON file, eNSP .topo files, eNSP project folders / zip archives with saved configurations.
import { Net, newServices } from './net.js';
import { MODELS, ALIAS, CARDS } from './catalog.js';
import { copy, configText } from './config.js';
import { parse4, parseMask, parseMac, str4, mask4 } from './ip.js';
import { loadConfig } from './vrp.js';

const rep = (k, v) => (typeof v === 'bigint' ? { $n: v.toString() } : v), rev = (k, v) => (v && typeof v === 'object' && typeof v.$n === 'string' ? BigInt(v.$n) : v);
export const pack = o => JSON.stringify(o, rep), unpack = s => JSON.parse(s, rev);

// ---------------------------------------------------------------- our format
export function toProject(net, meta = {}) {
  return {
    app: 'netquest-lab', v: 1, name: meta.name || 'Lab', notes: meta.notes || [], shapes: meta.shapes || [], phys: meta.phys || null, opts: meta.opts || {}, credit: meta.credit, task: meta.task, work: meta.work, seq: Date.now(),
    devices: net.devices.map(d => ({ id: d.id, name: d.name, model: d.model, x: Math.round(d.x * 10) / 10, y: Math.round(d.y * 10) / 10, mac: d.mac, cards: d.cards, cloudPorts: d.cloudPorts || undefined, simple: d.simple || undefined, host: d.host, cfg: d.cfg, saved: d.saved || undefined, on: d.on, flash: d.flash, known: undefined, mod: d.ports.filter(p => p.sfpT).map(p => p.name), lab: d.lab })),
    links: net.links.map(l => ({ a: [l.a.dev.id, l.a.name], b: [l.b.dev.id, l.b.name], color: l.color ?? undefined })),
  };
}
export function fromProject(p, o = {}) {
  if (p?.app !== 'netquest-lab') throw new Error('format'); const net = new Net(o);
  for (const x of p.devices) { const d = net.add(x.model, { id: x.id, name: x.name, x: x.x, y: x.y, mac: x.mac, cards: x.cards || {}, cloudPorts: x.cloudPorts, simple: x.simple, host: x.host ? structuredClone(x.host) : undefined }); if (x.cfg && d.cfg) d.cfg = copy(x.cfg); if (x.saved) d.saved = copy(x.saved); d.flash = x.flash; d.lab = x.lab; d.wantOn = !!x.on; for (const n of x.mod || []) { const q = net.port(d, n); if (q) q.sfpT = true; } }
  for (const l of p.links) { const a = net.byId(l.a[0]), b = net.byId(l.b[0]); if (a && b) net.plug(net.port(a, l.a[1]), net.port(b, l.b[1]), { color: l.color }); }
  return { net, meta: { name: p.name, notes: p.notes || [], shapes: p.shapes || [], phys: p.phys, opts: p.opts || {}, credit: p.credit, task: p.task, work: p.work } };
}

// ---------------------------------------------------------------- reading files
// the header of a .topo file says "UNICODE", the bytes are plain text: UTF-8 if it is valid, else the Cyrillic code page
export function decodeText(b) {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b.subarray(2)); if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b.subarray(2));
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b).replace(/^\uFEFF/, ''); } catch { return new TextDecoder('windows-1251').decode(b); }
}
export async function unzip(b) {                                                 // [{ name, data }]
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength); let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('zip');
  const n = v.getUint16(e + 10, true); let o = v.getUint32(e + 16, true); const out = [];
  for (let i = 0; i < n && v.getUint32(o, true) === 0x02014b50; i++) {
    const m = v.getUint16(o + 10, true), cs = v.getUint32(o + 20, true), us = v.getUint32(o + 24, true), nl = v.getUint16(o + 28, true), xl = v.getUint16(o + 30, true), cl = v.getUint16(o + 32, true), lo = v.getUint32(o + 42, true), name = decodeText(b.subarray(o + 46, o + 46 + nl)).replace(/\\/g, '/'); o += 46 + nl + xl + cl;
    if (name.endsWith('/') || us > 60e6) continue; const st = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), raw = b.subarray(st, st + cs);
    out.push({ name, data: m === 0 ? raw : m === 8 ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : new Uint8Array() });
  }
  return out;
}

// ---------------------------------------------------------------- eNSP .topo
const un = s => s.replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, h) => String.fromCodePoint(+h)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const attrs = s => { const o = {}; for (const m of s.matchAll(/([\w:]+)\s*=\s*"([^"]*)"/g)) o[m[1]] = un(m[2]); return o; };
const F = (a, k, d = 0) => { const v = parseFloat(a[k]); return Number.isFinite(v) ? v : d; };
const rgb = (n, bgr) => { n = n >>> 0; const c = bgr ? [n & 255, (n >> 8) & 255, (n >> 16) & 255] : [(n >> 16) & 255, (n >> 8) & 255, n & 255]; return '#' + c.map(x => x.toString(16).padStart(2, '0')).join(''); };
const T0 = { GE: 'GE', Ethernet: 'Eth', Serial: 'Serial', XGE: 'XGE', 'GigabitEthernet': 'GE' };
const opt = (s, k) => { const m = new RegExp('-' + k + '\\s+(\\S+)').exec(s || ''); return m ? m[1] : null; };

export function parseTopo(text) {
  if (!/<topo[\s>]/.test(text)) throw new Error('format');
  const devs = [], warn = [];
  for (const m of text.matchAll(/<dev\s([^>]*?)(\/>|>([\s\S]*?)<\/dev>)/g)) {
    const a = attrs(m[1]), slots = []; for (const s of (m[3] || '').matchAll(/<slot\s([^>]*)>([\s\S]*?)<\/slot>/g)) { const q = attrs(s[1]); slots.push({ main: q.isMainBoard !== '0', n: +(/\d+/.exec(q.number || '') || [0])[0], ifs: [...s[2].matchAll(/<interface\s([^>]*?)\/>/g)].map(x => attrs(x[1])).map(x => ({ t: T0[x.interfacename] || x.interfacename, n: +x.count || 0 })), maps: [...s[2].matchAll(/<interfaceMap\s([^>]*?)\/>/g)].map(x => attrs(x[1])) }); }
    devs.push({ a, slots, inner: m[3] || '' });
  }
  const lines = []; for (const m of text.matchAll(/<line\s([^>]*)>([\s\S]*?)<\/line>/g)) { const a = attrs(m[1]); for (const p of m[2].matchAll(/<interfacePair\s([^>]*?)\/>/g)) lines.push({ s: a.srcDeviceID, d: a.destDeviceID, ...attrs(p[1]) }); }
  const tips = [...text.matchAll(/<txttip\s([\s\S]*?)\/>/g)].map(m => attrs(m[1])), shapes = [...text.matchAll(/<shape\s([\s\S]*?)\/>/g)].map(m => attrs(m[1]));
  return { devs, lines, tips, shapes, warn };
}
const cardOf = ifs => { const s = ifs.filter(i => i.n).map(i => i.t + i.n).join('+'); return { GE1: '1GEC', Eth2: '2FE', GE4: '4GEW-T', Eth8: '8FE1GE', 'Eth8+GE1': '8FE1GE', Serial2: '2SA' }[s] || null; };

export function importTopo(text, name = 'eNSP', o = {}) {
  const t = parseTopo(text), net = new Net(o), warn = t.warn, map = new Map();
  let clouds = 0; const notes = t.tips.map(a => ({ x: F(a, 'left'), y: F(a, 'top'), w: Math.max(20, F(a, 'right') - F(a, 'left')), h: Math.max(10, F(a, 'bottom') - F(a, 'top')), t: (a.content || '').replace(/\r\n?/g, '\n').replace(/\n+$/, ''), c: rgb(+a.txtcolor || -16777216), bg: (+a.txtbkcolor >>> 24) === 0 ? null : rgb(+a.txtbkcolor), s: Math.max(8, Math.min(28, F(a, 'editsize', 100) / 8)) }));
  const shapes = t.shapes.map(a => { const [x, y] = (a.upleftcorner || '0,0').split(',').map(Number); return { k: a.type === '1' ? 'rect' : a.type === '2' ? 'ellipse' : 'line', x, y, w: F(a, 'width'), h: F(a, 'height'), c: rgb(+a.color || 0, true), fill: a.filloption !== '0', sw: F(a, 'borderWidth', 1), p: [a.startpt, a.endpt] }; });
  for (const q of t.devs) {
    const a = q.a; let model = a.model || 'PC'; if (!MODELS[model]) { const g = ALIAS[model] || (/^AR/.test(model) ? 'AR2220' : /^S3/.test(model) ? 'S3700' : /^S\d/.test(model) ? 'S5700' : /^CE1/.test(model) ? 'CE12800' : /^CE/.test(model) ? 'CE6800' : /^(NE|CX)/.test(model) ? 'NE40E' : /^AC/.test(model) ? 'AC6605' : /^AP/.test(model) ? 'AP4050' : /^USG6/.test(model) ? 'USG6000V' : /^USG/.test(model) ? 'USG5500' : /^(FRSW|ATMSW)/.test(model) ? 'HUB' : 'PC'); warn.push({ k: 'model', name: a.name, model, as: g }); model = g; }
    const m = MODELS[model], cards = {}; let cloudPorts = null;
    if (m.kind === 'cloud') { cloudPorts = []; const mp = q.slots.flatMap(s => s.maps); if (mp.length) for (const x of mp) cloudPorts.push(T0[x.interfacename] || 'GE'); else for (const i of q.slots.flatMap(s => s.ifs)) for (let k = 0; k < i.n; k++) cloudPorts.push(i.t); if (!cloudPorts.length) cloudPorts.push('GE'); }
    if (m.card) { let k = 1; const add = (c, n) => { if (c) cards[n || k] = c; k = Math.max(k, (n || k) + 1); }; for (const s of q.slots) if (s.main) { const base = m.ports.reduce((x, p) => x + p.b - p.a + 1, 0); let have = 0; for (const i of s.ifs) { if (have >= base) { const c = cardOf([i]); if (c) add(c); else if (i.n) warn.push({ k: 'card', name: a.name }); } else have += i.n; } } else if (s.ifs.some(i => i.n)) { const c = cardOf(s.ifs); if (c) add(c, s.n); else warn.push({ k: 'card', name: a.name }); } }
    let nm = a.name || m.prefix; if (net.byName(nm)) { let k = 2; while (net.byName(`${nm}_${k}`)) k++; nm = `${nm}_${k}`; }
    const d = net.add(model, { id: a.id || undefined, name: nm, x: (a.cx !== undefined ? F(a, 'cx') : F(a, 'x')) + 27, y: (a.cy !== undefined ? F(a, 'cy') : F(a, 'y')) + 27,   // eNSP keeps the corner of the 54 px icon
      mac: a.system_mac, cards, cloudPorts }); map.set(a.id, { d, q }); if (a.edit_left) d.lab = [F(a, 'edit_left') - d.x, F(a, 'edit_top') - d.y];
    const st = a.settings || '', H = d.host, ip0 = k => { const v = opt(st, k); const x = v ? parse4(v) : null; return x || 0; }, ml = k => { const v = opt(st, k), l = v ? parseMask(v) : null; return l || 24; };
    if (d.kind === 'host') { const pre = m.wireless ? 'simsta_' : 'simpc_'; if (/-sim(pc|sta)_ip/.test(st)) { Object.assign(H, { ip: ip0(pre + 'ip'), l: ml(pre + 'mask'), gw: ip0(pre + 'gateway'), dns: ip0(pre + 'dns1'), dns2: ip0(pre + 'dns2'), dhcp: opt(st, pre + 'dhcp_state') === '1' }); } else if (/-ipaddr/.test(st)) { Object.assign(H, { ip: ip0('ipaddr'), l: ml('ipmask'), gw: ip0('gateway'), dns: ip0('ipv4dns') }); const e = parseMac(opt(st, 'eth') || ''); void e; const dl = opt(st, 'dnslist'); if (H.svc && dl && dl !== 'NULL') for (const r of dl.split(/[;|,]/)) { const x = r.split(/[=:@]/); if (x.length > 1 && parse4(x[1])) H.svc.dns.rec.push({ n: x[0], ip: parse4(x[1]) }); } } else if (a.ip) Object.assign(H, { ip: parse4(a.ip) || 0, l: parseMask(a.mask || '24') || 24, gw: parse4(a.gateway || '') || 0, dhcp: a.dhcp === '1' }); if (H.ip === 0) H.ip = 0; }
    if (d.kind === 'cloud') cloudAddr(d, notes, clouds++ === 0);
  }
  for (const l of t.lines) {
    const A = map.get(l.s), B = map.get(l.d); if (!A || !B) { warn.push({ k: 'line' }); continue; } if (/^CTL/i.test(l.lineName || '')) continue;
    const pick = (x, idx, nm) => { const ps = x.d.ports; let p = nm ? net.port(x.d, nm) : null; if (!p && idx !== undefined) p = ps.filter(z => z.t !== 'MEth')[+idx]; return p && !p.link && p.media !== 'radio' ? p : null; };
    let pa = pick(A, l.srcIndex, l.srcName || l.srcPort), pb = pick(B, l.tarIndex, l.destName || l.tarPort); if (!pa || !pb) { warn.push({ k: 'port', a: A.d.name, b: B.d.name }); const f = (x, o2) => net.freePort(x, p => !o2 || (p.media === 'serial') === (o2.media === 'serial')); pa ??= f(A.d, pb); pb ??= f(B.d, pa); }
    if (!net.plug(pa, pb)) warn.push({ k: 'cable', a: A.d.name, b: B.d.name });
  }
  return { net, meta: { name, notes, shapes, phys: null, opts: {} }, warn };
}
// a cloud takes the address written beside it; the first one is the way to the internet, the others are lab machines
function cloudAddr(d, notes, first) {
  const near = notes.map(n => ({ n, r: Math.hypot(n.x + n.w / 2 - d.x, n.y + n.h / 2 - d.y), m: /(\d+\.\d+\.\d+\.\d+)\s*\/(\d+)/.exec(n.t) })).filter(x => x.m && x.r < 190).sort((a, b) => (first ? 0 : (/tftp|server/i.test(b.n.t) ? 1 : 0) - (/tftp|server/i.test(a.n.t) ? 1 : 0)) || a.r - b.r);
  if (first) { d.host.internet = true; if (near[0]) { d.host.ip = parse4(near[0].m[1]); d.host.l = +near[0].m[2]; } } else { d.host = { ...d.host, internet: false, svc: newServices() }; if (near[0]) { d.host.ip = parse4(near[0].m[1]); d.host.l = +near[0].m[2]; } d.host.svc.tftp.on = true; d.host.svc.ftp.on = true; d.host.svc.ftp.files = { 'f1.conf': 'lab file' }; if (near.length > 1) d.host.more = near.slice(1, 3).filter(x => parse4(x.m[1]) !== d.host.ip).map(x => ({ a: parse4(x.m[1]), l: +x.m[2] })); }
}

// a list of files (a folder or an unpacked zip): the .topo and, for every device, the configuration it saved
export async function importFiles(files, o = {}) {
  let list = []; for (const f of files) { if (/\.zip$/i.test(f.name) && !/vrpcfg\.zip$/i.test(f.name)) { const pre = f.name.replace(/\.zip$/i, ''); for (const x of await unzip(f.data)) list.push({ name: files.length > 1 ? pre + '/' + x.name : x.name, data: x.data }); } else list.push(f); }
  const own = list.find(f => /\.(nqlab|json)$/i.test(f.name)); const topo = list.find(f => /\.topo$/i.test(f.name) && !/\/\._/.test(f.name));
  if (!topo) { if (own) { const r = fromProject(unpack(decodeText(own.data)), o); return { ...r, warn: [], configs: [] }; } const cfg = list.filter(f => /\.(cfg|txt)$/i.test(f.name)); throw Object.assign(new Error(cfg.length ? 'cfgonly' : 'notopo'), { cfg }); }
  const r = importTopo(decodeText(topo.data), topo.name.replace(/^.*\//, '').replace(/\.topo$/i, ''), o); r.configs = [];
  for (const d of r.net.devices) {
    if (!d.cfg) continue; const dir = f => f.name.split('/').slice(-2, -1)[0]?.toLowerCase(), mine = list.filter(f => dir(f) === d.id.toLowerCase()); let txt = null, from = null;
    for (const f of mine) { if (/vrpcfg\.zip$/i.test(f.name)) { try { const z = await unzip(f.data); const c = z.find(x => /\.cfg$/i.test(x.name)) || z[0]; if (c) { txt = decodeText(c.data); from = f.name; } } catch { r.warn.push({ k: 'badzip', name: d.name }); } } else if (/\.cfg$/i.test(f.name) && !txt) { txt = decodeText(f.data); from = f.name; } }
    if (!txt) { const c = list.find(f => /\.(cfg|txt)$/i.test(f.name) && f.name.replace(/^.*\//, '').replace(/\.\w+$/, '').toLowerCase() === d.name.toLowerCase()); if (c) { txt = decodeText(c.data); from = c.name; } }
    if (!txt) continue; const bad = loadConfig(r.net, d, txt); d.saved = copy(d.cfg); d.savedAt = Date.now(); r.configs.push({ name: d.name, from, lines: txt.split('\n').filter(l => l.trim() && l.trim() !== '#').length, bad });
  }
  return r;
}
export function applyConfig(net, d, text) { const bad = loadConfig(net, d, text); net.emit('change', d); return bad; }
export const exportConfigs = net => net.devices.filter(d => d.cfg).map(d => ({ name: d.name, text: net.text(d).join('\r\n') }));

// a .topo file back for the real eNSP: devices, cables, notes, shapes (configurations are not part of a .topo)
export function toTopo(net, meta) {
  const e = s => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r?\n/g, '&#x0D;&#x0A;'), un1 = h => (h ? (0xff000000 | parseInt(h.slice(1), 16)) | 0 : -1), L = ['<?xml version="1.0" encoding="UNICODE" ?>', '<topo version="1.3.00.100">', '    <devices>'], nm = { GE: 'GE', Eth: 'Ethernet', Serial: 'Serial' };
  const ports = d => d.ports.filter(p => p.t !== 'MEth' && p.media !== 'radio'); const M = x => x.replace(/-/g, '').replace(/(..)(?!$)/g, '$1-').toUpperCase();
  for (const d of net.devices) {
    const h = d.host || {}, set = d.kind === 'host' ? (['Client', 'Server', 'MCS'].includes(d.model) ? `-domain 0 -eth ${M(d.mac)} -ipaddr ${str4(h.ip || 0)} -ipmask ${str4(h.ip ? mask4(h.l) : 0)} -gateway ${str4(h.gw || 0)} -ipv6addr 2000::2 -ipv6gateway 2000::1 -prefixlen 64 -ipv4dns ${str4(h.dns || 0)} -ipv6dns 3000::1 -dnslist NULL` : ` -${d.m.wireless ? 'simsta' : 'simpc'}_ip ${str4(h.ip || 0)}  -${d.m.wireless ? 'simsta' : 'simpc'}_mask ${str4(h.ip ? mask4(h.l) : 0)}  -${d.m.wireless ? 'simsta' : 'simpc'}_gateway ${str4(h.gw || 0)}  -${d.m.wireless ? 'simsta' : 'simpc'}_mac ${M(d.mac)}  -${d.m.wireless ? 'simsta' : 'simpc'}_dns1 ${str4(h.dns || 0)}  -${d.m.wireless ? 'simsta' : 'simpc'}_dhcp_state ${h.dhcp ? 1 : 0} `) : '';
    L.push(`        <dev id="${e(d.id)}" name="${e(d.name)}" poe="0" model="${d.model}" settings="${e(set)}" system_mac="${M(d.mac)}" com_port="0" bootmode="0" cx="${(d.x - 27).toFixed(6)}" cy="${(d.y - 27).toFixed(6)}" edit_left="${Math.round(d.x + (d.lab?.[0] ?? -14))}" edit_top="${Math.round(d.y + (d.lab?.[1] ?? 28))}">`); const main = ports(d).filter(p => !d.cards[p.name.replace(/^\D+/, '').split('/')[0]]), g = []; for (const p of main) { if (g.length && g[g.length - 1][0] === p.t) g[g.length - 1][1]++; else g.push([p.t, 1]); }
    L.push('            <slot number="slot17" isMainBoard="1">'); for (const [t, n] of g) L.push(`                <interface sztype="${t === 'Serial' ? 'Serial' : 'Ethernet'}" interfacename="${nm[t]}" count="${n}" />`); if (d.kind === 'cloud') main.forEach((p, i) => L.push(`                <interfaceMap sztype="Ethernet" interfacename="${nm[p.t]}" displayNo="${i + 1}" remoteDisplayNo="0" adapterUid="" isOpen="0" udpPort="0" peerIPAdd="0.0.0.0" peerIP="0" peerPort="0" />`)); L.push('            </slot>');
    for (const [s, c] of Object.entries(d.cards)) { const k = CARDS[c]; L.push(`            <slot number="slot${s}" isMainBoard="0">`, `                <interface sztype="${k.t === 'Serial' ? 'Serial' : 'Ethernet'}" interfacename="${nm[k.t]}" count="${k.n}" />`, '            </slot>'); } L.push('        </dev>');
  }
  L.push('    </devices>', '    <lines>'); for (const l of net.links) L.push(`        <line srcDeviceID="${e(l.a.dev.id)}" destDeviceID="${e(l.b.dev.id)}">`, `            <interfacePair lineName="${l.kind === 'serial' ? 'Serial' : 'Copper'}" srcIndex="${ports(l.a.dev).indexOf(l.a)}" srcBoundRectIsMoved="0" srcBoundRect_X="0.000000" srcBoundRect_Y="0.000000" srcOffset_X="0.000000" srcOffset_Y="0.000000" tarIndex="${ports(l.b.dev).indexOf(l.b)}" tarBoundRectIsMoved="0" tarBoundRect_X="0.000000" tarBoundRect_Y="0.000000" tarOffset_X="0.000000" tarOffset_Y="0.000000" />`, '        </line>');
  L.push('    </lines>', '    <shapes>'); const bgr = h => { const n = parseInt(h.slice(1), 16); return ((n & 255) << 16) | (n & 0xff00) | (n >> 16); }; for (const s of meta.shapes || []) if (s.k !== 'line') L.push(`        <shape type="${s.k === 'rect' ? 1 : 2}" filloption="${s.fill === false ? 0 : 1}" color="${bgr(s.c)}" upleftcorner="${Math.round(s.x)},${Math.round(s.y)}" width="${Math.round(s.w)}" height="${Math.round(s.h)}" startpt="0,0" endpt="0,0" borderStyle="0" borderWidth="1" />`);
  L.push('    </shapes>', '    <txttips>'); for (const n of meta.notes || []) L.push(`        <txttip left="${Math.round(n.x)}" top="${Math.round(n.y)}" right="${Math.round(n.x + n.w)}" bottom="${Math.round(n.y + (n.h || 17))}" content="${e(n.t)}" fontname="Consolas" fontstyle="0" editsize="${Math.round((n.s || 12) * 8)}" txtcolor="${un1(n.c || '#000000')}" txtbkcolor="${un1(n.bg)}" charset="1" />`); L.push('    </txttips>', '</topo>', ''); return L.join('\r\n');
}
export { configText };
