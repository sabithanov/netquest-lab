// Projects kept in this browser (IndexedDB; plain memory if the browser forbids it).
const mem = new Map(); let dbp = null;
const db = () => (dbp ??= new Promise(ok => { try { const r = indexedDB.open('netquest-lab', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } }));
async function tx(mode, f) { const d = await db(); if (!d) return null; return new Promise((ok, no) => { const q = d.transaction('p', mode), r = f(q.objectStore('p')); q.oncomplete = () => ok(r.result); q.onerror = () => no(q.error); q.onabort = () => no(q.error); }); }
export async function put(id, v) { mem.set(id, v); await tx('readwrite', s => s.put(v, id)); }
export async function get(id) { return (await tx('readonly', s => s.get(id))) ?? mem.get(id) ?? null; }
export async function drop(id) { mem.delete(id); await tx('readwrite', s => s.delete(id)); }
export async function all() { const d = await db(); const l = d ? await new Promise(ok => { const o = [], c = d.transaction('p').objectStore('p').openCursor(); c.onsuccess = () => { const k = c.result; if (!k) { ok(o); return; } o.push({ id: k.key, ...k.value }); k.continue(); }; c.onerror = () => ok(o); }) : [...mem].map(([id, v]) => ({ id, ...v })); return l.sort((a, b) => b.t - a.t); }
