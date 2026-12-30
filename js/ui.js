// 亂長：畫面、操作、主迴圈
(function () {
  const $ = s => document.querySelector(s), { PARTS, QUIRKS, FOES, F } = D, KEY = 'luanzhang.v1', DPR = Math.min(2, window.devicePixelRatio || 1);
  let s = load(), tab = 'body', mode = 'road', W = null, bgW = null, rest = 0, sel = null, drag = null, hist = [], enemy = 'swarm', prev = null, best = null, fx = [], fly = [], txt = [], fz = 0, shk = 0, cam = 0, zoom = 0, T = 0, busy = false, capT = 0, slow = 1, prevTree = '';
  function load() { try { const r = JSON.parse(localStorage.getItem(KEY)); if (r && r.v === 1) return Object.assign(G.fresh(), r); } catch (e) { const bad = localStorage.getItem(KEY); if (bad) { localStorage.setItem(KEY + '.bad', bad); setTimeout(() => cap('存檔讀不出來', '原檔已另外保留，先從頭開始', 6), 300); } } return G.fresh(); }
  let wiped = false, saveErr = false;
  function save() { if (wiped) return; try { localStorage.setItem(KEY, JSON.stringify(s)); saveErr = false; } catch (e) { if (!saveErr) { saveErr = true; cap('存檔失敗', '瀏覽器不讓我寫入，關掉後進度會不見', 6); } } }
  const has = () => S.count(s.tree) > 0, clone = t => S.strip2(t), J = t => JSON.stringify(S.strip2(t)), newSeed = () => Math.floor(Math.random() * 1e9);
  const nm = (t, q) => (q ? QUIRKS[q].n + '的' : '') + PARTS[t].n, node = k => { const [t, q] = k.split('|'); return { t, q: q || null, c: Array(PARTS[t].sock).fill(null) }; };
  const zn = f => { const z = Math.floor(f / F.SECT); return `${D.zone(z).n} 第 ${Math.min(F.SECT, Math.floor(f - z * F.SECT) + 1)} 段`; };
  function cap(a, b, t = 2) { const e = $('#cap'); e.innerHTML = a + (b ? `<small>${b}</small>` : ''); e.hidden = false; capT = t; }

  // ===== 世界切換 =====
  function roadWorld() { return has() ? G.world(s, newSeed()) : null; }
  function setMode(m) {
    if (mode === 'road' && m !== 'road') bgW = W; mode = m; fx = []; fly = []; txt = []; fz = 0; slow = 1; $('#cap').hidden = true; capT = 0;
    if (m === 'road') { W = bgW; bgW = null; if (!W || W.dead || W.cleared) W = roadWorld(); rest = 0; } else if (m === 'test') { W = testWorld(); }
    $('#arena').hidden = m !== 'test'; if (W) cam = W.me.x; hud(true); if (m === 'test') foesel();
  }
  const testWorld = () => new S.World({ tree: clone(s.tree), slots: s.slots, zone: s.zone, seed: newSeed(), mode: 'arena', enemy });
  function edited() { // 接法變了
    if (mode === 'test' && W && W.t > 5 && prevTree !== J(s.tree)) prev = { d: W.dealt / W.t, h: sum(W.hurtBy) / W.t }; prevTree = J(s.tree);
    if (mode !== 'test') setMode('test'); else { W = testWorld(); cam = W.me.x; fx = []; fly = []; }
    tut(); body(); save();
  }
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  function go() { if (!has()) { SND.play('no'); return cap('先接上一個部位', '', 1.5); } G.retry(s); bgW = null; W = null; mode = 'test'; const z = roadWorld(); bgW = z; setMode('road'); s.tut = Math.max(s.tut, 3); tut(); save(); }

  // ===== 事件 → 畫面與聲音 =====
  function part(x, y, n, col, v, g = 500, r = 4) { for (let i = 0; i < n && fx.length < 220; i++) { const a = Math.random() * 6.28, q = v * (.4 + Math.random() * .8); fx.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - v * .3, g, r: r * (.5 + Math.random()), t: .35 + Math.random() * .3, m: .6, col }); } }
  function events(w) {
    for (const e of w.ev) switch (e.k) {
      case 'hit': if (e.weak) { SND.play('weak'); part(e.x, e.y, 2, '#dfe4ee', 90); break; } SND.play(e.t, 55); part(e.x, e.y, e.big ? 9 : 4, e.t === 'zap' ? '#ffe95e' : e.t === 'sac' ? '#8fce3c' : '#fff', e.big ? 240 : 140); if (e.d >= 4 && txt.length < 26) txt.push({ x: e.x, y: e.y - 12, v: Math.round(e.d), t: .6, b: e.big }); if (e.big) { fz = Math.max(fz, .045); shk = Math.max(shk, 4); } break;
      case 'die': fly.push({ e: e.e, x: e.x, y: e.y, t: 0, sx: e.x, sy: e.y }); part(e.x, e.y, 8, DR.FC[e.e.k], 190); if (e.e.elite || e.e.k === 'giant') { fz = .11; shk = 9; SND.play('boom'); } break;
      case 'boom': SND.play('boom'); part(e.x, e.y, 18, '#ff9a4a', 300); shk = Math.max(shk, 6); break;
      case 'arc': fx.push({ arc: 1, x: e.x, y: e.y, x2: e.x2, y2: e.y2, t: .14, m: .14 }); break;
      case 'hurt': SND.play('hurt', 110); part(e.x, e.y, 5, '#f2707a', 150); if (e.d > w.me.max * .09) shk = Math.max(shk, 6); break;
      case 'block': SND.play('block'); part(e.x, e.y, 6, '#9fdbe3', 170); break; case 'splat': part(e.x, e.y, 5, '#8fce3c', 110); break;
      case 'born': SND.play('born'); part(e.x, e.y, 7, '#fbe7c6', 150); break; case 'pop': part(e.x, e.y, 7, '#ffc6a0', 130); break;
      case 'swing': SND.play('swing', 160); break; case 'spit': SND.play('spit', 120); break; case 'dead': SND.play('dead'); fz = .25; shk = 10; break; case 'clear': SND.play('clear'); break;
      case 'wave': if (e.boss && mode !== 'test') cap('頭目來了', '', 1.3); break;
    }
  }
  function eaten(w) { if (mode === 'replay') return; if (sum(w.food)) { const n = G.eat(s, w.food); w.food = {}; if (n) { badge(); tut(); } } }
  function roadTick(w, seen) { // 走一格；seen=畫面上看得到
    w.step(); if (seen) events(w); eaten(w);
    if (w.dead || w.cleared) { eaten(w); const r = G.finish(s, w); save(); const h = sum(w.hurtBy), top = Object.entries(w.hurtBy).sort((a, b) => b[1] - a[1])[0];
      if (seen) { if (w.dead) cap(`被${FOES[w.killer].n}打倒了`, `走到 ${zn(r.far)}。受的傷有 ${Math.round(top[1] / h * 100)}% 來自${FOES[top[0]].n}${r.back ? '。推不動，先回前一區吃東西' : ''}`, 9); else cap(r.first ? `打通 ${D.zone(w.z).n}！` : `走完 ${D.zone(w.z).n}`, r.first ? '頭目身上的東西進了肚子' : '', 9); }
      if (r.first) { badge(); if (tab === 'road') road(); } }
  }
  function step(dt) {
    T += dt; if (capT > 0 && (capT -= dt) <= 0) $('#cap').hidden = true; if (busy) return;
    // 看不到的主線照樣走
    if (mode !== 'road' && has()) { bgAcc += dt; let n = 0; while (bgAcc >= S.DT && n++ < 6) { bgAcc -= S.DT; if (!bgW) { if ((rest -= S.DT) <= 0) bgW = roadWorld(); } else { roadTick(bgW, false); if (bgW.dead || bgW.cleared) { bgW = null; rest = G.REST; } } } if (bgAcc > .2) bgAcc = 0; }
    if (!W) return; if (fz > 0) { fz -= dt; return; } acc += dt * slow; let n = 0;
    while (acc >= S.DT && n++ < 6) { acc -= S.DT;
      if (mode === 'road') { if (W.dead || W.cleared) { if ((rest += S.DT) > G.REST) { rest = 0; W = roadWorld(); $('#cap').hidden = true; fly = []; cam = 0; } } else { roadTick(W, true); rest = 0; } }
      else if (mode === 'test') { if (W.dead) { if ((rest += S.DT) > 1.2) { rest = 0; W = testWorld(); $('#cap').hidden = true; } } else { W.step(); events(W); if (W.dead) { cap(`撐了 ${Math.round(W.t)} 秒`, '', 1.4); rest = 0; } } }
      else if (mode === 'replay') { if (W.dead || W.cleared || W.t >= repEnd + 1) { if ((rest += S.DT) > 2.6) { setMode('road'); break; } } else { slow = W.t > repEnd - .7 ? .4 : 1; W.step(); events(W); if (W.dead) { slow = 1; cap(`死在${FOES[W.killer].n}手上`, zn(G.far(W)), 9); rest = 0; } else if (W.cleared) { cap('這趟全打通了', '', 9); rest = 0; } } }
      if (fz > 0) break;
    }
    if (acc > .2) acc = 0;
  }
  let acc = 0, bgAcc = 0, repEnd = 0;
  function replay(b) { if (!b) return; $('#modal').hidden = true; setMode('replay'); W = new S.World({ tree: b.tree, slots: b.slots, zone: b.zone, seed: b.seed, mode: 'road' }); repEnd = b.t; const st = Math.max(0, b.t - 13); while (W.t < st && !W.dead && !W.cleared) W.step(); W.ev.length = 0; cam = W.me.x; rest = 0; cap('最遠的那一次', zn(b.far), 2.2); }

  // ===== 主畫面 =====
  const vc = $('#view'), vx = vc.getContext('2d'), sizes = new WeakMap();
  function fit(c) { const w = c.clientWidth, h = c.clientHeight, o = sizes.get(c); if (!o || o[0] !== w || o[1] !== h) { sizes.set(c, [w, h]); c.width = Math.round(w * DPR); c.height = Math.round(h * DPR); } return [w, h]; }
  function draw(dt) {
    const [w, h] = fit(vc); if (!w) return; const c = vx; c.setTransform(DPR, 0, 0, DPR, 0, 0); const me = W ? W.me : idle(); let rc = 0; for (const o of me.L) if (o.par < 0) rc = Math.max(rc, o.reach);
    const base = Math.min(w / 500, h / 345, 2), wz = base * Math.min(1, 300 / (130 + rc)); zoom = zoom ? zoom + (wz - zoom) * .06 : wz; const k = zoom, pad = mode === 'test' ? 84 : 44, gy = h - Math.max(pad, 50 * k, h > 560 ? h * .2 : 0);
    cam += (me.x - cam) * Math.min(1, dt * 8); shk *= Math.pow(.002, dt); const ox = w * .42 - cam * k + Math.sin(T * 91) * shk, oy = gy + Math.cos(T * 77) * shk * .7;
    DR.bg(c, w, h, cam, gy, D.zone(W ? W.z : s.zone).i, k); c.save(); c.translate(ox, oy); c.scale(k, k);
    c.fillStyle = 'rgba(58,33,64,.18)'; const sh = (x, r) => { c.beginPath(); c.ellipse(x, 3, r, r * .2, 0, 0, 7); c.fill(); }; sh(me.x, 40); if (W) for (const e of W.foes) sh(e.x, e.r);
    if (W) for (const e of W.foes) DR.foe(c, e, T);
    let near = null; if (W) near = W.near(me.x, me.y, 500); const dx = near ? near.x - me.x : 1, dy = near ? near.y - me.y : 0, dl = Math.hypot(dx, dy) || 1;
    if (W && W.dead && mode !== 'test') { c.save(); c.translate(me.x, 0); c.rotate(-Math.min(1, rest * 4) * .5); c.translate(-me.x, 0); DR.creature(c, me, T, { dead: 1, lumps: s.lumps.length }); c.restore(); } else DR.creature(c, me, T, { lumps: s.lumps.length, lx: dx / dl, ly: dy / dl, main: 1 });
    if (W) for (const q of W.kids) DR.creature(c, q, T, {});
    if (W) for (const q of W.shots) { c.strokeStyle = DR.INK; c.lineWidth = 2; DR.ball(c, q.x, q.y, q.r, q.good ? '#9bdc42' : '#ff8fa8'); }
    for (const q of fly) { q.t += dt / .42; const u = Math.min(1, q.t), tx = me.x + 14, ty = me.y + 4; DR.foe(c, Object.assign({}, q.e, { x: q.sx + (tx - q.sx) * u * u, y: q.sy + (ty - q.sy) * u - Math.sin(u * 3.14) * 70, flash: 0, hp: 1, max: 1, po: 0, slow: 0 }), T, { dead: 1, rot: u * 7, s: Math.max(.12, 1 - u * .85) }); if (u >= 1) { SND.play('gulp', 90); me.sq = .22; } } fly = fly.filter(q => q.t < 1);
    for (const p of fx) { p.t -= dt; if (p.arc) { c.strokeStyle = '#ffe95e'; c.lineWidth = 3.5; c.beginPath(); for (let i = 0; i <= 6; i++) c.lineTo(p.x + (p.x2 - p.x) * i / 6 + (i % 6 ? (Math.random() - .5) * 20 : 0), p.y + (p.y2 - p.y) * i / 6 + (i % 6 ? (Math.random() - .5) * 20 : 0)); c.stroke(); continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y = Math.min(0, p.y + p.vy * dt); c.fillStyle = p.col; c.globalAlpha = Math.min(1, p.t * 4); c.beginPath(); c.arc(p.x, p.y, Math.max(0, p.r), 0, 7); c.fill(); } c.globalAlpha = 1; fx = fx.filter(p => p.t > 0);
    c.textAlign = 'center'; c.lineJoin = 'round'; for (const p of txt) { p.t -= dt; p.y -= 45 * dt; c.font = `900 ${p.b ? 24 : 15}px sans-serif`; c.globalAlpha = Math.min(1, p.t * 3.5); c.strokeStyle = DR.INK; c.lineWidth = 3.5; c.strokeText(p.v, p.x, p.y); c.fillStyle = p.b ? '#ffd23e' : '#fff'; c.fillText(p.v, p.x, p.y); } c.globalAlpha = 1; txt = txt.filter(p => p.t > 0); c.restore();
  }
  let idleC = null; function idle() { if (!idleC || idleC.k !== J(s.tree)) { idleC = pose(s.tree); idleC.k = J(s.tree); } idleC.walk = 0; return idleC; }
  function pose(tree) { const c = { x: 0, y: -(S.BR + 16), r: S.BR, sc: 1, L: S.compile(tree, 1), tilt: 0, sq: 0, hurt: 0, walk: 0, life: 1e9, main: true, going: false }; for (const o of c.L) { o.a = 0; o.ext = o.t === 'tent' || o.t === 'neck' ? .9 : 1; } S.place(c); return c; }
  let hk = ''; function hud() {
    const w = W, z = w ? w.z : s.zone, hp = w ? Math.max(0, w.me.hp) : 1, mx = w ? w.me.max : 1, k = [mode, z, w && w.sect, Math.round(hp), mx, s.top].join(); if (k === hk) return; hk = k;
    $('#zname').textContent = mode === 'test' ? '試打場' : D.zone(z).n; $('#dots').innerHTML = mode === 'test' ? '' : Array.from({ length: F.SECT }, (_, i) => `<i class="${w && i < w.sect ? 'd' : ''} ${i === F.SECT - 1 ? 'b' : ''}"></i>`).join('');
    $('#hpbar i').style.transform = `scaleX(${hp / mx})`; $('#hpbar em').textContent = w ? `${Math.ceil(hp)} / ${mx}` : '';
  }
  function foesel() { $('#foesel').innerHTML = Object.keys(FOES).map(k => `<button data-e="${k}" class="${k === enemy ? 'on' : ''}">${FOES[k].n}</button>`).join(''); }
  let mt = 0; function meter() { if (mode !== 'test' || !W || T - mt < .3) return; mt = T; if (W.t < 3) { $('#meter').innerHTML = has() ? '打打看…' : FOES[enemy].tip; return; } const d = W.dealt / W.t, h = sum(W.hurtBy) / W.t, cmp = (a, b, up) => b == null ? '' : ` <span class="${(a > b) === up ? 'up' : 'dn'}">（上一種 ${b.toFixed(1)}）</span>`; $('#meter').innerHTML = `每秒打 ${d.toFixed(1)}${cmp(d, prev && prev.d, true)}　挨 ${h.toFixed(1)}${cmp(h, prev && prev.h, false)}`; }

  // ===== 身體(接部位) =====
  const bp = $('#bp'), bx = bp.getContext('2d'); let B = null, bk = 1, bo = [0, 0], pcts = {};
  function socks(tree, c) { // 空接口
    const L = []; let i = 0; for (let k = 0; k < 5; k++) if (!tree.c[k]) { const a = S.SOCK[k]; L.push({ p: tree, k, x: c.x + Math.cos(a) * c.r * 1.12, y: c.y + Math.sin(a) * c.r * 1.12 }); }
    (function w(n) { for (let k = 0; k < n.c.length; k++) if (n.c[k]) { const o = c.L[i++], m = n.c[k]; m._i = o.i; for (let q = 0; q < m.c.length; q++) if (!m.c[q]) { if (q === 0) L.push({ p: m, k: 0, x: o.x1 + Math.cos(o.ang) * 9, y: o.y1 + Math.sin(o.ang) * 9 }); else { const a = o.ang - 1.1; L.push({ p: m, k: 1, x: o.x0 + (o.x1 - o.x0) * .55 + Math.cos(a) * 15, y: o.y0 + (o.y1 - o.y0) * .55 + Math.sin(a) * 15 }); } } w(m); } })(tree); return L;
  }
  function parentOf(i) { let r = null; (function w(n) { n.c.forEach((c, k) => { if (c) { if (c._i === i) r = [n, k]; w(c); } }); })(s.tree); return r; }
  function rebuild() { B = pose(s.tree); B.S = socks(s.tree, B); }
  function drawBP(dt) {
    const [w, h] = fit(bp); if (!w || !B) return; const c = bx; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, w, h); let x0 = -62, x1 = 62, y0 = -95, y1 = 4; for (const o of B.L) { x0 = Math.min(x0, o.x1 - 24); x1 = Math.max(x1, o.x1 + 24); y0 = Math.min(y0, o.y1 - 24); y1 = Math.max(y1, o.y1 + 14); }
    const k = Math.min(2.1, w / (x1 - x0), (h - 92) / (y1 - y0)), tx = w / 2 - (x0 + x1) / 2 * k, ty = 30 + (h - 92) / 2 - (y0 + y1) / 2 * k; bk += (k - bk) * .2; bo[0] += (tx - bo[0]) * .2; bo[1] += (ty - bo[1]) * .2; if (!B.ini) { B.ini = 1; if (!drawBP.i) { drawBP.i = 1; bk = k; bo = [tx, ty]; } }
    c.save(); c.translate(...bo); c.scale(bk, bk); DR.creature(c, B, T, { lumps: 0, hot: sel && sel.i !== undefined ? sel.i : drag && drag.ins !== undefined ? drag.ins : -1 });
    const hold = drag && drag.on || sel && sel.k; for (const q of B.S) { const hot = drag && drag.on && drag.to === q, r = hot ? 13 : hold ? 9 + Math.sin(T * 6) * 1.5 : 4.5; c.beginPath(); c.arc(q.x, q.y, r / Math.sqrt(bk) * 1.2, 0, 7); c.fillStyle = hot ? '#e4534f' : hold ? '#ffd23e' : 'rgba(58,33,64,.28)'; c.fill(); if (hold) { c.strokeStyle = DR.INK; c.lineWidth = 2; c.stroke(); } }
    c.font = '700 11px sans-serif'; c.textAlign = 'center'; if (!drag) for (const o of B.L) { const p = pcts[o.i]; if (!p) continue; const x = (o.x0 + o.x1) / 2, y = (o.y0 + o.y1) / 2 + 20; c.fillStyle = 'rgba(58,33,64,.82)'; c.beginPath(); c.roundRect(x - 16, y - 8, 32, 15, 7); c.fill(); c.fillStyle = '#fff'; c.fillText(p + '%', x, y + 3.5); } c.restore();
  }
  let pt = 0; function pct() { if (T - pt < .7) return; pt = T; const w = W; pcts = {}; if (!w || J(w.o.tree) !== J(s.tree)) return; const t = sum(w.dmgBy); if (t > 20) for (const i in w.dmgBy) { const p = Math.round(w.dmgBy[i] / t * 100); if (p) pcts[i] = p; } }
  function body() {
    rebuild(); const n = S.count(s.tree); $('#cnt').textContent = `部位 ${n} / ${s.slots}`; const f = G.free(s), order = Object.keys(PARTS), ks = Object.keys(f).sort((a, b) => order.indexOf(a.split('|')[0]) - order.indexOf(b.split('|')[0]) || a.length - b.length);
    if (sel && sel.k && !f[sel.k]) sel = null; const tr = $('#tray'), sx = tr.scrollLeft, sy = tr.scrollTop; tr.innerHTML = ''; for (const k of ks) { const [t, q] = k.split('|'), b = document.createElement('button'); b.className = 'pt' + (q ? ' q' : '') + (sel && sel.k === k ? ' sel' : ''); b.dataset.k = k; b.innerHTML = `<canvas width="${58 * DPR}" height="${46 * DPR}"></canvas><span>${PARTS[t].n}</span>${f[k] > 1 ? `<em>×${f[k]}</em>` : ''}`; b.setAttribute('aria-label', nm(t, q)); tr.append(b); const c = b.firstChild.getContext('2d'); c.scale(DPR, DPR); DR.icon(c, 58, 46, t, q); } if (!ks.length) tr.innerHTML = '<p style="font-size:14px;color:var(--mut);padding:8px">手上的部位都接上去了。</p>'; tr.scrollLeft = sx; tr.scrollTop = sy;
    info(); slotb(); $('#undo').disabled = !hist.length; $('#strip').disabled = !n; $('#saves').innerHTML = s.builds.map((b, i) => `<button data-b="${i}" class="${b ? 'has' : ''}">接法 ${i + 1}</button>`).join('');
  }
  function slotb() { const c = D.slotCost(s.slots), b = $('#slot'), can = s.nut >= c, m = s.slots >= F.SLOTMAX, h = m ? '接口已經長滿' : `多接一塊：${c} 養分`; if (b.textContent !== h) b.textContent = h; b.disabled = m || !can; b.classList.toggle('can', can && !m); }
  function info() {
    const e = $('#info'); let t, q, act = ''; if (sel && sel.k) { [t, q] = sel.k.split('|'); act = `<button id="feed">餵回去<br>+${G.feedVal(s, sel.k)}</button>`; } else if (sel && B.L[sel.i]) { t = B.L[sel.i].t; q = B.L[sel.i].q; act = '<button id="off">拆下</button>'; } else { sel = null; e.innerHTML = `<p>${has() ? '拖動身上的部位，可以整串搬走。' : '把下面的部位拖到圓點上。'}</p>`; return; }
    e.innerHTML = `<p><b>${nm(t, q)}</b> ${PARTS[t].d}${q ? `<br>怪癖：${QUIRKS[q].d}` : ''}</p>${act}`;
  }
  const push = () => { hist.push(clone(s.tree)); if (hist.length > 30) hist.shift(); };
  function full(n = 1) { if (S.count(s.tree) + n > s.slots) { SND.play('no'); cap('接不下了', '用養分多長一個接口，或先拆掉一塊', 2); return true; } return false; }
  function near(x, y) { const wx = (x - bo[0]) / bk, wy = (y - bo[1]) / bk; let b = null, bd = 34 / bk; for (const q of B.S) { const d = Math.hypot(q.x - wx, q.y - wy); if (d < bd) { bd = d; b = q; } } return b; }
  function nodeAt(x, y) { const wx = (x - bo[0]) / bk, wy = (y - bo[1]) / bk; let b = -1, bd = 24 / bk; for (const o of B.L) { const sx = o.x1 - o.x0, sy = o.y1 - o.y0, u = Math.max(0, Math.min(1, ((wx - o.x0) * sx + (wy - o.y0) * sy) / (sx * sx + sy * sy + .01))), d = Math.hypot(wx - o.x0 - sx * u, wy - o.y0 - sy * u) - o.r * .4; if (d < bd) { bd = d; b = o.i; } } return b; }
  const clean = t => { (function w(n) { delete n._i; n.c.forEach(c => c && w(c)); })(t); return t; };
  const loc = (e, el) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom]; };
  bp.addEventListener('pointerdown', e => { if (drag) return; SND.init(); const [x, y] = loc(e, bp); if (sel && sel.k) { const q = near(x, y); if (q) { if (full()) return; push(); q.p.c[q.k] = node(sel.k); SND.play('snap'); clean(s.tree); edited(); return; } } const i = nodeAt(x, y); if (i >= 0) drag = { id: e.pointerId, i, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, on: false }; else { sel = null; body(); } });
  $('#tray').addEventListener('pointerdown', e => { const b = e.target.closest('.pt'); if (!b || drag) return; SND.init(); drag = { id: e.pointerId, k: b.dataset.k, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, on: false, touch: e.pointerType === 'touch', sl: $('#tray').scrollLeft }; });
  const ghost = document.createElement('canvas'); ghost.width = 90 * DPR; ghost.height = 90 * DPR; ghost.style.cssText = 'position:fixed;width:90px;height:90px;pointer-events:none;z-index:8;display:none'; document.body.append(ghost);
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return; drag.x = e.clientX; drag.y = e.clientY;
    if (!drag.on) { if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8 && !drag.pan) return;
      if (drag.k && drag.touch) { const ax = Math.abs(e.clientX - drag.sx), up = drag.sy - e.clientY; if (drag.pan === undefined) drag.pan = ax > up * 2; if (drag.pan && up < 45) { $('#tray').scrollLeft = drag.sl - (e.clientX - drag.sx); return; } } if (drag.k) { if (S.count(s.tree) >= s.slots) { drag = null; full(); return; } drag.br = node(drag.k); } else { const P = parentOf(drag.i); if (!P) { drag = null; return; } drag.old = clone(s.tree); drag.br = P[0].c[P[1]]; P[0].c[P[1]] = null; rebuild(); } drag.on = true; sel = null; SND.play('pick'); const c = ghost.getContext('2d'); c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, 90, 90); DR.icon(c, 90, 90, drag.br.t, drag.br.q); ghost.style.display = 'block'; }
    ghost.style.left = e.clientX - 45 + 'px'; ghost.style.top = e.clientY - 58 + 'px'; const [x, y, inn] = loc(e, bp); drag.in = inn; drag.to = inn ? near(x, y) : null; drag.ins = undefined; if (inn && !drag.to && !drag.br.c[0]) { const i = nodeAt(x, y); if (i >= 0) drag.ins = i; }
  });
  function drop(e, cancel) {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; ghost.style.display = 'none';
    if (!d.on) { if (!cancel && !d.pan) { sel = d.k ? (sel && sel.k === d.k ? null : { k: d.k }) : { i: d.i }; SND.play('pick'); body(); } return; }
    const old = d.old || clone(s.tree); if (cancel) { s.tree = old; body(); return; }
    if (d.to) { d.to.p.c[d.to.k] = d.br; SND.play('snap'); } else if (d.ins !== undefined) { const P = parentOf(d.ins); d.br.c[0] = P[0].c[P[1]]; P[0].c[P[1]] = d.br; SND.play('snap'); } else if (d.k) { body(); return; } else if (d.in) { s.tree = old; body(); return; }
    clean(s.tree); if (J(s.tree) === J(old)) { body(); return; } hist.push(old); edited();
  }
  addEventListener('pointerup', e => drop(e)); addEventListener('pointercancel', e => drop(e, true));
  $('#info').addEventListener('click', e => { if (e.target.closest('#feed')) { const v = G.feed(s, sel.k); if (v) SND.play('gulp'); body(); nut(); save(); } if (e.target.closest('#off')) { const P = parentOf(sel.i); if (P) { push(); P[0].c[P[1]] = null; sel = null; clean(s.tree); SND.play('pick'); edited(); } } });
  $('#undo').onclick = () => { if (hist.length) { s.tree = hist.pop(); sel = null; edited(); } }; $('#strip').onclick = () => { push(); s.tree = { c: [null, null, null, null, null] }; sel = null; edited(); };
  $('#rnd').onclick = () => { push(); const a = Object.entries(s.parts).flatMap(([k, n]) => Array(n).fill(k)), t = { c: [null, null, null, null, null] }, N = [t]; let n = 0; while (a.length && n < s.slots) { const k = a.splice(Math.floor(Math.random() * a.length), 1)[0], fr = N.flatMap(x => x.c.map((c, i) => c ? null : [x, i]).filter(Boolean)), [p, i] = fr[Math.floor(Math.random() * fr.length)], o = node(k); p.c[i] = o; N.push(o); n++; } s.tree = t; sel = null; SND.play('snap'); edited(); };
  $('#go').onclick = () => { SND.init(); SND.play('buy'); go(); }; $('#slot').onclick = () => { if (G.buySlot(s)) { SND.play('buy'); cap('長出新接口了', '血量也多了一點', 1.8); if (mode === 'test') W = testWorld(); body(); nut(); save(); } };
  let bi = -1; $('#saves').onclick = e => { const b = e.target.closest('button'); if (!b) return; bi = +b.dataset.b; const has_ = s.builds[bi]; modal(`<h2>接法 ${bi + 1}</h2><p>${has_ ? `存著 ${S.count(has_)} 塊部位的接法。` : '這格還是空的。'}</p><br><div class="acts"><button data-a="sv">存下現在這種</button>${has_ ? '<button data-a="ld">換成這種</button>' : ''}<button data-a="x">關閉</button></div>`, a => { if (a === 'sv') { s.builds[bi] = clone(s.tree); save(); body(); } if (a === 'ld') { const t = clone(has_), u = G.used(t); if (Object.keys(u).some(k => u[k] > (s.parts[k] || 0)) || S.count(t) > s.slots) cap('缺部位', '有些已經餵掉了', 2); else { push(); s.tree = t; edited(); } } }); };
  $('#foesel').onclick = e => { const b = e.target.closest('button'); if (b) { enemy = b.dataset.e; prev = null; W = testWorld(); cam = 0; fly = []; foesel(); } };

  // ===== 肚子 =====
  const bl = $('#bl'), blx = bl.getContext('2d'); let pop = 0; const shown = () => s.lumps.slice(0, 24);
  function lp(i, n, w, h) { const col = Math.ceil(Math.sqrt(n * w / h)) || 1, row = Math.ceil(n / col), cw = (w - 60) / col, ch = (h - 60) / row, r = Math.min(cw, ch) * .42; return [30 + cw * (i % col + .5), 30 + ch * (Math.floor(i / col) + .5), Math.min(r, 52)]; }
  function drawBelly() {
    const [w, h] = fit(bl); if (!w) return; const c = blx; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.fillStyle = '#f3a78c'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffc9ae'; c.beginPath(); c.ellipse(w / 2, h / 2, w * .5, h * .5 + Math.sin(T * 1.6) * 4, 0, 0, 7); c.fill(); const L = shown();
    if (!L.length) { c.fillStyle = DR.INK; c.font = '700 16px "Microsoft JhengHei",sans-serif'; c.textAlign = 'center'; c.fillText('肚子空空的，還在找東西吃', w / 2, h / 2); return; }
    L.forEach((l, i) => { const [x, y, r] = lp(i, L.length, w, h), ph = l.id % 97; c.save(); c.translate(x + Math.sin(T * 2 + ph) * 2, y + Math.cos(T * 2.3 + ph) * 2); c.beginPath(); for (let k = 0; k <= 44; k++) { const a = k / 44 * 6.2832, q = r * (1 + Math.sin(a * 3 + ph + T * 2.4) * .06 + Math.sin(a * 2 - T * 1.7) * .05); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fillStyle = DR.FC[l.src]; c.fill(); c.strokeStyle = DR.INK; c.lineWidth = 3; c.stroke(); c.clip(); c.globalAlpha = .3; c.filter = 'none'; c.save(); c.rotate(Math.sin(T * 1.3 + ph) * .4 + ph); c.scale(1.25, 1.25); DR.icon((c.translate(-r, -r), c), r * 2, r * 2, l.t, null, T); c.restore(); c.globalAlpha = .62; c.fillStyle = DR.FC[l.src]; c.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4); c.globalAlpha = .6; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-r * .35, -r * .5, r * .25, r * .12, -.5, 0, 7); c.fill(); c.globalAlpha = 1; c.restore(); if (l.boss) { c.lineWidth = 2.5; DR.crown(c, x, y - r * .85, r * .35); } });
    if (s.lumps.length > 24) { c.fillStyle = DR.INK; c.font = '700 13px sans-serif'; c.textAlign = 'center'; c.fillText(`後面還有 ${s.lumps.length - 24} 顆`, w / 2, h - 10); }
  }
  bl.addEventListener('pointerdown', e => { SND.init(); const [x, y] = loc(e, bl), L = shown(), [w, h] = [bl.clientWidth, bl.clientHeight]; for (let i = 0; i < L.length; i++) { const [a, b, r] = lp(i, L.length, w, h); if (Math.hypot(a - x, b - y) < r + 6) { const o = G.open(s, i); show([o]); return; } } $('#got').hidden = true; });
  function show(L) {
    SND.play('open'); if (L.some(l => l.isNew)) SND.play('new'); const g = $('#got'); const one = L.length === 1; g.innerHTML = one ? `<canvas width="${120 * DPR}" height="${90 * DPR}" style="width:120px;height:90px"></canvas><h3>${L[0].isNew ? '<span class="new">新部位 </span>' : ''}${nm(L[0].t, L[0].q)}</h3><p>${PARTS[L[0].t].d}</p>${L[0].q ? `<p>怪癖：${QUIRKS[L[0].q].d}</p>` : ''}<div class="acts"><button id="try">接上去試試</button><button id="okk">先留著</button></div>` : `<h3>剖出 ${L.length} 個</h3><div class="many">${L.map((l, i) => `<div class="pt ${l.q ? 'q' : ''}" style="cursor:default"><canvas data-n="${i}" width="${58 * DPR}" height="${46 * DPR}"></canvas><span class="${l.isNew ? 'new' : ''}">${PARTS[l.t].n}</span></div>`).join('')}</div><p>有黃點的帶著怪癖。</p><div class="acts"><button id="try">去接接看</button><button id="okk">好</button></div>`;
    g.hidden = false; if (one) { const c = g.querySelector('canvas').getContext('2d'); c.scale(DPR, DPR); DR.icon(c, 120, 90, L[0].t, L[0].q); } else g.querySelectorAll('canvas').forEach(v => { const l = L[v.dataset.n], c = v.getContext('2d'); c.scale(DPR, DPR); DR.icon(c, 58, 46, l.t, l.q); });
    g.querySelector('#try').onclick = () => { g.hidden = true; if (one) sel = { k: G.key(L[0].t, L[0].q) }; open('body'); }; g.querySelector('#okk').onclick = () => { g.hidden = true; }; badge(); s.tut = Math.max(s.tut, 4); tut(); save();
  }
  $('#all').onclick = () => { SND.init(); if (!s.lumps.length) return; const L = []; while (s.lumps.length) L.push(G.open(s, 0)); show(L); };
  function badge() { const n = s.lumps.length, e = $('#lnum'); e.hidden = !n; e.textContent = n; }
  function dig() { const n = G.lumpNeed(s); $('#dig').innerHTML = `下一顆 ${Math.floor(Math.min(1, s.belly / n) * 100)}%${s.lumps.length > 5 ? '（肚子越滿，結得越慢）' : ''}<u><i style="width:${Math.min(100, s.belly / n * 100)}%"></i></u>`; $('#all').disabled = !s.lumps.length; }
  function nut() { $('#nut').textContent = `養分 ${Math.floor(s.nut).toLocaleString()}`; }

  // ===== 路 =====
  function road() {
    $('#auto').checked = s.auto; const b = s.best; $('#bestc').innerHTML = b ? `<div><b>走最遠：${zn(b.far - (b.cleared ? .01 : 0))}</b><small>${b.cleared ? '全打通了' : `死在${FOES[b.killer] ? FOES[b.killer].n : '？'}手上`}，總共出發 ${s.runs.toLocaleString()} 趟</small></div><button id="rep">看重播</button>` : '<div>還沒出發過。</div>'; const r = $('#rep'); if (r) r.onclick = () => replay(s.best);
    const Z = $('#zones'); Z.innerHTML = ''; for (let z = s.top + 1; z >= 0; z--) { const q = D.zone(z), lock = z > s.top, e = document.createElement('button'); e.className = 'zn' + (z === s.zone ? ' on' : ''); e.disabled = lock; e.innerHTML = `<canvas width="${64 * DPR}" height="${40 * DPR}"></canvas><div>${q.n}<small>${lock ? '打通前一區才能去' : (s.clears[z] ? `走完 ${s.clears[z]} 次。` : s.stuck && s.stuck.z === z ? '推不動，先退回來吃。換個接法會再去挑戰。' : '還沒打通。') + '會掉：' + [...new Set(q.f.flatMap(k => FOES[k].drop))].map(k => s.seen[k] ? PARTS[k].n : '？？').join('、')}</small></div>`; e.onclick = () => { s.zone = z; s.stuck = null; s.fails = 0; SND.play('pick'); if (has()) { bgW = null; W = null; mode = 'test'; bgW = roadWorld(); setMode('road'); } road(); save(); }; Z.append(e); const c = e.querySelector('canvas').getContext('2d'); c.scale(DPR, DPR); q.f.forEach((k, i) => { c.save(); const r = FOES[k].r, m = (q.f.length > 1 ? 11 : 15) / r; c.translate(q.f.length > 1 ? 17 + i * 30 : 32, 23); c.scale(m, m); DR.foe(c, { k, r, x: 0, y: 0, dir: 1, ph: 1, hp: 1, max: 1, flash: 0, wind: 0, po: 0, slow: 0, hitT: 0 }, 0); c.restore(); }); }
  }
  $('#auto').onchange = e => { s.auto = e.target.checked; save(); }; $('#wipe').onclick = () => modal('<h2>真的要刪掉嗎？</h2><p>怪物、部位、進度都會消失，救不回來。</p><br><div class="acts"><button data-a="x">不要</button><button data-a="y">刪掉重來</button></div>', a => { if (a === 'y') { wiped = true; localStorage.removeItem(KEY); location.reload(); } });
  function open(t) { tab = t; document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); for (const k of ['body', 'belly', 'road']) $('#t-' + k).hidden = k !== t; $('#got').hidden = true; if (t === 'body') body(); else sel = null; if (t === 'road') road(); if (t !== 'body' && mode === 'test' && has()) setMode('road'); dig(); }
  $('nav').onclick = e => { const b = e.target.closest('button'); if (b) { SND.init(); SND.play('pick'); open(b.dataset.t); } }; $('#snd').onclick = e => { SND.init(); e.target.textContent = SND.toggle() ? '聲音開' : '聲音關'; }; $('#snd').textContent = SND.on ? '聲音開' : '聲音關';
  function modal(h, f) { const m = $('#modal'); m.innerHTML = `<div>${h}</div>`; m.hidden = false; m.onclick = e => { const b = e.target.closest('[data-a]'); if (b) { m.hidden = true; f && f(b.dataset.a); } }; }
  function tut() { const e = $('#tip'); let t = ''; const k = S.count(s.tree); if (s.tut < 3) t = k === 0 ? '把「尾巴」拖到身體的圓點上' : k === 1 ? '再把「嘴」接到剛才那個部位的末端，看看有什麼不同' : '繼續接、隨便換位置，滿意就按「出發」'; else if (s.tut < 4 && s.lumps.length) t = '肚子裡結了一顆東西，去「肚子」剖開看看'; e.hidden = !t; e.textContent = t; }

  // ===== 離線 =====
  function away(sec) {
    if (!has() || sec < 5) return; sec = Math.min(sec, 86400 * 3); busy = true; if (mode !== 'road') setMode('road'); W = null; const quiet = sec < 90; if (!quiet) { const m = $('#modal'); m.innerHTML = '<div><h2>你不在的時候…</h2><p>正在回想牠去了哪裡</p></div>'; m.hidden = false; m.onclick = null; }
    const it = G.offline(s, sec); let r; (function run() { const t0 = performance.now(); try { while (performance.now() - t0 < 24) { const n = it.next(); if (n.done) { r = n.value; break; } } } catch (err) { busy = false; W = roadWorld(); modal(`<h2>離線結算出錯</h2><p>這段時間的收穫沒算完。錯誤：${err.message}</p><br><div class="acts"><button data-a="x">知道了</button></div>`); return; } if (!r) return setTimeout(run, 0); busy = false; W = roadWorld(); s.last = Date.now(); save(); badge(); nut(); body(); tut(); if (tab === 'road') road(); if (!quiet) report(r); })();
  }
  const dur = x => x >= 3600 ? `${Math.floor(x / 3600)} 小時 ${Math.floor(x % 3600 / 60)} 分` : `${Math.max(1, Math.round(x / 60))} 分鐘`;
  function report(r) {
    const k = Object.entries(r.killers).sort((a, b) => b[1] - a[1])[0], kt = sum(r.killers), h = sum(r.hurt), ht = Object.entries(r.hurt).sort((a, b) => b[1] - a[1])[0];
    modal(`<h2>你不在的 ${dur(r.secs)}</h2><ul>${s.top > r.top0 ? `<li>打通新的區<b>${s.top - r.top0} 區</b></li>` : ''}<li>出發<b>${r.runs.toLocaleString()} 趟</b></li>${r.best ? `<li>走最遠<b>${zn(r.best.far - (r.best.cleared ? .01 : 0))}</b></li>` : ''}${k ? `<li>最常死在<b>${FOES[k[0]].n}（${Math.round(k[1] / kt * 100)}%）</b></li>` : ''}${h ? `<li>最多的傷來自<b>${FOES[ht[0]].n}（${Math.round(ht[1] / h * 100)}%）</b></li>` : ''}<li>吃到的養分<b>${Math.round(sum(r.food)).toLocaleString()}</b></li><li>肚子裡多了<b>${r.lumps} 顆</b></li></ul><div class="acts">${r.best ? '<button data-a="rep">看最遠那次</button>' : ''}<button data-a="belly">剖肚子</button></div>`, a => { if (a === 'rep') replay(r.best); if (a === 'belly') open('belly'); });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { s.last = Date.now(); save(); } else { const d = (Date.now() - s.last) / 1000; lt = performance.now(); if (d > 5 && !busy) away(d); } }); addEventListener('pagehide', () => { if (!busy) { s.last = Date.now(); } save(); });

  // ===== 迴圈 =====
  let lt = performance.now(), sv = 0, sl = 0; const FT = [];
  let errN = 0; function frame(n) { requestAnimationFrame(frame); try { tick(n); } catch (e) { if (!errN++) { console.error(e); cap('程式出錯了', String(e.message), 8); window.LZERR = e.stack; } } }
  function tick(n) {
    const raw = (n - lt) / 1000; lt = n; if (raw > 5 && !busy && !document.hidden) { away(raw); } const dt = Math.min(.05, Math.max(0, raw)), t0 = performance.now(); step(dt); draw(dt); hud(); meter(); if (tab === 'body') { pct(); drawBP(dt); } else if (tab === 'belly') drawBelly();
    if ((sl += dt) > .4) { sl = 0; nut(); if (tab === 'body') slotb(); if (tab === 'belly') dig(); } if ((sv += dt) > 5 && !busy) { sv = 0; s.last = Date.now(); save(); } FT.push([performance.now() - t0, raw * 1000]); if (FT.length > 900) FT.shift();
  }
  window.LZ = { get s() { return s; }, get W() { return W; }, get mode() { return mode; }, get B() { return B; }, bpos: (x, y) => { const r = bp.getBoundingClientRect(); return [r.left + bo[0] + x * bk, r.top + bo[1] + y * bk]; }, FT, away, edited, go, open, replay, save };
  badge(); nut(); open('body'); tut(); if (has()) { setMode('road'); const d = (Date.now() - s.last) / 1000; if (d > 5) away(d); } else setMode('test'); requestAnimationFrame(frame);
})();
