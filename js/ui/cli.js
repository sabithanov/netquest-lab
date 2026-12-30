// Terminal windows: a tab for every device. The engine's Term runs the commands, this file draws lines and handles keys.
import { icon } from './icons.js';
import { t, esc } from './i18n.js';
import { h, $, win, phone, toast } from './windows.js';
import { Term, Vrp, HostShell, logLine } from '../engine/index.js';

const MAX = 2500;
export class TermView {
  constructor(app, d, session, { console: con = false } = {}) {
    this.app = app; this.d = d; this.el = h('<div class="term" tabindex="-1"><div class="log"></div><div class="now"><label></label><input spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" enterkeyhint="send" aria-label="CLI"></div></div>'); this.log = $('.log', this.el); this.inp = $('input', this.el); this.lab = $('label', this.el); this.hi = -1; this.con = con; this.buf = [];
    this.term = new Term(session, { paging: true, speed: 1, onOut: (x, c) => this.line(x, c), onState: () => this.draw() }); this.term.onHint = (w, dv) => { if (app.meta.opts.hints !== false) this.line('↳ ' + t('h.' + w, { n: dv.name }), 'note'); };
    this.inp.addEventListener('keydown', e => this.key(e)); this.inp.addEventListener('input', () => this.typed()); this.inp.addEventListener('paste', e => { const s = e.clipboardData.getData('text'); if (!/[\r\n]/.test(s)) return; e.preventDefault(); this.paste(s); }); this.el.addEventListener('click', () => { if (!getSelection().toString()) this.focus(); }); this.draw();
  }
  focus() { this.inp.focus({ preventScroll: true }); }
  line(x, c) { if (c === 'clear') { this.log.replaceChildren(); return; } this.buf.push([x, c]); if (!this.raf) this.raf = requestAnimationFrame(() => this.flush()); if (document.hidden) this.flush(); }
  flush() { cancelAnimationFrame(this.raf); this.raf = 0; const f = document.createDocumentFragment(); for (const [x, c] of this.buf.splice(0)) { const e = document.createElement('div'); e.className = 'o' + (c ? ' ' + c : ''); if (c === 'in') { const m = /^((?:HRP_[MS])?[<[][^\]>]*[\]>]|\w+>)(.*)$/s.exec(x); if (m) { const b = document.createElement('b'); b.textContent = m[1]; e.append(b, m[2]); } else e.textContent = x; } else e.textContent = x; f.append(e); } this.log.append(f); while (this.log.childElementCount > MAX) this.log.firstChild.remove(); this.el.scrollTop = this.el.scrollHeight; }
  draw() {
    const p = this.term.prompt, off = p === null; this.el.classList.toggle('isoff', off); const n = $('.now', this.el); n.hidden = off || (this.term.busy && !this.term.more); let o = $('.off', this.el);
    if (off) { if (!o) { o = h('<div class="off"></div>'); this.el.append(o); } const b = this.app.net.booting(this.d); if (o.$b !== b) { o.$b = b; o.innerHTML = `${icon(b ? 'gear' : 'power', 34)}<span>${esc(t(b ? 'booting' : 'offTitle', { n: this.d.name }))}</span>${b ? '' : `<button class="btn go">${icon('play', 16)}${t('start')}</button>`}`; const q = $('button', o); if (q) q.onclick = () => this.app.power(this.d, true); } if (this.was !== false && !b) this.log.replaceChildren(); this.was = false; }
    else { o?.remove(); if (this.was === false) { this.was = true; this.hello(); this.draw(); return; } this.was = true; } this.lab.textContent = p ?? ''; this.inp.type = this.term.secret ? 'password' : 'text'; this.inp.readOnly = this.term.more; if (this.term.more) this.inp.value = ''; this.el.scrollTop = this.el.scrollHeight; this.onState?.();
  }
  hello() { if (this.d.kind === 'host') { for (const l of this.term.s.welcome()) this.line(l); return; } if (this.term.s.ready === false) this.term.submit(''); }
  paste(s) { const l = s.replace(/\r/g, '').split('\n'); const first = this.inp.value + l[0]; this.inp.value = ''; this.term.submit([first, ...l.slice(1)].join('\n')); if (l.length > 4) toast(t('pasteCfg', { n: l.length })); this.focus(); }
  enter() { const v = this.inp.value; this.inp.value = ''; this.hi = -1; if (this.term.more) this.term.page('Enter'); else this.term.submit(v); }
  typed() { const v = this.inp.value; if (this.term.more) { this.inp.value = ''; this.term.page(v.slice(-1) || 'q'); return; } if (v.endsWith('?') && !this.term.ask && (this.d.kind !== 'host' || v === '?')) this.help(v.slice(0, -1)); }
  help(v) { this.inp.value = v; const s = this.term.s; if (s.prompt === null) return; this.line(s.prompt + v + '?', 'in'); this.term.count = 0; s.help(v); this.flush(); }
  tab() { const v = this.inp.value, s = this.term.s, l = s.complete?.(v); if (!l) return; if (l.length === 1) { this.inp.value = l[0]; this.cyc = null; return; } if (this.cyc && this.cyc.l.includes(v)) { this.cyc.i = (this.cyc.i + 1) % this.cyc.l.length; } else this.cyc = { l, i: 0 }; this.inp.value = this.cyc.l[this.cyc.i].trimEnd(); this.cyc.l = this.cyc.l.map(x => x.trimEnd()); }
  hist(k) { const H = this.term.hist; if (!H.length) return; this.hi = this.hi < 0 ? (k < 0 ? H.length - 1 : -1) : this.hi + k; if (this.hi >= H.length || this.hi < 0) { this.hi = this.hi < 0 && k < 0 ? 0 : -1; } this.inp.value = this.hi < 0 ? '' : H[this.hi]; requestAnimationFrame(() => this.inp.setSelectionRange(999, 999)); }
  zed() { this.inp.value = ''; const s = this.term.s; if (s.view && s.view.k !== 'user') this.term.submit('return'); }
  key(e) {
    const T = this.term; if (T.more) { if (e.key === ' ' || e.key === 'Enter' || e.key.length === 1 || e.key === 'Escape') { e.preventDefault(); T.page(e.ctrlKey ? 'q' : e.key); } return; }
    if (e.key === 'Enter') { e.preventDefault(); this.enter(); } else if (e.key === 'Tab') { e.preventDefault(); this.tab(); } else if (e.key === 'ArrowUp') { e.preventDefault(); this.hist(-1); } else if (e.key === 'ArrowDown') { e.preventDefault(); this.hist(1); } else if (e.ctrlKey && /^[cсС]$/i.test(e.key) && !getSelection().toString() && this.inp.selectionStart === this.inp.selectionEnd) { e.preventDefault(); this.inp.value = ''; T.interrupt(); } else if (e.ctrlKey && /^[zя]$/i.test(e.key)) { e.preventDefault(); e.stopPropagation(); this.zed(); } else if (e.ctrlKey && /^[uг]$/i.test(e.key)) { e.preventDefault(); this.inp.value = ''; } if (e.key !== 'Tab') this.cyc = null; e.stopPropagation();
  }
  keys() { const b = h('<div class="keys mob"></div>'); for (const [n, f] of [['Tab', () => this.tab()], ['?', () => this.help(this.inp.value)], ['↑', () => this.hist(-1)], ['↓', () => this.hist(1)], ['Space', () => { if (this.term.more) this.term.page(' '); else this.inp.value += ' '; }], ['^C', () => { this.inp.value = ''; this.term.interrupt(); }], ['^Z', () => this.zed()], ['Enter', () => this.enter()]]) { const q = h('<button type="button"></button>'); q.textContent = n; q.onpointerdown = e => e.preventDefault(); q.onclick = () => { f(); this.focus(); }; b.append(q); } return b; }
  tick() { this.term.tick(); if (this.term.prompt === null ? this.was !== false || $('.off', this.el)?.$b !== this.app.net.booting(this.d) : this.was === false) this.draw(); }
}

