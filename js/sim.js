// 亂長：戰鬥模擬(純邏輯、固定步長、同種子同結果)。y 向下為正，地面 y=0。
(function (g) {
  const D = typeof module !== 'undefined' ? require('./data.js') : g.D;
  const { PARTS, FOES, F } = D, DT = 1 / 60, PI = Math.PI;
  const BR = 30, SOCK = [0.33, -0.7, -1.57, -2.44, -3.47]; // 身體五個接口：前、前上、上、後上、後
  function rng(s) { s >>>= 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
  const ease = u => u * u * u * (u * (u * 6 - 15) + 10);

  // 樹：{c:[5]}，部位：{t,q,c:[...]}
  function count(n) { let k = n.t ? 1 : 0; for (const c of n.c || []) if (c) k += count(c); return k; }
  function compile(tree, sc) {
    const L = [];
    const walk = (n, par, slot) => {
      const P = PARTS[n.t], big = n.q === 'big';
      const o = { i: L.length, t: n.t, q: n.q, par, slot, mv: !!P.mv, len: P.len * sc * (big ? 1.25 : 1), r: P.r * sc * (big ? 1.45 : 1), m: P.m * (big ? 2 : 1), src: n,
        a: 0, ext: 1, ph: 0, st: 0, side: n.q === 'rev' ? -1 : 1, x0: 0, y0: 0, x1: 0, y1: 0, ang: 0, v: 0, vx: 0, vy: 0, w: 0, pa: 0, shake: 0, cd: 0, grab: null, first: true, kids: [], el: n.t === 'eel' };
      L.push(o); if (par >= 0) L[par].kids.push(o.i);
      (n.c || []).forEach((c, s) => c && walk(c, o.i, s));
    };
    (tree.c || []).forEach((c, s) => c && walk(c, -1, s));
    let wings = 0;
    for (const o of L) { if (o.t === 'wing') wings++; if (o.t === 'eel') { if (o.par >= 0) L[o.par].el = true; for (const k of o.kids) L[k].el = true; } }
    const light = Math.pow(0.84, Math.min(wings, 4));
    // 負重＝後面每一塊的重量×離這裡多遠
    for (const o of L) {
      let load = 0, reach = 0;
      const go = (i, d) => { const n = L[i], e = d + n.len * (n.slot === 1 && i !== o.i ? 1 : 1); if (i !== o.i) load += n.m * (d + n.len * .5) / (50 * sc); reach = Math.max(reach, e + n.r); for (const k of n.kids) go(k, L[k].slot === 1 ? d + n.len * .55 : e); };
      go(o.i, 0); o.load = load * light; o.reach = reach;
      let p = o.par; o.lead = -1; while (p >= 0) { if (L[p].t === 'tail') { o.lead = p; break; } p = L[p].par; }
    }
    L.wings = wings; return L;
  }
  const qf = o => o.q === 'fast' ? .62 : o.q === 'slow' ? 1.5 : 1, qa = o => o.q === 'fast' ? .65 : o.q === 'slow' ? 1.6 : 1;

  function place(cre) { // 由關節算出每塊的位置
    const L = cre.L;
    for (const o of L) {
      let bx, by, ba;
      if (o.par < 0) { ba = SOCK[o.slot] + cre.tilt; bx = cre.x + Math.cos(ba) * cre.r * .82; by = cre.y + Math.sin(ba) * cre.r * .82; }
      else { const p = L[o.par]; ba = p.ang; if (o.slot === 1) { bx = p.x0 + (p.x1 - p.x0) * .55; by = p.y0 + (p.y1 - p.y0) * .55; ba -= 1.1; } else { bx = p.x1; by = p.y1; } }
      o.x0 = bx; o.y0 = by; o.ang = ba + o.a;
      o.x1 = bx + Math.cos(o.ang) * o.len * o.ext; o.y1 = by + Math.sin(o.ang) * o.len * o.ext;
      if (o.y1 > -9) { o.y1 = -9; }
    }
  }

  class World {
    constructor(o) {
      this.o = o; this.R = rng(o.seed || 1); this.t = 0; this.z = o.zone || 0; this.mode = o.mode || 'road';
      this.mainTree = o.tree; this.foes = []; this.shots = []; this.kids = []; this.ev = []; this.sect = 0; this.gap = .6; this.sectT = 0;
      this.food = {}; this.kills = {}; this.dmgBy = {}; this.hurtBy = {}; this.score = 0; this.dealt = 0; this.dead = false; this.cleared = false; this.uid = 1; this.killer = null;
      const hp = F.HP0 + F.HPS * (o.slots || F.SLOT0);
      this.me = this.mk(o.tree, 0, 1, hp); this.me.main = true;
    }
    mk(tree, x, sc, hp) {
      const c = { x, y: -(BR + 16) * sc, r: BR * sc, sc, L: compile(tree, sc), hp, max: hp, tilt: 0, hurt: 0, walk: 0, life: 1e9, bump: 0, vx: 0, sq: 0 };
      place(c); for (const o of c.L) o.pa = o.ang; return c;
    }
    pow() { // 目前強度
      if (this.mode === 'stress') { const k = Math.pow(1.17, this.sect); return [k, Math.pow(1.1, this.sect)]; }
      const s = this.mode === 'road' ? this.z + this.sect / F.SECT : this.z; return [Math.pow(F.HG, s), Math.pow(F.DG, s)];
    }
    foe(type, elite, side, k) {
      const B = FOES[type], [ph, pd] = this.pow(), R = this.R, big = elite ? 1.45 : 1;
      const e = { id: this.uid++, k: type, elite: !!elite, r: B.r * big, hp: B.hp * ph * (elite ? 3.2 : 1), arm: (this.mode === 'road' && this.z === 0 ? 0 : B.arm) * Math.pow(ph, .5) * (elite ? 1.2 : 1), dmg: B.dmg * pd * (this.mode === 'road' && this.z === 0 ? .8 : 1) * (elite ? 1.5 : 1), sp: B.sp * (.9 + R() * .2), mass: B.mass * (elite ? 3 : 1),
        x: this.me.x + side * (420 + k * (type === 'swarm' ? 26 : type === 'crab' ? 70 : 60) + R() * 20), y: 0, vx: 0, vy: 0, t: R() * B.cd, wind: 0, cd: {}, po: 0, pt: 0, slow: 0, flash: 0, ph: R() * 6.28, held: 0, off: 50 + R() * 90, hh: 168 + R() * 26, side };
      e.max = e.hp; e.y = type === 'flyer' ? -e.hh - 40 : -e.r; this.foes.push(e); return e;
    }
    spawn() {
      const R = this.R; let types, n = 1, boss = false;
      if (this.mode === 'road') { types = D.zone(this.z).f; boss = this.sect === F.SECT - 1; n = (.7 + this.sect * .12) * (this.z === 0 ? .72 : 1); }
      else { types = [this.o.enemy]; n = 1; }
      if (types.length > 1) n *= .66;
      for (const ty of types) {
        let c = Math.max(1, Math.round(FOES[ty].cnt * n)); if (boss && ty === types[0]) { this.foe(ty, true, 1, 0); c = ty === 'giant' ? 0 : Math.ceil(c * .6); }
        if (ty === 'giant') c = Math.min(c, 1);
        for (let i = 0; i < c; i++) this.foe(ty, false, ty === 'swarm' && (this.z === 0 && this.mode === 'road' ? i % 3 === 2 : i % 2 === 1) && !(this.mode === 'road' && this.z === 0 && this.sect < 2) ? -1 : 1, i + (boss ? 1 : 0));
      }
      this.sectT = 0; this.ev.push({ k: 'wave', boss });
    }
    near(x, y, max) { let b = null, bd = max * max; for (const e of this.foes) { if (e.hp <= 0) continue; const dx = e.x - x, dy = e.y - y, r = Math.max(0, Math.sqrt(dx * dx + dy * dy) - e.r); if (r * r < bd) { bd = r * r; b = e; } } return b; }

    move(c) { // 讓每個會動的部位動起來
      const L = c.L, mad = c.hurt > 0;
      for (const o of L) {
        if (!o.mv) { o.a += (0 - o.a) * .2; continue; }
        const sp = (o.q === 'mad' && mad ? 2 : 1), dt = DT * sp;
        if (o.t === 'tail') {
          const P = 1.0 * (1 + .24 * o.load) * qf(o), A = Math.min(1.25 * qa(o), 2.1), Ts = P * .45;
          if (o.st === 0) {
            o.ph += dt; const act = this.near(o.x0, o.y0, 330), want = act ? o.side * A : Math.sin(this.t * 1.7 + o.i) * .28;
            o.a += (want - o.a) * (act ? .16 : .06);
            const lead = o.lead >= 0 ? L[o.lead] : null;
            const go = lead ? lead.st === 1 && lead.ph > .16 : this.near(o.x0, o.y0, o.reach * 1.08);
            if (go && o.ph > P * .55) { o.st = 1; o.ph = 0; o.from = o.a; o.k = 0; if (c.main) this.ev.push({ k: 'swing', x: o.x1, y: o.y1, l: o.reach }); }
          } else { o.ph += dt / Ts; const u = Math.min(1, o.ph); o.a = o.from + (-o.side * A - o.from) * ease(u); if (u >= 1) { o.st = 0; o.ph = 0; o.side = -o.side; } }
        } else if (o.t === 'leg') {
          const P = .55 * (1 + .3 * o.load) * qf(o); o.ph += dt; const E = 1.5 * qa(o), base = o.q === 'rev' ? PI : 0;
          if (o.st === 0) { o.a += (base + Math.sin(this.t * 3 + o.i) * .08 - o.a) * .2; o.ext += (.8 - o.ext) * .2; if (o.ph > P * .6 && this.near(o.x0, o.y0, o.reach + o.len * E)) { o.st = 1; o.ph = 0; } }
          else { const u = o.ph / (P * .4); o.ext = u < .35 ? .8 + (E + .2) * (u / .35) : .8 + (E + .2) * Math.max(0, 1 - (u - .35) / .65); if (u >= 1) { o.st = 0; o.ph = 0; } }
        } else if (o.t === 'neck' || o.t === 'tent') {
          const T = o.t === 'tent', EX = (T ? 1.9 : 2.3) * Math.min(1.35, qa(o)), P = (T ? 1.9 : .8) * (1 + .26 * o.load) * qf(o); o.ph += dt;
          const tail = o.reach - o.len, e = o.grab && o.grab.hp > 0 ? o.grab : this.near(o.x0, o.y0, o.len * EX + tail + 6);
          const base = o.ang - o.a;
          if (e) {
            const want = clamp(wrap(Math.atan2(e.y - o.y0, e.x - o.x0) - base), -2.5, 2.5), w = 7 / (1 + .28 * o.load) * dt / qf(o), d = want - o.a; o.a += clamp(d, -w, w);
            const dist = Math.hypot(e.x - o.x0, e.y - o.y0) - tail * .6 - e.r * .5, lim = clamp(dist / o.len, .55, EX);
            if (o.grab) {
              const g1 = o.grab; o.ext += (.6 - o.ext) * .05 * sp; o.gt -= DT;
              const hx = o.x0 + Math.cos(o.ang) * (o.len * o.ext + tail * .55), hy = o.y0 + Math.sin(o.ang) * (o.len * o.ext + tail * .55);
              g1.x += (hx - g1.x) * .35; g1.y += (Math.min(hy, -g1.r) - g1.y) * .35; g1.held = 3; if (o.gt <= 0) { o.grab = null; o.ph = 0; o.st = 0; }
            } else if (o.st === 0) { o.ext += (.7 - o.ext) * .15; if (o.ph > P * .55 && Math.abs(d) < .35) { o.st = 1; o.ph = 0; } }
            else {
              const u = o.ph / (P * .45); o.ext = u < .4 ? .7 + (lim - .7) * (u / .4) : lim + (.7 - lim) * Math.min(1, (u - .4) / .6);
              if (T && u > .25 && u < .8 && e.k !== 'giant' && !(e.elite && e.k === 'crab') && Math.hypot(e.x - o.x1, e.y - o.y1) < e.r + tail + 14) { o.grab = e; o.gt = 1.3; this.ev.push({ k: 'grab', x: e.x, y: e.y }); }
              if (u >= 1) { o.st = 0; o.ph = 0; }
            }
          } else { o.grab = null; o.st = 0; o.a += (Math.sin(this.t * 1.3 + o.i) * .25 - o.a) * .05; o.ext += (.75 - o.ext) * .1; }
        } else if (o.t === 'spin') { o.a = wrap(o.a + (o.q === 'rev' ? -1 : 1) * 8.5 / (1 + .27 * o.load) * dt); }
        else if (o.t === 'wing') { o.ph += dt * 2 * PI * 2.6 / (1 + .16 * o.load) / qf(o); o.a = Math.sin(o.ph) * .75 * qa(o) * (o.q === 'rev' ? -1 : 1); }
      }
      place(c);
      for (const o of L) {
        const mx = (o.x0 + o.x1) / 2, my = (o.y0 + o.y1) / 2;
        if (o.first) { o.first = false; o.lx = o.x1; o.ly = o.y1; o.vx = o.vy = 0; }
        const vx = (o.x1 - o.lx) / DT, vy = (o.y1 - o.ly) / DT; o.shake += Math.min(60, Math.hypot(vx - o.vx, vy - o.vy)) ; o.vx = vx; o.vy = vy; o.v = Math.hypot(vx, vy); o.lx = o.x1; o.ly = o.y1; o.mx = mx; o.my = my;
        o.w += (wrap(o.ang - o.pa) / DT - o.w) * .35; o.pa = o.ang;
      }
    }
    hit(e, dmg, o, c, kind) {
      const pre = e.hp; let d = dmg; if (kind !== 'poison') d = Math.max(dmg * .12, dmg - e.arm); d = Math.min(d, e.hp); e.hp -= d; this.dealt += d;
      const id = c && c.main ? o.i : o ? (c.eggI) : -1; if (id >= 0) this.dmgBy[id] = (this.dmgBy[id] || 0) + d;
      if (kind !== 'poison') { if (this.t - (e.lf || -9) > (e.k === 'giant' ? .45 : .2)) { e.flash = e.k === 'giant' ? .07 : .1; e.lf = this.t; } this.ev.push({ k: 'hit', x: o ? (o.x1 + e.x) / 2 : e.x, y: o ? (o.y1 + e.y) / 2 : e.y, d, t: kind, weak: d < dmg * .3, big: d > 28 }); }
      if (pre > 0 && e.hp <= 0) this.die(e, o, c); return d;
    }
    die(e, o, c) {
      const B = FOES[e.k], fd = B.food * (e.elite ? 4 : 1) * (1 + .25 * this.z); this.food[e.k] = (this.food[e.k] || 0) + fd; this.kills[e.k] = (this.kills[e.k] || 0) + 1; this.score += e.max / 1;
      this.ev.push({ k: 'die', e, x: e.x, y: e.y });
      if (o && o.q === 'boom') { this.ev.push({ k: 'boom', x: e.x, y: e.y }); for (const f of this.foes) if (f !== e && f.hp > 0 && Math.hypot(f.x - e.x, f.y - e.y) < 85 + f.r) this.hit(f, e.max * .22 + 4, { i: o.i, x1: f.x, y1: f.y }, c, 'boom'); }
    }
    poison(e, o, c, n) { e.po = Math.min(12, e.po + n); e.pt = 4; e.pn = o; e.pc = c; }
    contact(c) {
      for (const o of c.L) {
        if (o.t === 'egg' && c.main) {
          if (o.shake > 1500 && o.cd <= this.t && this.kids.length < 4 && this.foes.length) {
            o.shake = 0; o.cd = this.t + 1.6; const sub = { c: [o.src.c && o.src.c[0] ? strip(o.src.c[0]) : null, null, null, null, null] };
            const k = this.mk(sub, o.x1, .62, 22 * this.pow()[1] * (o.q === 'big' ? 2 : 1)); k.life = 9; k.y = Math.min(o.y1, k.y); k.vy = 0; k.eggI = o.i; k.egg = o; this.kids.push(k); this.ev.push({ k: 'born', x: o.x1, y: o.y1 });
          }
        }
        for (const e of this.foes) {
          if (e.hp <= 0) continue;
          const ddx = e.x - o.x0, ddy = e.y - o.y0, rr = e.r + o.r + o.len * o.ext; if (ddx * ddx + ddy * ddy > rr * rr) continue;
          // 線段到敵人的距離
          const sx = o.x1 - o.x0, sy = o.y1 - o.y0, u = clamp((ddx * sx + ddy * sy) / (sx * sx + sy * sy + .01), 0, 1), px = o.x0 + sx * u, py = o.y0 + sy * u, dd = Math.hypot(e.x - px, e.y - py); if (dd > e.r + o.r) continue;
          if ((e.cd[o.i + (c.id || 0) * 100] || 0) > this.t) continue;
          let cd = .4, dmg = 0, kind = 'blunt', kb = 0; const v = o.v * (.35 + .65 * u), s = c.main ? 1 : .55;
          switch (o.t) {
            case 'mouth': dmg = 9; cd = .45; kind = 'bite'; kb = -10; break;
            case 'spike': dmg = Math.min(80, .031 * v + 1); cd = .32; kind = 'stab'; kb = v * .1; break;
            case 'sac': dmg = 1; cd = .4; kind = 'sac'; this.poison(e, o, c, c.main ? 2 : 1); break;
            case 'shell': dmg = 3 + .012 * v; cd = .5; kb = 90 + v * .2; break;
            case 'eel': dmg = 4; cd = .5; kind = 'zap'; break;
            case 'egg': continue;
            case 'leg': dmg = o.st ? 5 : 0; cd = .4; kb = o.st ? 190 : 0; break;
            default: dmg = .007 * v; cd = .45; kb = v * .06;
          }
          if (dmg < .6) continue;
          e.cd[o.i + (c.id || 0) * 100] = this.t + cd;
          const got = this.hit(e, dmg * s, o, c, kind);
          if (o.t === 'mouth' && c.main) { const h = Math.min(this.me.max - this.me.hp, got * .16); if (h > 0) this.me.hp += h; }
          if (o.q === 'glue') e.slow = 1.6;
          const dir = Math.sign(e.x - c.x) || 1; if (kb) { e.vx += dir * kb / e.mass; }
          if (o.el) { let n = 0; for (const f of this.foes) { if (f === e || f.hp <= 0 || n >= 3) continue; if (Math.hypot(f.x - e.x, f.y - e.y) < 130 + f.r) { n++; this.ev.push({ k: 'arc', x: e.x, y: e.y, x2: f.x, y2: f.y }); this.hit(f, (3 + dmg * .5) * s, { i: o.i, x1: f.x, y1: f.y, q: o.q }, c, 'zap'); } } if (e.hp > 0 && o.t !== 'eel') this.hit(e, 3 * s, { i: o.i, x1: e.x, y1: e.y, q: o.q }, c, 'zap'); }
        }
        if (o.t === 'sac' && o.v > 430 && o.cd <= this.t && this.near(o.x1, o.y1, 380)) { o.cd = this.t + .3; const k = .62; this.shots.push({ good: 1, x: o.x1, y: o.y1, vx: clamp(o.vx * k, -560, 560), vy: clamp(o.vy * k, -560, 560), r: 9 * c.sc, t: 1.6, o, c, dmg: 0 }); this.ev.push({ k: 'spit', x: o.x1, y: o.y1 }); }
      }
    }
    guard(x, y, tx, ty) { // 硬殼有沒有擋在這條線上
      for (const c of [this.me, ...this.kids]) for (const o of c.L) { if (o.t !== 'shell') continue; const dx = tx - x, dy = ty - y, u = clamp(((o.mx - x) * dx + (o.my - y) * dy) / (dx * dx + dy * dy + .01), 0, 1); if (Math.hypot(o.mx - x - dx * u, o.my - y - dy * u) < o.r + 5) return o; } return null;
    }
    hurt(c, dmg, type, x, y) {
      const rage = this.sectT > 35 ? 1 + (this.sectT - 35) * .12 : 1; dmg *= rage; c.hp -= dmg; c.hurt = 1.5; c.sq = .25; if (!c.main) return;
      this.hurtBy[type] = (this.hurtBy[type] || 0) + dmg; this.ev.push({ k: 'hurt', x, y, d: dmg }); if (c.hp <= 0 && !this.dead) { this.dead = true; this.killer = type; this.ev.push({ k: 'dead' }); }
    }
    foeStep(e) {
      const B = FOES[e.k]; e.flash = Math.max(0, e.flash - DT); e.slow = Math.max(0, e.slow - DT); e.ph += DT;
      if (e.po > 0) { const d = e.po * 1.45 * DT; this.hit(e, d, e.pn, e.pc, 'poison'); e.pt -= DT; if (e.pt <= 0) e.po = 0; if (e.hp <= 0) return; }
      let c = this.me, bd = Math.abs(e.x - c.x); for (const k of this.kids) { const d = Math.abs(e.x - k.x); if (d < bd - 10) { bd = d; c = k; } }
      const slow = e.slow > 0 ? .4 : 1; if (e.held > 0) { e.held--; e.vx = 0; e.wind = 0; return; }
      e.vx *= .9; e.x += e.vx * DT; const dx = c.x - e.x, dir = Math.sign(dx) || 1; e.dir = dir;
      if (e.k === 'flyer') {
        const tx = this.me.x + e.off * e.side, ty = -e.hh + Math.sin(e.ph * 2.3) * 9; e.x += clamp(tx - e.x, -1, 1) * Math.min(Math.abs(tx - e.x), e.sp * slow * DT); e.y += (ty - e.y) * .06;
        e.t -= DT * slow; if (Math.abs(tx - e.x) < 60 && e.t <= 0) { if (e.wind <= 0) e.wind = .4; e.wind -= DT * slow; if (e.wind <= 0) { e.t = B.cd * (.85 + this.R() * .3); e.wind = 0; const m = this.me, L = Math.hypot(m.x - e.x, m.y - e.y); this.shots.push({ x: e.x, y: e.y + 8, vx: (m.x - e.x) / L * 230, vy: (m.y - e.y) / L * 230, r: 8, t: 2.5, dmg: e.dmg, k: e.k }); this.ev.push({ k: 'foeSpit', x: e.x, y: e.y }); } }
        return;
      }
      const rng_ = e.k === 'giant' ? 52 : 9, gap = Math.abs(dx) - e.r - c.r;
      if (gap > rng_) { e.x += dir * Math.min(e.sp * slow * DT, gap - rng_ + .01); e.t = Math.max(e.t - DT, B.cd * .3); e.wind = 0; e.walk = 1; } else {
        e.walk = 0; if (e.k !== 'giant' && gap < -4) e.x -= dir * 60 * DT;
        e.t -= DT * slow; const W = e.k === 'giant' ? .75 : .25; if (e.t <= 0) { if (!e.wind) e.wind = W; e.wind -= DT * slow; if (e.wind <= 0) { e.wind = 0; e.t = B.cd * (.85 + this.R() * .3); e.hitT = .2; const sh = this.guard(e.x, e.y, c.x, c.y); if (sh) { this.ev.push({ k: 'block', x: sh.mx, y: sh.my }); e.vx -= dir * 60 / e.mass; this.hurt(c, e.dmg * .06, e.k, sh.mx, sh.my); } else this.hurt(c, e.dmg, e.k, c.x - dir * c.r * .7, c.y); } }
      }
      e.hitT = Math.max(0, (e.hitT || 0) - DT);
      e.y = -e.r - (e.k === 'swarm' && e.walk ? Math.abs(Math.sin(e.ph * 7)) * 14 : 0);
    }
    step() {
      if (this.dead || this.cleared) return; this.ev.length = 0; this.t += DT; this.sectT += DT; const m = this.me;
      if (!this.foes.length) {
        this.gap -= DT; if (this.gap <= 0) this.spawn(); 
      }
      const ahead = this.near(m.x, m.y, 250); m.going = !ahead; if (!ahead) { m.x += 85 * DT; m.walk += 85 * DT; }
      m.y = -(BR + 16) + Math.sin(m.walk * .11) * (m.going ? 3 : 0) + Math.sin(this.t * 2.4) * 1.5; m.hurt = Math.max(0, m.hurt - DT); m.sq = Math.max(0, m.sq - DT);
      this.move(m);
      for (const k of this.kids) {
        const e = this.near(k.x, k.y, 600), far = e ? Math.abs(e.x - k.x) - e.r - k.r : 0, rch = 10; k.id = k.id || this.uid++; k.life -= DT; k.hurt = Math.max(0, k.hurt - DT); k.sq = Math.max(0, k.sq - DT);
        if (e && far > rch) { const s = Math.sign(e.x - k.x) * 130 * DT; k.x += s; k.walk += Math.abs(s); }
        const gy = -(BR + 12) * k.sc; if (k.y < gy) { k.vy += 900 * DT; k.y = Math.min(gy, k.y + k.vy * DT); } this.move(k);
        k.bump -= DT; if (e && far <= rch + 4 && k.bump <= 0 && Math.abs(e.y - k.y) < e.r + 40) { k.bump = .7; this.hit(e, 3, { i: 0, x1: k.x, y1: k.y }, k, 'blunt'); }
      }
      this.contact(m); for (const k of this.kids) this.contact(k);
      for (const e of this.foes) if (e.hp > 0) this.foeStep(e);
      // 敵人彼此推開
      const Fs = this.foes; for (let i = 0; i < Fs.length; i++) for (let j = i + 1; j < Fs.length; j++) { const a = Fs[i], b = Fs[j]; if (a.k !== b.k || a.k === 'flyer') continue; const d = b.x - a.x, r = (a.r + b.r) * .62; if (Math.abs(d) < r) { const p = (r - Math.abs(d)) * .08 * (d < 0 ? -1 : 1); a.x -= p; b.x += p; } }
      for (const s of this.shots) {
        s.t -= DT; s.x += s.vx * DT; s.y += s.vy * DT;
        if (s.good) { s.vy += 620 * DT; for (const e of Fs) if (e.hp > 0 && Math.hypot(e.x - s.x, e.y - s.y) < e.r + s.r) { this.poison(e, s.o, s.c, 2); this.hit(e, 1, s.o, s.c, 'sac'); this.ev.push({ k: 'splat', x: s.x, y: s.y }); s.t = 0; break; } if (s.y > 0) { s.t = 0; this.ev.push({ k: 'splat', x: s.x, y: 0 }); } }
        else {
          let done = false; for (const c of [m, ...this.kids]) for (const o of c.L) if (!done && o.t === 'shell' && Math.hypot(o.mx - s.x, o.my - s.y) < o.r + s.r + 4) { done = true; s.t = 0; this.ev.push({ k: 'block', x: s.x, y: s.y }); }
          if (!done && Math.hypot(m.x - s.x, m.y - s.y) < m.r + s.r) { s.t = 0; this.hurt(m, s.dmg, s.k, s.x, s.y); } if (s.y > 0) s.t = 0;
        }
      }
      this.shots = this.shots.filter(s => s.t > 0); this.kids = this.kids.filter(k => k.life > 0 && k.hp > 0 || (this.ev.push({ k: 'pop', x: k.x, y: k.y }), false));
      if (Fs.length) { this.foes = Fs.filter(e => e.hp > 0); if (!this.foes.length) { this.sect++; m.hp = Math.min(m.max, m.hp + m.max * (this.mode === 'stress' ? .06 : .2)); this.gap = this.mode === 'stress' ? .3 : 1.1; this.ev.push({ k: 'sect' }); if (this.mode === 'road' && this.sect >= F.SECT) { this.cleared = true; this.ev.push({ k: 'clear' }); } } }
    }
    run(max) { while (!this.dead && !this.cleared && this.t < max) this.step(); return this; }
  }
  function strip(n) { return { t: n.t, q: n.q, c: (n.c || []).map(c => c ? strip(c) : null) }; }
  const S = { World, compile, place, count, strip, rng, DT, BR, SOCK };
  if (typeof module !== 'undefined') module.exports = S; else g.S = S;
})(this);
