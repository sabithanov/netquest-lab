// The VRP command line: views, abbreviations, "?" help, Tab, output filters, errors with the "^" mark.
import { compile, match, nexts, paramHelp, closure } from './grammar.js';
import { put, del, has, get, child, copy } from './config.js';
import { hrpTag } from './ha.js';

export const CMDS = [], BYVIEW = new Map();
export const HELP = {};
const CFG = Symbol('cfg');

// views: 'user', 'sys', 'if' ... ; 'any' = everywhere, 'cfg' = every configuration view
// the commands of a view by their first keyword
const IDX = new Map();
function index(k) { const l = BYVIEW.get(k) || [], x = IDX.get(k); if (x && x.n === l.length) return x; const y = { n: l.length, by: new Map(), any: [] }; for (const c of l) if (c.w) for (const w of new Set(c.w.a)) (y.by.get(w) || y.by.set(w, []).get(w)).push(c); else y.any.push(c); IDX.set(k, y); return y; }
export function def(views, pattern, f, o = {}) {
  const c = { p: pattern, nfa: compile(pattern), f, v: views.split(' '), i: CMDS.length, ...o }; CMDS.push(c); c.w = heads(c.nfa);
  for (const v of c.v) (BYVIEW.get(v) || BYVIEW.set(v, []).get(v)).push(c);
  return c;
}
// the keywords a command can start with ("undo": also the second word), so that most commands are skipped at once
function heads(nfa) {
  const first = s => { const { edges, end } = closure(nfa, s); return end || edges.some(e => e.par !== undefined) ? null : edges; }, a = first(nfa.s); if (!a) return null;
  const two = a.length === 1 && ['undo', 'display'].includes(a[0].ll) ? first(a[0].to) : null; return { a: a.map(e => e.ll), b: two && two.map(e => e.ll) };
}
const lead = p => { const t = []; for (const w of p.split(/\s+/)) { if (/[[\]{}()<|]/.test(w)) break; t.push(w); } return t.join(' '); };
export const fill = (tpl, a) => tpl.replace(/<(\w+)>/g, (_, k) => String(a[k] ?? ''));