// ---- the window with one tab per device
export class CliWindow {
  constructor(app) { this.app = app; this.tabs = []; this.cur = null; this.kept = new WeakMap(); } // a closed window keeps the session, as a real console does
  open(d, from) {
    let x = this.tabs.find(q => q.d === d); if (!x) { const old = this.kept.get(d), v = old || new TermView(this.app, d, new Vrp(this.app.net, d)); x = { d, v }; v.onState = () => this.head(); this.tabs.push(x); v.keysEl ??= v.keys(); this.kept.set(d, v); if (this.app.net.running(d) && (!old || v.term.prompt === '' && v.term.s.ready === false)) v.term.submit(''); }
    if (!this.w || this.w.closing) { this.w = win('cli', { title: t('cli'), w: 740, h: 470, from, x: this.app.side(d, 740), onClose: () => { this.tabs = []; this.cur = null; this.w = null; } }); this.w.body.innerHTML = '<div class="tabs" role="tablist"></div>'; this.bar = $('.tabs', this.w.body); this.w.onShow = () => this.cur?.v.focus(); }
    this.w.from = from; this.w.show(); this.pick(x);
  }
  pick(x) { this.cur = x; for (const q of this.tabs) { q.v.el.remove(); q.v.keysEl.remove(); } this.w.body.append(x.v.el, x.v.keysEl); this.head(); x.v.flush(); x.v.draw(); if (!phone() || x.v.term.prompt) x.v.focus(); x.v.el.scrollTop = x.v.el.scrollHeight; }
  head() {
    if (!this.w || !this.bar) return; const net = this.app.net, sig = this.tabs.map(q => q.d.name + q.d.on + net.running(q.d) + (q === this.cur) + q.v.term.stack.length).join('|'); if (sig === this.sig && this.bar.childElementCount) return; this.sig = sig; this.bar.replaceChildren();
    for (const q of this.tabs) { const deep = q.v.term.stack.length > 1 ? ' › ' + q.v.term.s.d.name : '', b = h(`<div class="tab ${net.running(q.d) ? 'up' : net.booting(q.d) ? 'wait' : ''} ${q === this.cur ? 'on' : ''}" role="tab"><i></i><span></span><button class="x" title="${t('close')}">${icon('close', 13)}</button></div>`); $('span', b).textContent = q.d.name + deep; b.onclick = e => { if (e.target.closest('.x')) this.shut(q); else this.pick(q); }; this.bar.append(b); }
    const c = h('<div class="cbar"></div>'), add = (ic, k, f) => { const b = h(`<button class="ib" title="${t(k)}">${icon(ic, 17)}</button>`); b.onclick = f; c.append(b); }; add('gear', 'settings', () => this.app.openDevice(this.cur.d)); add('copy', 'copy', () => { navigator.clipboard?.writeText(this.cur.v.log.innerText); toast(t('copied')); }); this.bar.append(c); this.w.title(`${this.cur.d.name} · ${this.cur.d.m.full}`);
  }
  shut(q) { const i = this.tabs.indexOf(q); this.tabs.splice(i, 1); if (!this.tabs.length) { this.w.close(); return; } if (this.cur === q) this.pick(this.tabs[Math.max(0, i - 1)]); else this.head(); }
  drop(d) { const q = this.tabs.find(x => x.d === d); this.kept.get(d)?.term.close(); this.kept.delete(d); if (q) this.shut(q); }
  tick() { for (const q of this.tabs) q.v.tick(); if (this.w) this.head(); }
  logs(d, l) { for (const q of this.tabs) if (q.d === d) consoleLog(q.v, d, l); }
}
// messages of a device appear on its console unless they are switched off
export function consoleLog(v, d, l) { const s = v.term.stack[0]; if (v.term.stack.length > 1 || !s.mon || d.cfg?.e['undo info-center enable'] || !s.ready) return; v.line(logLine(d, l), 'log'); }
export { HostShell };
