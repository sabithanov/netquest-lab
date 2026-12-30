// The command grammar. A pattern such as
//     'ospf cost <cost:1-65535>'
//     'rule [<id:0-4294967294>] {permit|deny} [ip] ( source {<src:ip> <swc:wild>|any} | time-range <tr:word> )*'
// is compiled into a small automaton. Keywords match by prefix (VRP abbreviations), parameters by their type.
//   literal          keyword            <name:type>   parameter
//   { a | b }        choice             [ x ]         optional          ( a | b )*   any of them, any order, each once or more
import { parse4, parseMask, parse6, parseMac, str4, mask4, str6 } from './ip.js';

const range = /^(\d+)-(\d+)$/;
const T = {
  ip: { help: 'X.X.X.X', text: 'IP address', p: w => parse4(w), s: str4 },
  mask: { help: 'X.X.X.X|INTEGER<0-32>', text: 'Mask or mask length', p: w => parseMask(w), s: l => str4(mask4(l)) },
  masklen: { help: 'INTEGER<0-32>', text: 'Length of the mask', p: w => parseMask(w), s: l => String(l) },
  wild: { help: 'X.X.X.X|0', text: 'Wildcard bits', p: w => (w === '0' ? 0 : parse4(w)), s: a => (a === 0 ? '0' : str4(a)) },
  wildfull: { help: 'X.X.X.X', text: 'OSPF wild card bits', p: w => (w === '0' ? 0 : parse4(w)), s: str4 },
  ip6: { help: 'X:X::X:X', text: 'IPv6 address', p: w => parse6(w), s: str6 },
  ip6p: {
    help: 'X:X::X:X/M', text: 'IPv6 address and prefix length',
    p: w => { const m = /^(.+)\/(\d{1,3})$/.exec(w); if (!m || +m[2] > 128) return null; const a = parse6(m[1]); return a === null ? null : { a, l: +m[2] }; },
    s: o => `${str6(o.a)}/${o.l}`,
  },
  ipp: {
    help: 'X.X.X.X/M', text: 'IP address / mask length',
    p: w => { const m = /^(.+)\/(\d{1,2})$/.exec(w); if (!m || +m[2] > 32) return null; const a = parse4(m[1]); return a === null ? null : { a, l: +m[2] }; },
    s: o => `${str4(o.a)}/${o.l}`,
  },
  area: { help: 'INTEGER<0-4294967295>|X.X.X.X', text: 'OSPF area ID', p: w => (/^\d+$/.test(w) && +w <= 0xffffffff ? +w >>> 0 : parse4(w)), s: str4 },
  mac: { help: 'H-H-H', text: 'MAC address', p: w => parseMac(w), s: x => x },
  time: { help: 'HH:MM', text: 'Time', p: w => (/^([01]?\d|2[0-4]):[0-5]\d$/.test(w) ? w : null), s: x => x },
  hms: { help: 'HH:MM:SS', text: 'Time', p: w => (/^\d{1,2}:\d\d(:\d\d)?$/.test(w) ? w : null), s: x => x },
  word: { help: 'STRING', text: 'Name', p: w => w, s: x => x },
  text: { help: 'TEXT', text: 'Text up to the end of the line', p: w => w, s: x => x },
  vlans: { help: 'INTEGER<1-4094>', text: 'VLAN ID', s: x => x.join(' ') },
  if: { help: 'INTERFACE', text: 'Interface', s: x => x },
  int: { help: 'INTEGER', text: 'Number', p: w => (/^\d+$/.test(w) ? +w : null), s: String },
  asn: {
    help: 'INTEGER<1-4294967295>', text: 'AS number',
    p: w => { if (/^\d+$/.test(w)) return +w >= 1 && +w <= 4294967295 ? +w : null; const m = /^(\d+)\.(\d+)$/.exec(w); return m ? +m[1] * 65536 + +m[2] : null; }, s: String,
  },
  comm: { help: 'aa<0-65535>:nn<0-65535>|INTEGER', text: 'Community', p: w => (/^\d+(:\d+)?$/.test(w) ? w : null), s: x => x },
};