// a command that writes one line of configuration, and its "undo" form
//   key: identity of the line (the same key is overwritten), may contain <param>; undo: pattern of the undo form (false = none)
//   note: the line is kept in the configuration but its effect is not simulated, and the session says so
export function set(views, pattern, o = {}) {
  const base = lead(pattern), key = o.key ?? base;
  const act = (s, a, text) => {
    if (o.check) { const e = o.check(s, a); if (e === false) return; if (typeof e === 'string') { s.err(e); return; } }
    const n = o.node ? o.node(s, a) : s.node; if (!n) return;
    for (const k of o.clear || []) del(n, k);
    put(n, fill(key, a), o.text ? o.text(a, s) : text, o.val ? o.val(a, s) : a); s.changed();
    if (o.info) s.p(o.info); if (c.note) s.note(text);
  };
  const c = def(views, pattern, act, o);
  if (o.undo !== false) {
    const own = typeof o.undo === 'string', up = own ? o.undo : `undo ${base} [<rest:text>]`, kb = key.split('<')[0].trim();
    def(views, up, (s, a, text) => {
      const n = o.node ? o.node(s, a) : s.node; if (!n) return; let hit = false; const all = Object.keys(n.e);
      if (own) { hit = del(n, fill(key, a)); if (!hit) { const want = text.replace(/^undo /, ''); for (const x of all) if ((x === kb || x.startsWith(kb + ' ')) && [n.e[x]?.t].flat().some(t => t === want || t?.startsWith(want + ' '))) hit = del(n, x) || hit; } }
      else { const want = a.rest ? `${kb} ${a.rest}` : null; for (const x of all) if (x === kb || x.startsWith(kb + ' ')) if (!want || x === kb || x === want || x.startsWith(want + ' ') || [n.e[x].t].flat().some(t => t === want || t.startsWith(want + ' '))) hit = del(n, x) || hit; }
      if (!hit) { s.info('The configuration does not exist.'); return; }
      o.off?.(s, a); s.changed();
    }, { when: o.when, os: o.os, auto: true });
  } return c;
}
// later modules give a stored command its effect: "live" takes the note away, "retire" removes a loose form that gets an exact one,
// "shown" marks a value that changes nothing but what a display command prints, "unlist" takes a word out of a general display
export const MISS = [];                                                          // names that no longer fit; the tests want this list empty
const over = (c, vs) => c.v.some(v => vs.includes(v)), same = (c, p) => (p instanceof RegExp ? p.test(c.p) : c.p === p);
export function live(views, pats, o = {}) { const vs = views.split(' '); for (const p of [pats].flat()) { let n = 0; for (const c of CMDS) if (over(c, vs) && same(c, p)) { n++; if (c.note) { c.note = false; if (o.shown) c.shown = o.shown; } } if (!n) MISS.push(`live ${views}: ${p}`); } }
export function retire(views, pats) { const vs = views.split(' '); for (const p of [pats].flat()) { let n = 0; for (const c of [...CMDS]) if (over(c, vs) && same(c, p) && (c.note || !(p instanceof RegExp))) { n++; c.v = c.v.filter(v => !vs.includes(v)); for (const v of vs) if (BYVIEW.has(v)) BYVIEW.set(v, BYVIEW.get(v).filter(x => x !== c)); if (!c.v.length) CMDS.splice(CMDS.indexOf(c), 1); const u = !c.auto && CMDS.find(x => x.auto && over(x, vs) && (x.p === `undo ${lead(c.p)} [<rest:text>]` || x.p === 'undo ' + c.p)); if (u) { u.v = u.v.filter(v => !vs.includes(v)); for (const v of vs) if (BYVIEW.has(v)) BYVIEW.set(v, BYVIEW.get(v).filter(x => x !== u)); if (!u.v.length) CMDS.splice(CMDS.indexOf(u), 1); } } if (!n) MISS.push(`retire ${views}: ${p}`); } }
export function unlist(...words_) { for (const w of words_) { let n = 0; for (const c of [...CMDS]) { const m = /^display ((?:[a-z0-9-]+ )?)\{([^{}]+)\}(.*)$/.exec(c.p); if (!m || !c.generic) continue; const l = m[2].split('|'); if (!l.includes(w)) continue; n++; const q = l.filter(x => x !== w); if (!q.length) { retire(c.v.join(' '), c.p); continue; } c.p = `display ${m[1]}{${q.join('|')}}${m[3]}`; c.nfa = compile(c.p); c.w = heads(c.nfa); } if (!n) MISS.push('unlist ' + w); } }
// run more after a display command; values that only "display" shows are printed there as they were typed
export function after(p, fn) { let n = 0; for (const c of CMDS) if (same(c, p)) { n++; const f = c.f; c.f = function* (s, a, t, h) { const r = f(s, a, t, h); if (r && typeof r.next === 'function') yield* r; if (!s.failed) fn(s, a, t); }; } if (!n) MISS.push('after ' + p); }
const SHOW = new Map(), all_ = (n, ks, o = []) => { if (ks.includes(n.k === 'root' ? 'sys' : n.k)) o.push(n); for (const c of Object.values(n.s)) all_(c, ks, o); return o; };
export function shown(views, pats, disp, o = {}) {
  const vs = views.split(' '); if (!SHOW.has(disp)) { const L = []; SHOW.set(disp, L); after(disp, (s, a) => { let head = false; for (const x of L) { const want = x.vs.includes('if') ? a.i ?? a.if ?? a.f : a.n ?? a.pid; for (const n of all_(s.d.cfg, x.vs)) { if (want !== undefined && n.k !== 'root' && String(n.id) !== String(want) && n.name !== want) continue; for (const e of Object.values(n.e).sort((p, q) => p.n - q.n)) for (const t of [e.t].flat()) { const l = x.leads.find(q => t === q || t.startsWith(q + ' ')); if (!l) continue; if (!head) { s.p(''); s.p(' Configured parameters:'); head = true; } s.p(`  ${n.k === 'if' ? n.id + ' ' : ''}${l.padEnd(34)}: ${t.slice(l.length + 1) || 'enabled'}`); } } } }); }
  const x = { vs, leads: [] }; SHOW.get(disp).push(x); for (const p of [pats].flat()) { let n = 0; for (const c of CMDS) if (over(c, vs) && same(c, p) && (c.note || !(p instanceof RegExp))) { n++; c.note = false; c.shown = disp; x.leads.push(lead(c.p)); } if (!n) MISS.push(`shown ${views}: ${p}`); } x.leads.sort((a, b) => b.length - a.length); void o;
}
// "x enable" switches
export const flag = (views, line, o = {}) => set(views, line, { key: line, undo: `undo ${line}`, ...o });

