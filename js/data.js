// 亂長：部位、怪癖、敵人、路段資料
(function (g) {
  const PARTS = {
    // 會動的
    tail:  { n: '尾巴', len: 62, m: 1.0, r: 11, mv: 1, sock: 2, d: '左右大掃。接在末端的東西會跟著一路掃過去。中段還能再接一支。' },
    leg:   { n: '彈腿', len: 32, m: 0.8, r: 11, mv: 1, sock: 1, d: '朝固定方向猛踢，又短又快，會把敵人踢開。' },
    neck:  { n: '長頸', len: 46, m: 0.9, r: 9,  mv: 1, sock: 1, d: '自己瞄準最近的敵人伸出去，天上的也搆得到。' },
    wing:  { n: '翅膀', len: 46, m: 0.4, r: 11, mv: 1, sock: 1, d: '一直拍。全身變輕，其他部位都動得快一點。' },
    tent:  { n: '觸手', len: 58, m: 0.8, r: 9,  mv: 1, sock: 1, d: '抓住敵人拖過來，抓著的時候末端會一直碰到牠。巨獸拖不動。' },
    spin:  { n: '轉軸', len: 18, m: 0.6, r: 10, mv: 1, sock: 1, d: '不停打轉。接在上面的整串都跟著繞圈。' },
    // 有作用的
    mouth: { n: '嘴',   len: 24, m: 0.9, r: 16, sock: 1, d: '碰到就咬，咬到會回血。快慢都一樣痛。' },
    spike: { n: '骨刺', len: 40, m: 0.8, r: 9,  sock: 1, d: '撞得越快越痛，能打穿硬殼。動得慢就幾乎沒用。' },
    sac:   { n: '毒囊', len: 22, m: 0.7, r: 15, sock: 1, d: '碰到就中毒，毒不怕硬殼。甩得夠快會把毒液甩出去。' },
    shell: { n: '硬殼', len: 26, m: 1.1, r: 25, sock: 1, d: '擋下從它那邊過來的攻擊，口水也擋得住。' },
    egg:   { n: '卵囊', len: 24, m: 0.8, r: 15, sock: 1, d: '晃得夠兇就掉出小怪物。接在卵囊上的東西，小怪物也會有。' },
    eel:   { n: '電鰻皮', len: 34, m: 0.7, r: 11, sock: 1, d: '讓緊鄰的部位帶電，打中時電會跳到旁邊的敵人。' },
  };
  const QUIRKS = {
    rev:  { n: '反手', d: '動的方向相反。', on: ['tail', 'spin', 'wing', 'leg'] },
    fast: { n: '急性子', d: '動得快，但幅度小。', on: ['tail', 'neck', 'leg', 'wing', 'tent'] },
    slow: { n: '慢郎中', d: '動得慢，但幅度很大。', on: ['tail', 'neck', 'leg', 'wing', 'tent'] },
    mad:  { n: '受傷發瘋', d: '身體剛受傷時，動作快一倍。', on: ['tail', 'neck', 'leg', 'spin', 'wing', 'tent'] },
    glue: { n: '黏答答', d: '碰到的敵人會變得很慢。', on: ['mouth', 'spike', 'sac', 'shell', 'eel'] },
    boom: { n: '爆漿', d: '用它打倒的敵人會炸開，波及旁邊。', on: ['mouth', 'spike', 'sac', 'shell', 'eel'] },
    big:  { n: '肥大', d: '大一圈，碰得到更多，但重兩倍。', on: ['mouth', 'spike', 'sac', 'shell', 'egg', 'eel'] },
  };
  const FOES = {
    swarm: { n: '啾啾群', one: '啾啾', hp: 11, r: 13, arm: 3, dmg: 3, cd: 0.9, sp: 125, food: 1, mass: 0.6, cnt: 11, half: 1, drop: ['leg', 'mouth', 'egg'], tip: '數量多，前後都會來。羽毛有點厚，碰太輕沒感覺。' },
    flyer: { n: '吐吐蟲', one: '吐吐蟲', hp: 18, r: 15, arm: 0, dmg: 4.5, cd: 1.9, sp: 120, food: 2, mass: 0.8, cnt: 4, drop: ['wing', 'neck', 'eel'], tip: '飛在頭頂上吐口水，搆不到就只能挨打。' },
    crab:  { n: '鐵殼蟹', one: '鐵殼蟹', hp: 42, r: 22, arm: 9, dmg: 7, cd: 1.3, sp: 55, food: 4, mass: 2.4, cnt: 3, drop: ['shell', 'spike', 'spin'], tip: '殼很硬，輕輕碰幾乎沒用。要夠重的一擊，或是毒。' },
    giant: { n: '大個子', one: '大個子', hp: 300, r: 60, arm: 2, dmg: 17, cd: 2.4, sp: 42, food: 14, mass: 60, cnt: 1, drop: ['tail', 'tent', 'sac'], tip: '手很長，站在遠處捶你。太短的部位碰不到牠。' },
  };
  const ZONES = [
    { n: '啾啾草坡', f: ['swarm'] }, { n: '吐吐樹蔭', f: ['flyer'] },
    { n: '鐵殼淺灘', f: ['crab'] }, { n: '大個子荒原', f: ['giant'] },
    { n: '吵鬧樹海', f: ['swarm', 'flyer'] }, { n: '泥殼谷', f: ['crab', 'swarm'] },
    { n: '暴風坡', f: ['giant', 'flyer'] }, { n: '亂石灘', f: ['crab', 'giant'] },
  ];
  // 每一區的強度。hp/dmg 每區成長
  const F = { SECT: 5, HG: 1.24, DG: 1.13, HP0: 70, HPS: 14, SLOT0: 4, SLOTMAX: 16, LUMP: 26, LUMPG: 1.12, SLOTC: 70, SLOTG: 1.75, QUIRK: 0.35 };
  const zone = z => { const b = ZONES[z % ZONES.length], lap = Math.floor(z / ZONES.length); return { n: b.n + (lap ? ' ' + '二三四五六七八九'.charAt(Math.min(lap - 1, 7)) : ''), f: b.f, i: z % ZONES.length }; };
  const slotCost = s => Math.round(F.SLOTC * Math.pow(F.SLOTG, s - F.SLOT0));
  const D = { PARTS, QUIRKS, FOES, ZONES, F, zone, slotCost };
  if (typeof module !== 'undefined') module.exports = D; else g.D = D;
})(this);