function tokenize(p) {
  const out = []; let i = 0;
  while (i < p.length) {
    const c = p[i];
    if (c === ' ' || c === '\n') { i++; continue; }
    if ('[]{}()|'.includes(c)) { if (c === ')' && p[i + 1] === '*') { out.push(')*'); i += 2; } else { out.push(c); i++; } continue; }
    if (c === '<') { const j = p.indexOf('>', i); out.push(p.slice(i, j + 1)); i = j + 1; continue; }
    let j = i; while (j < p.length && !' []{}()|<\n'.includes(p[j])) j++;
    out.push(p.slice(i, j)); i = j;
  }
  return out;
}

export function compile(pattern) {
  const tk = tokenize(pattern), st = []; let k = 0;
  const add = () => { st.push([]); return st.length - 1; };
  const eps = (a, b) => st[a].push({ to: b });
  function alt(s, e) {
    seq(s, e);
    while (tk[k] === '|') { k++; seq(s, e); }
  }
  function seq(s, e) {
    let cur = s;
    while (k < tk.length && !['|', ']', '}', ')', ')*'].includes(tk[k])) {
      const t = tk[k], nx = add();
      if (t === '[') { k++; const a = add(); eps(cur, a); alt(a, nx); eps(cur, nx); k++; }
      else if (t === '{') { k++; const a = add(); eps(cur, a); alt(a, nx); k++; }
      else if (t === '(') {
        k++; const a = add(), z = add(); eps(cur, a); alt(a, z);
        if (tk[k] === ')*') { eps(z, a); eps(cur, nx); } eps(z, nx); k++;
      } else if (t[0] === '<') {
        const m = /^<(\w+):(.+)>$/.exec(t); if (!m) throw new Error('bad parameter ' + t + ' in ' + pattern);
        const r = range.exec(m[2]);
        if (!r && !T[m[2]]) throw new Error('unknown type ' + t + ' in ' + pattern);
        st[cur].push({ to: nx, par: m[1], type: r ? 'range' : m[2], lo: r ? +r[1] : 0, hi: r ? +r[2] : 0 }); k++;
      } else { st[cur].push({ to: nx, lit: t, ll: t.toLowerCase() }); k++; }
      cur = nx;
    }
    eps(cur, e);
  }
  const s = add(), e = add();
  alt(s, e);
  if (k !== tk.length) throw new Error('syntax: ' + pattern);
  return { st, s, e };
}

export function closure(nfa, s) {
  const seen = new Set([s]), out = [], todo = [s]; let end = false;
  while (todo.length) {
    const x = todo.shift(); if (x === nfa.e) end = true;
    for (const g of nfa.st[x]) if (g.lit === undefined && g.par === undefined) { if (!seen.has(g.to)) { seen.add(g.to); todo.push(g.to); } } else out.push(g);
  }
  return { edges: out, end };
}

const isVlanWord = w => /^\d+$/.test(w) || (w.length > 0 && 'to'.startsWith(w.toLowerCase()) && w.length === 2);