// commands VRP knows and this laboratory does not: say so instead of pretending
const NOSIM = [['vsi', 'VPLS'], ['l2vpn', 'L2VPN'], ['segment-routing', 'Segment Routing'],
  ['voice', 'voice services'], 
  ['l2tp', 'L2TP'], ['l2tp-group', 'L2TP'], ['ssl', 'SSL'], ['pki', 'PKI'], ['nat64', 'NAT64'], ['ipv6-ipv4', 'IPv6 over IPv4'], ['set', 'this parameter'], ['netconf', 'NETCONF'], ['portal', 'portal authentication'], ['web-auth-server', 'web authentication'], ['controller', 'E1 / T1 controllers'], ['isdn', 'ISDN'], ['fr', 'Frame Relay'], ['x25', 'X.25'], ['cwmp', 'CWMP'], ['loopback', 'interface loopback tests'], ['uclp', 'this feature']];

const words = s => s.split(/\s+/).filter(Boolean);
export const VIEWS = {
  user: { up: null, pr: () => '' }, sys: { up: 'user', pr: () => '' },
  if: { pr: v => v.name }, vlan: { pr: v => 'vlan' + v.name }, ospf: { pr: v => 'ospf-' + v.name }, area: { up: 'ospf', pr: v => `ospf-${v.par.name}-area-${v.name}` }, ospfv3: { pr: v => 'ospfv3-' + v.name }, area6: { up: 'ospfv3', pr: v => `ospfv3-${v.par.name}-area-${v.name}` },
  isis: { pr: v => 'isis-' + v.name }, rip: { pr: v => 'rip-' + v.name }, ripng: { pr: v => 'ripng-' + v.name }, bgp: { pr: () => 'bgp' }, af4: { up: 'bgp', pr: v => ({ v6: 'bgp-af-ipv6', vpnv4: 'bgp-af-vpnv4', evpn: 'bgp-af-evpn', vrf: 'bgp-' + v.name })[v.fam] || 'bgp-af-ipv4' }, region: { pr: () => 'mst-region' },
  acl: { pr: v => 'acl-' + v.name }, aaa: { pr: () => 'aaa' }, scheme: { up: 'aaa', pr: v => 'aaa-' + v.name }, domain: { up: 'aaa', pr: v => 'aaa-domain-' + v.name }, uicon: { pr: () => 'ui-console0' }, uivty: { pr: v => 'ui-vty' + v.name }, pool: { pr: v => 'ip-pool-' + v.name },
  routepol: { pr: () => 'route-policy' }, timerange: { pr: () => '' }, classifier: { pr: v => 'classifier-' + v.name }, behavior: { pr: v => 'behavior-' + v.name }, tpolicy: { pr: v => 'trafficpolicy-' + v.name }, pg: { pr: v => 'port-group-' + v.name }, pgm: { pr: () => 'port-group' },
  ipsecprop: { pr: v => 'ipsec-proposal-' + v.name }, ikeprop: { pr: v => 'ike-proposal-' + v.name }, ikepeer: { pr: v => 'ike-peer-' + v.name }, ipsecpol: { pr: v => `ipsec-policy-${v.node.mode}-${v.name}` },
  zone: { pr: v => 'zone-' + v.name }, secpolicy: { pr: () => 'policy-security' }, secrule: { up: 'secpolicy', pr: v => 'policy-security-rule-' + v.name }, natpolicy: { pr: () => 'policy-nat' }, natrule: { up: 'natpolicy', pr: v => 'policy-nat-rule-' + v.name },
  izpolicy: { pr: v => 'policy-interzone-' + v.name }, izrule: { up: 'izpolicy', pr: v => `policy-interzone-${v.par.name}-${v.name}` }, natizone: { pr: v => 'nat-policy-interzone-' + v.name }, addrset: { pr: v => 'object-address-set-' + v.name }, natgroup: { pr: v => 'address-group-' + v.name },
  wlan: { pr: () => 'wlan-view' }, apgroup: { up: 'wlan', pr: v => 'wlan-ap-group-' + v.name }, apid: { up: 'wlan', pr: v => 'wlan-ap-' + v.name }, secprof: { up: 'wlan', pr: v => 'wlan-sec-prof-' + v.name }, ssidprof: { up: 'wlan', pr: v => 'wlan-ssid-prof-' + v.name }, vapprof: { up: 'wlan', pr: v => 'wlan-vap-prof-' + v.name }, regprof: { up: 'wlan', pr: v => 'wlan-regulate-domain-' + v.name },
  vpn: { pr: v => 'vpn-instance-' + v.name }, vpnaf: { up: 'vpn', pr: v => `vpn-instance-${v.par.name}-af-ipv4` }, mpls: { pr: () => 'mpls' }, mplsldp: { pr: () => 'mpls-ldp' }, ldprem: { pr: v => 'mpls-ldp-remote-' + v.name }, tnlpolicy: { pr: v => 'tunnel-policy-' + v.name },
  bfd: { pr: () => 'bfd' }, bfds: { pr: v => 'bfd-session-' + v.name }, nqa: { pr: v => 'nqa-' + v.name }, dhcpgroup: { pr: v => 'dhcp-server-group-' + v.name },
};

