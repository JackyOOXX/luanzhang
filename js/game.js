// 亂長：存檔狀態、成長、肚子、離線結算(純邏輯)
(function (g) {
  const N = typeof module !== 'undefined', D = N ? require('./data.js') : g.D, S = N ? require('./sim.js') : g.S, F = D.F;
  const key = (t, q) => q ? t + '|' + q : t;
  const Rnd = () => Math.random();
  function fresh() {
    return { v: 1, parts: { tail: 1, mouth: 1, leg: 1, spike: 1 }, tree: { c: [null, null, null, null, null] }, slots: F.SLOT0, nut: 0, belly: 0, src: {}, lumps: [], zone: 0, top: 0, auto: true, runs: 0, last: Date.now(), best: null, builds: [null, null, null], seen: { tail: 1, mouth: 1, leg: 1, spike: 1 }, opened: 0, fed: 0, tut: 0, play: 0, clears: {} };
  }
  const owned = s => Object.values(s.parts).reduce((a, b) => a + b, 0);
  function used(tree) { const u = {}; (function w(n) { for (const c of n.c || []) if (c) { const k = key(c.t, c.q); u[k] = (u[k] || 0) + 1; w(c); } })(tree); return u; }
  function free(s, tree) { const u = used(tree || s.tree), o = {}; for (const k in s.parts) { const n = s.parts[k] - (u[k] || 0); if (n > 0) o[k] = n; } return o; }
  const lumpNeed = s => F.LUMP * Math.pow(F.LUMPG, s.lumps.length) * (1 + .25 * Math.min(s.top, 12)) * Math.min(1, .35 + s.opened * .08);
  function mkLump(s, src, boss, R = Rnd) {
    const tb = D.FOES[src].drop, have = k => Object.keys(s.parts).some(p => p.split('|')[0] === k) || s.lumps.some(l => l.t === k), miss = tb.filter(k => !have(k));
    let t = tb[Math.floor(R() * 3)]; if (miss.length && (boss || R() < .6)) t = miss[Math.floor(R() * miss.length)];
    let q = null; if (R() < (boss && !miss.length ? .8 : F.QUIRK) && s.opened + s.lumps.length > 3) { const qs = Object.keys(D.QUIRKS).filter(k => D.QUIRKS[k].on.includes(t)); q = qs[Math.floor(R() * qs.length)]; }
    return { src, t, q, boss: !!boss, id: Math.floor(R() * 1e9) };
  }
  function eat(s, food, R = Rnd) { // 吃進去：養分＋肚子裡結塊
    let sum = 0; for (const k in food) { sum += food[k]; s.src[k] = (s.src[k] || 0) + food[k]; } s.nut += sum; s.belly += sum; let n = 0;
    while (s.belly >= lumpNeed(s) && n < 400) { s.belly -= lumpNeed(s); let r = R() * Object.values(s.src).reduce((a, b) => a + b, 0), src = null; for (const k in s.src) { src = k; r -= s.src[k]; if (r <= 0) break; } s.lumps.push(mkLump(s, src, false, R)); for (const k in s.src) s.src[k] *= .5; n++; }
    return n;
  }
  function open(s, i) { const l = s.lumps.splice(i, 1)[0]; if (!l) return null; const k = key(l.t, l.q); s.parts[k] = (s.parts[k] || 0) + 1; l.isNew = !s.seen[l.t]; s.seen[l.t] = 1; s.opened++; return l; }
  const feedVal = (s, k) => Math.round((k.includes('|') ? 14 : 8) * (1 + .35 * s.top));
  function feed(s, k) { if (!(free(s)[k] > 0)) return 0; s.parts[k]--; if (!s.parts[k]) delete s.parts[k]; const v = feedVal(s, k); s.nut += v; s.fed++; return v; }
  function buySlot(s) { const c = D.slotCost(s.slots); if (s.slots >= F.SLOTMAX || s.nut < c) return false; s.nut -= c; s.slots++; return true; }
  const world = (s, seed) => new S.World({ tree: S.strip2(s.tree), slots: s.slots, zone: s.zone, seed, mode: 'road' });
  const far = w => w.z * F.SECT + w.sect + (w.cleared ? 0 : Math.min(.99, w.foes.length ? 1 - w.foes.reduce((a, e) => a + e.hp, 0) / Math.max(1, w.foes.reduce((a, e) => a + e.max, 0)) : 0));
  // 一趟結束：記錄、換區。回傳發生了什麼
  function finish(s, w, R = Rnd) {
    s.runs++; const r = { cleared: w.cleared, far: far(w), killer: w.killer, first: false };
    if (!s.best || r.far >= s.best.far) s.best = { far: r.far, tree: w.o.tree, slots: w.o.slots, zone: w.z, seed: w.o.seed, t: w.t, killer: w.killer, cleared: w.cleared };
    if (w.cleared) { s.clears[w.z] = (s.clears[w.z] || 0) + 1; if (w.z === s.top) { r.first = true; s.top++; const l = mkLump(s, D.zone(w.z).f[0], true, R); if (w.z === 0) { l.t = 'neck'; l.q = null; } s.lumps.push(l); /* 第一區頭目固定給長頸，好應付下一區會飛的 */ } s.fails = 0; if (s.auto && s.zone < s.top && !(s.stuck && s.stuck.z === s.zone + 1 && s.stuck.k === sig(s))) { s.zone++; if (s.stuck && s.stuck.k !== sig(s)) s.stuck = null; } }
    else { s.fails = (s.fails || 0) + 1; if (s.auto && s.fails >= 4 && s.zone > 0 && s.zone === s.top) { s.stuck = { z: s.zone, k: sig(s) }; s.zone--; s.fails = 0; r.back = true; } } // 推不動就先回前一區吃
    return r;
  }
  const sig = s => JSON.stringify(S.strip2(s.tree)) + s.slots;
  const retry = s => { if (s.auto && s.stuck && s.stuck.k !== sig(s)) { s.zone = Math.min(s.top, s.stuck.z); s.stuck = null; s.fails = 0; return true; } return false; }; // 換了接法就再去挑戰
  const REST = 3; // 倒下後休息秒數
  // 離線結算：先實際跑，連續失敗夠多次後用平均推算剩下的時間
  function* offline(s, secs, R = Rnd, FAILS = 14) {
    const rep = { secs, runs: 0, kills: {}, food: {}, lumps: 0, killers: {}, hurt: {}, from: s.zone, top0: s.top, sim: 0, best: null }; let left = secs, fails = 0, T = 0, fo = {}, ki = {}, kr = {}, n = 0;
    const add = (a, b, k = 1) => { for (const x in b) a[x] = (a[x] || 0) + b[x] * k; };
    if (!S.count(s.tree)) return rep;
    while (left > 0) {
      const w = world(s, Math.floor(R() * 1e9)); const z = s.zone; let k = 0; while (!w.dead && !w.cleared && w.t < Math.min(240, left)) { w.step(); if (++k % 1500 === 0) yield rep; }
      const t = w.t + REST, fin = w.dead || w.cleared; left -= t; rep.sim += t; rep.runs++; add(rep.food, w.food); add(rep.kills, w.kills); rep.lumps += eat(s, w.food, R); add(rep.hurt, w.hurtBy);
      if (fin) { const r = finish(s, w, R); if (r.first) rep.lumps++; if (w.dead) rep.killers[w.killer] = (rep.killers[w.killer] || 0) + 1; if (!rep.best || r.far >= rep.best.far) rep.best = { far: r.far, tree: w.o.tree, slots: w.o.slots, zone: w.z, seed: w.o.seed, t: w.t, killer: w.killer, cleared: w.cleared }; }
      if (s.zone !== z) { fails = 0; T = 0; fo = {}; ki = {}; kr = {}; n = 0; } else if (fin) { fails++; T += t; n++; add(fo, w.food); add(ki, w.kills); if (w.killer) kr[w.killer] = (kr[w.killer] || 0) + 1; }
      yield rep;
      if (fails >= FAILS && left > 0) { const m = left / T; add(rep.kills, ki, m); add(rep.food, fo, m); add(rep.killers, kr, m); rep.runs += Math.round(n * m); s.runs += Math.round(n * m); const f2 = {}; for (const x in fo) f2[x] = fo[x] * m; rep.lumps += eat(s, f2, R); left = 0; }
    }
    return rep;
  }
  S.strip2 = t => ({ c: t.c.map(c => c ? S.strip(c) : null) });
  const G = { fresh, key, used, free, owned, lumpNeed, eat, open, feed, feedVal, buySlot, world, far, finish, offline, REST, mkLump, retry };
  if (N) module.exports = G; else g.G = G;
})(this);