// a parameter at words[i]: null = it does not fit, otherwise [value, words used, canonical text]
export function takeParam(g, words, i, limit, ctx) {
  const w = words[i];
  if (g.type === 'range') return /^\d+$/.test(w) && +w >= g.lo && +w <= g.hi ? [+w, 1, String(+w)] : null;
  if (g.type === 'text') return [words.slice(i, limit).join(' '), limit - i, words.slice(i, limit).join(' ')];
  if (g.type === 'if') {
    const r = ctx.parseIf ? ctx.parseIf(w, i + 1 < limit ? words[i + 1] : null) : null;
    return r ? [r.name, r.used, r.name] : null;
  }
  if (g.type === 'vlans') {
    const l = new Set(); let k = i;
    while (k < limit && isVlanWord(words[k])) {
      const a = +words[k]; if (!(a >= 1 && a <= 4094)) return null;
      if (k + 2 < limit && words[k + 1].toLowerCase() === 'to' && /^\d+$/.test(words[k + 2])) {
        const b = +words[k + 2]; if (b < a || b > 4094) return null;
        for (let v = a; v <= b; v++) l.add(v); k += 3;
      } else { if (k + 1 < limit && words[k + 1].toLowerCase() === 'to') return null; l.add(a); k++; }
    }
    if (k === i) return null;
    const arr = [...l].sort((x, y) => x - y);
    return [arr, k - i, words.slice(i, k).join(' ')];
  }
  const t = T[g.type], v = t.p(w);
  return v === null || v === undefined ? null : [v, 1, t.s(v)];
}

// all complete readings of words, or the place where the line stops making sense
export function match(cmd, words, ctx) {
  const nfa = cmd.nfa, n = words.length, done = [], fail = { at: -1, err: null, ex: -1 };
  const rank = { unr: 0, many: 1, inc: 2, par: 3 };
  const bad = (at, err, ex = 0) => { if (ex > fail.ex || (ex === fail.ex && at > fail.xat)) { fail.ex = ex; fail.xat = at; fail.xerr = err; } if (at > fail.at || (at === fail.at && rank[err] > rank[fail.err])) { fail.at = at; fail.err = err; } };
  function walk(s, i, args, score, canon, ex) {
    const { edges, end } = closure(nfa, s);
    if (i === n) { if (end) done.push({ args, score, canon, ex }); else bad(n, 'inc', ex); return; }
    if (end && !edges.length) { bad(i, 'many', ex); return; }
    let hitExact = false; const lw = words[i].toLowerCase();
    for (const g of edges) if (g.lit !== undefined && g.ll === lw) hitExact = true;
    let any = false, sawPar = false;
    for (const g of edges) {
      if (g.lit !== undefined) {
        if (hitExact ? g.ll !== lw : !g.ll.startsWith(lw)) continue;
        any = true; walk(g.to, i + 1, { ...args, [g.lit]: true }, score + (hitExact ? 4 : 3), canon.concat(g.lit), ex + (hitExact ? 1 : 0));
      } else {
        if (hitExact) continue;
        sawPar = true;
        const r = takeParam(g, words, i, n, ctx); if (!r) continue;
        any = true;
        const na = { ...args }; if (g.par in na && g.type !== 'if') { (na.$more ??= {}); na.$more = { ...na.$more, [g.par]: [...(na.$more[g.par] || [na[g.par]]), r[0]] }; } na[g.par] = r[0];
        walk(g.to, i + r[1], na, score + (g.type === 'word' || g.type === 'text' ? 1 : 2.5), canon.concat(r[2]), ex);
      }
    }
    if (!any) bad(i, sawPar ? 'par' : end ? 'many' : 'unr', ex);
  }
  walk(nfa.s, 0, {}, 0, [], 0);
  return { done, fail };
}

// what may follow the first n complete words ("?" and Tab)
export function nexts(cmd, words, n, ctx) {
  const out = [];
  function walk(s, i) {
    const { edges, end } = closure(cmd.nfa, s);
    if (i === n) { if (end) out.push({ cr: true }); for (const g of edges) out.push(g); return; }
    const lw = words[i].toLowerCase(); let exact = edges.some(g => g.ll === lw);
    for (const g of edges) {
      if (g.lit !== undefined) { if (exact ? g.ll === lw : g.ll.startsWith(lw)) walk(g.to, i + 1); }
      else if (!exact) { const r = takeParam(g, words, i, n, ctx); if (r) walk(g.to, i + r[1]); }
    }
  }
  walk(cmd.nfa.s, 0);
  return out;
}

export const paramHelp = g => (g.type === 'range' ? { help: `INTEGER<${g.lo}-${g.hi}>`, text: 'Value' } : T[g.type]);