export class Vrp {
  // via: 'console' | 'telnet' | 'ssh'; from: where the remote session comes from
  constructor(net, d, o = {}) {
    this.net = net; this.d = d; this.via = o.via || 'console'; this.from = o.from || null; this.user = o.user || null; this.level = o.level ?? 15;
    this.epoch = d.epoch; this.view = { k: 'user' }; this.quiet = false; this.mon = this.via === 'console'; this.pageLen = 24; this.ready = this.via !== 'console';
  }
  get title() { return this.d.name; }
  get cfg() { return this.d.m.commit && this.cand ? this.cand : this.d.cfg; }
  get node() { return this.view.node || this.cfg; }
  get host() { return this.d.cfg.e.sysname?.a.v || this.d.m.sys; }
  sysname() { return this.cfg.e.sysname?.a.v || this.d.m.sys; }
  reset() { this.epoch = this.d.epoch; this.view = { k: 'user' }; this.cand = null; this.ready = this.via !== 'console'; }
  dead() { return this.epoch !== this.d.epoch || !this.net.running(this.d); }
  get prompt() {
    if (!this.net.running(this.d)) return null; if (this.epoch !== this.d.epoch) this.reset(); if (!this.ready) return '';
    const n = this.d.m.commit ? this.host : this.sysname(), hp = hrpTag(this.d); if (this.view.k === 'user') return `${hp}<${n}>`;
    const s = VIEWS[this.view.k].pr(this.view); return `${hp}[${this.d.m.commit ? (this.dirtyCand() ? '*' : '~') : ''}${n}${s ? '-' + s : ''}]`;
  }
  dirtyCand() { return !!this.cand && this.candCh; }

  // ---- output
  p(t = '') { for (const l of String(t).split('\n')) { if (this.filter && !this.filter(l)) continue; this.out?.(l); } }
  err(t) { this.failed = true; this.out?.(t.startsWith('Error') ? t : 'Error: ' + t, 'err'); }
  info(t) { if (!this.quiet) this.p('Info: ' + t); }
  note(t) { if (!this.quiet) this.out?.(`[NetQuest Lab] "${t}" is stored in the configuration, its effect is not simulated.`, 'note'); else this.d.notes?.push(t); }
  changed() { if (this.d.m.commit && this.cand) { this.candCh = true; return; } this.net.touch(); }

  enter(k, node, name, par = null) { this.view = { k, node, name: String(name), par }; }
  up() { const v = this.view; if (v.k === 'sys') { this.view = { k: 'user' }; return; } this.view = v.par || { k: 'sys' }; }

  // ---- the commands that fit the current view (then those of the system view, as VRP does)
  avail(k = this.view.k, w0 = null) {
    const V = [k, 'any', ...(k !== 'user' ? ['cfg'] : [])]; let l; if (w0) { const S = new Set(); for (const v of V) { const x = index(v); for (const [w, m] of x.by) if (w.startsWith(w0)) for (const c of m) S.add(c); for (const c of x.any) S.add(c); } l = [...S]; } else l = V.flatMap(v => BYVIEW.get(v) || []);
    return l.filter(c => (!c.when || c.when(this)) && (!c.os || c.os.includes(this.d.m.os)));
  }
  find(w, k) {
    const hits = []; let at = -1, err = 'unr', inc = { ex: -1 }; const rank = { unr: 0, many: 1, inc: 2, par: 3 };
    const w0 = w[0].toLowerCase(), w1 = w[1]?.toLowerCase();
    for (const c of this.avail(k, w0)) {
      if (c.w?.b && w1 !== undefined && !c.w.b.some(x => x.startsWith(w1))) { if (at < 1) at = 1; continue; }
      const r = match(c, w, this);
      for (const x of r.done) hits.push({ c, ...x });
      if (!r.done.length && (r.fail.ex > inc.ex || (r.fail.ex === inc.ex && r.fail.xat > inc.xat))) inc = r.fail; if (!r.done.length && (r.fail.at > at || (r.fail.at === at && rank[r.fail.err] > rank[err]))) { at = r.fail.at; err = r.fail.err; }
    }
    if (!hits.length) return { at: Math.max(0, at), err };
    if (inc.ex > Math.max(...hits.map(h => h.ex))) return { at: inc.xat, err: inc.xerr }; // "display ip" is not "display ip-link"
    const mx = Math.max(...hits.map(h => h.score)), top = hits.filter(h => h.score === mx), t0 = top[0].canon.join(' ');
    if (top.length > 1 && top.some(h => h.canon.join(' ') !== t0)) { const i = top[0].canon.findIndex((x, q) => top.some(h => h.canon[q] !== x)); return { at: Math.min(i, w.length - 1), err: 'amb' }; }
    return { hit: top[0] };
  }

  *run(line) {
    if (!this.net.running(this.d)) return; if (this.epoch !== this.d.epoch) this.reset();
    if (!this.ready) { this.ready = true; if (this.via === 'console') this.greet(); return; }
    this.failed = false; this.filter = null; let src = line.replace(/\t/g, ' ');
    if (/^\s*#/.test(src) || !src.trim()) return;
    const bar = this.view.k && /^\s*dis/i.test(src) ? src.indexOf('|') : -1;
    if (bar >= 0) {
      const f = words(src.slice(bar + 1)), op = ['include', 'exclude', 'begin'].find(x => f[0] && x.startsWith(f[0].toLowerCase()) && f[0].length); const pat = f.slice(1).join(' ');
      if (!op || !pat) { this.mark(src, bar + 1); this.err("Error: Wrong parameter found at '^' position."); return; }
      let re; try { re = new RegExp(pat); } catch { re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); }
      let on = false; this.filter = l => (op === 'include' ? re.test(l) : op === 'exclude' ? !re.test(l) : (on ||= re.test(l))); src = src.slice(0, bar);
    }
    const w = words(src); let r = this.find(w);
    if (r.err && r.err !== 'amb' && !['user', 'sys'].includes(this.view.k)) {
      for (let up = this.view.par; up; up = up.par) { const q = this.find(w, up.k); if (q.hit && q.hit.c.v.includes(up.k)) { this.view = up; r = q; break; } }
      const q = r.hit ? { at: -1 } : this.find(w, 'sys');
      if (q.hit) { if (!q.hit.c.v.includes('any') && !q.hit.c.v.includes('cfg')) this.view = { k: 'sys' }; r = q; } else if (q.at > r.at || (q.at === r.at && q.err !== 'unr' && r.err === 'unr')) r = q;
    }
    if (r.err) {
      const low = w.map(x => x.toLowerCase()), k0 = low[0] === 'undo' || low[0] === 'display' || low[0] === 'reset' ? 1 : 0;
      const ns = r.at <= k0 + 1 && NOSIM.find(([k]) => k.includes(' ') ? low.slice(k0).join(' ').startsWith(k) : low[k0] === k);
      if (ns) { this.failed = true; this.out?.(`[NetQuest Lab] ${ns[1]}: "${w.join(' ')}" is a VRP command, but this laboratory does not simulate it. Nothing was changed.`, 'note'); return; }
      this.caret(src, w, r.at);
      this.err({ inc: "Error:Incomplete command found at '^' position.", many: "Error:Too many parameters found at '^' position.", par: "Error: Wrong parameter found at '^' position.", amb: "Error:Ambiguous command found at '^' position." }[r.err] || "Error: Unrecognized command found at '^' position."); return;
    }
    const g = r.hit.c.f(this, r.hit.args, r.hit.canon.join(' '), r.hit);
    if (g && typeof g.next === 'function') yield* g;
    this.filter = null;
  }
  caret(line, w, at) {
    let pos = 0, col = 0; for (let k = 0; k <= at && k < w.length; k++) { pos = line.indexOf(w[k], pos); col = pos; pos += w[k].length; }
    if (at >= w.length) col = line.trimEnd().length + 1; this.mark(line, col);
  }
  mark(line, col) { this.out?.(' '.repeat((this.prompt || '').length + col) + '^', 'err'); }
  greet() { for (const l of this.d.m.os === 'sw' ? ['The device is running!', ''] : []) this.p(l); this.net.sync(); }

  // ---- "?" and Tab
  options(text) {
    const w = words(text), open = text.length > 0 && !/\s$/.test(text), part = open ? w[w.length - 1] || '' : '', n = open ? w.length - 1 : w.length, m = new Map(); let cr = false;
    const scan = k => { for (const c of this.avail(k)) for (const g of nexts(c, w, n, this)) { if (g.cr) { if (!part) cr = true; continue; } if (g.lit !== undefined) { if (g.ll.startsWith(part.toLowerCase())) m.set(g.lit, HELP[g.lit] || ''); } else if (!part) { const h = paramHelp(g); m.set('\u0001' + h.help, h.text); } } };
    scan(this.view.k); if (!m.size && !cr && !['user', 'sys'].includes(this.view.k)) scan('sys');
    return { list: [...m].sort((a, b) => (a[0] < b[0] ? -1 : 1)), cr, part };
  }
  help(text) {
    if (!this.ready || !this.net.running(this.d)) return;
    const o = this.options(text); if (!o.list.length && !o.cr) { this.err("Error: Unrecognized command found at '^' position."); return; }
    if (!o.part && !words(text).length) this.p(VIEWS[this.view.k] && this.view.k === 'user' ? 'User view commands:' : (this.view.k === 'sys' ? 'System' : this.view.k.toUpperCase()) + ' view commands:');
    for (const [k, t] of o.list) this.p('  ' + k.replace('\u0001', '').padEnd(24) + ' ' + t); if (o.cr) this.p('  <cr>                     Please press ENTER to execute command');
  }
  complete(text) {
    const o = this.options(text), l = o.list.filter(([k]) => k[0] !== '\u0001').map(([k]) => k); if (!l.length || !o.part) return null;
    return l.map(k => text.slice(0, text.length - o.part.length) + k + ' ');
  }

  // ---- interface names: "g0/0/1", "GigabitEthernet 0/0/1", "vlanif 10", "eth-trunk1", "g0/0/1.10"
  parseIf(a, b) {
    const m = /^([A-Za-z-]+|10GE|40GE|100GE)(\d[\d/.:]*)?$/.exec(a); let t, n, used = 1; if (!m) return null; t = m[1].toLowerCase(); n = m[2];
    if (n === undefined) { if (b && /^\d[\d/.:]*$/.test(b)) { n = b; used = 2; } else return null; }
    const d = this.d, k = d.kind, pre = (full, min = 1) => t.length >= min && full.startsWith(t), ok = name => ({ name, used }), int = /^\d+$/.test(n) ? +n : null;
    if (pre('vlanif') && int !== null) return ['switch', 'ac'].includes(k) || d.ports.some(p => p.l2) || d.m.os === 'ar' ? (int >= 1 && int <= 4094 ? ok('Vlanif' + int) : null) : null;
    if (d.m.os === 'ce' && pre('vbdif', 2) && int !== null) return int >= 1 && int <= 16777215 ? ok('Vbdif' + int) : null; if (d.m.os === 'ce' && pre('nve') && int === 1) return ok('Nve1');
    if (pre('loopback', 2) && int !== null) return int <= 1023 ? ok('LoopBack' + int) : null;
    if (pre('null') && int === 0) return ok('NULL0');
    if (pre('eth-trunk', 4) && int !== null) return int <= 63 ? ok('Eth-Trunk' + int) : null;
    if (pre('eth-trunk', 4) && /^\d+\.\d+$/.test(n) && k === 'router') return ok('Eth-Trunk' + n);
    if (pre('tunnel', 2) && /^(\d+|\d+\/\d+\/\d+)$/.test(n)) return k === 'router' || k === 'switch' ? ok('Tunnel' + n) : null;
    if (pre('dialer') && int !== null && k === 'router') return ok('Dialer' + int);
    if (pre('virtual-template', 2) && int !== null && k === 'router') return ok('Virtual-Template' + int);
    const types = [['gigabitethernet', 'GigabitEthernet'], ['ge', 'GigabitEthernet'], ['ethernet', 'Ethernet'], ['serial', 'Serial'], ['meth', 'MEth'], ['xgigabitethernet', 'XGigabitEthernet'], ['xge', 'XGigabitEthernet']];
    const [base, sub] = n.split('.');
    for (const [s, full] of types) if (s.startsWith(t)) for (const f of full === 'GigabitEthernet' ? [full, 'GE'] : [full]) {
      const p = d.ports.find(x => x.name === f + base); if (!p) continue;
      if (sub === undefined) return ok(p.name); if (/^\d+$/.test(sub) && (k !== 'switch' || d.m.os === 'ce') && k !== 'ac' && +sub >= 1 && +sub <= 4096) return ok(p.name + '.' + +sub);
    }
    return null;
  }
  // the configuration node of an interface; logical ones are created by "interface X"
  ifNode(name, make = false) {
    const c = this.cfg; if (c.s['if ' + name]) return c.s['if ' + name]; if (!make) return null;
    if (name.startsWith('NULL')) return child(c, 'if', name, 'interface ' + name);
    return child(c, 'if', name, 'interface ' + name);
  }
  vlans() { return get(this.cfg, 'vlan batch')?.l || []; }
  hasVlan(v) { return v === 1 || this.vlans().includes(v); }

  // ---- questions: in quiet mode (a configuration file) every answer is yes
  *yes(q) { if (this.quiet) return true; const a = yield { ask: q }; return /^\s*y/i.test(a || ''); }
  *ask(q, secret = false) { if (this.quiet) return ''; return yield { ask: q, secret }; }

  // two-stage devices (CE, NE)
  begin() { if (this.d.m.commit && !this.cand) { this.cand = copy(this.d.cfg); this.candCh = false; } }
  commit() { if (!this.cand) return; this.d.cfg = copy(this.cand); this.candCh = false; this.net.touch(); }
}

// run lines at once, without delays and questions: configuration files, imports, tests
export function feed(s, lines) {
  for (const l of lines) { const g = s.run(l); let r = g.next(); while (!r.done) r = g.next(typeof r.value === 'object' ? 'y' : undefined); }
}

// a configuration file ("#" ends a block, the indentation shows the depth)
export function loadConfig(net, d, text) {
  const s = new Vrp(net, d); s.quiet = true; s.ready = true; const bad = []; let msg = null; d.notes = [];
  s.out = (t, k) => { if (k === 'err' && t.startsWith('Error') && !msg) msg = t; }; d.cfg = net.factory(d); d.epoch++; s.epoch = d.epoch;
  const was = [d.on, d.bootEnd]; d.on = true; d.bootEnd = 0; s.view = { k: 'user' };
  const one = l => { msg = null; s.out = (t, k) => { if (k === 'err' && t.startsWith('Error')) msg ??= t; else if (k === 'note' && /does not simulate/.test(t)) msg ??= t; }; const g = s.run(l); let r = g.next(); while (!r.done) r = g.next(typeof r.value === 'object' ? 'y' : undefined); if (msg) bad.push({ line: l.trim(), msg }); };
  const lines = text.replace(/\r/g, '').split('\n'), script = lines.some(l => /^\s*(sys(tem-view)?|system)\s*$/i.test(l)) || !lines.some(l => /^\s*#\s*$/.test(l));
  if (script) { s.begin(); s.view = { k: 'user' }; for (const l0 of lines) { const l = l0.replace(/^\s*[<[][^\]>]*[\]>]\s*/, '').replace(/\s+\/\/.*$/, ''); if (!l.trim() || /^\s*(#|save|y|yes|dis)/i.test(l)) continue; if (s.view.k === 'user' && !/^\s*(sys|quit|return|un\S* t|clock)/i.test(l)) { s.begin(); s.view = { k: 'sys' }; } one(l); if (s.view.k === 'user') s.view = { k: 'user' }; } }
  else {
    s.begin(); s.view = { k: 'sys' }; let base = null, stack = [];
    for (const l0 of lines) {
      if (!l0.trim() || /^\s*(!|\[|return\s*$)/.test(l0)) continue; const ind = /^ */.exec(l0)[0].length, l = l0.trim();
      if (l === '#') { if (ind === 0) { s.view = { k: 'sys' }; base = null; stack = []; } continue; }
      if (base === null) { base = ind; }
      const rel = ind - base; if (rel <= 0) { s.view = { k: 'sys' }; stack = [s.view]; } else if (stack[rel]) s.view = stack[rel]; else if (stack.length) s.view = stack[stack.length - 1];
      one(l); stack = stack.slice(0, rel + 1); stack[rel + 1] = s.view; if (rel <= 0 && s.view.k === 'sys') { stack = [s.view]; }
    }
  }
  if (d.m.commit) { s.commit(); } [d.on, d.bootEnd] = was; d.epoch++; net.touch();
  return bad;
}
export { CFG, words, has };
