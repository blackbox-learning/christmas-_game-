// Shared map definition (served to clients at /api/map)
const W = 2400, H = 1600;
const R = (x, y, w, h, extra = {}) => ({ x, y, w, h, ...extra });
const bridges = [R(1000, 1100, 80, 400), R(1320, 1100, 80, 400)];
const water = [R(900, 1100, 100, 400, { water: true }), R(1080, 1100, 240, 400, { water: true }), R(1400, 1100, 100, 400, { water: true })];
const houses = [
  R(560, 120, 220, 150, { kind: 'house', roof: '#b5543a' }), R(1620, 120, 220, 150, { kind: 'house', roof: '#3d7a4a' }),
  R(520, 1330, 220, 150, { kind: 'house', roof: '#3d7a4a' }), R(1660, 1330, 220, 150, { kind: 'house', roof: '#b5543a' }),
  R(1020, 40, 360, 120, { kind: 'shop', roof: '#d63c3c' }),               // gift storage shop
  R(30, 560, 90, 480, { kind: 'wall' }), R(2280, 560, 90, 480, { kind: 'wall' }), // base back walls
  R(700, 600, 110, 110, { kind: 'house', roof: '#3d7a4a' }), R(1590, 890, 110, 110, { kind: 'house', roof: '#b5543a' }),
];
const trunks = [];
[[220,220],[400,360],[760,420],[880,260],[1500,260],[1640,420],[2000,360],[2180,220],[300,1250],[420,1100],[780,1180],[860,950],
 [1540,640],[1620,1180],[2000,1100],[2120,1280],[1200,560],[1000,640],[1400,980],[1150,1020],[640,860],[1760,720]]
 .forEach(([x, y]) => trunks.push(R(x - 18, y - 14, 36, 28, { kind: 'tree', cx: x, cy: y })));
trunks.push(R(1160, 760, 80, 60, { kind: 'xmastree', cx: 1200, cy: 800 })); // central tree
const crates = [R(1320, 700, 70, 60, { kind: 'crate' }), R(1010, 880, 70, 60, { kind: 'crate' }), R(300, 300, 70, 60, { kind: 'crate' }), R(2030, 1240, 70, 60, { kind: 'crate' }),
  R(1600, 400, 70, 60, { kind: 'crate' }), R(760, 1010, 70, 60, { kind: 'crate' })];
const snowmen = [[1130, 320], [1270, 320], [1200, 260]].map(([x, y]) => R(x - 20, y - 12, 40, 24, { kind: 'snowman', cx: x, cy: y }));
const fences = [R(450, 520, 14, 160, { low: true, kind: 'fence' }), R(1936, 920, 14, 160, { low: true, kind: 'fence' }),
  R(450, 920, 14, 160, { low: true, kind: 'fence' }), R(1936, 520, 14, 160, { low: true, kind: 'fence' }),
  R(900, 440, 180, 14, { low: true, kind: 'fence' }), R(1320, 1040, 180, 14, { low: true, kind: 'fence' }),
  R(1050, 1040, 180, 14, { low: true, kind: 'fence' }), R(1320, 440, 180, 14, { low: true, kind: 'fence' })];
const solids = [...houses, ...trunks, ...crates, ...snowmen, ...fences, ...water];
const bushes = [R(640, 640, 90, 60), R(1670, 900, 90, 60), R(980, 740, 80, 60), R(1340, 800, 80, 60), R(300, 700, 70, 60),
  R(2030, 840, 70, 60), R(1200, 1000, 90, 50), R(1200, 520, 90, 50)];
const tunnels = [
  { id: 0, a: { x: 260, y: 250 }, b: { x: 2140, y: 1350 } },
  { id: 1, a: { x: 260, y: 1350 }, b: { x: 2140, y: 250 } },
];
const bases = {
  red: { x: 130, y: 800, r: 150, color: '#e03a3a', spawn: { x: 230, y: 800 } },
  green: { x: 2270, y: 800, r: 150, color: '#2fb84f', spawn: { x: 2170, y: 800 } },
};
const presentSpawns = [
  [1200, 205, 'n'], [1100, 220, 'n'], [1300, 220, 'n'], [1200, 650, 'g'], [1200, 960, 'n'], [800, 800, 'n'], [1600, 800, 'n'],
  [700, 300, 'n'], [1700, 300, 'n'], [700, 1250, 'n'], [1700, 1250, 'n'], [1040, 1060, 'n'], [1360, 1060, 'n'],
  [300, 330, 'r'], [2100, 1270, 'r'], [300, 1270, 'r'], [2100, 330, 'r'], [900, 560, 'n'], [1500, 1040, 'n'], [1200, 1550, 'g'],
];
const powerSpawns = [[1200, 540], [1200, 1060], [900, 800], [1500, 800], [560, 450], [1840, 1150], [560, 1150], [1840, 450],
  [1050, 200], [1350, 200]];
const santaPatrol = [[1200, 400], [1700, 600], [2000, 800], [1760, 1040], [1200, 960], [700, 1000], [400, 800], [650, 560]];
// Nudge any spawn/waypoint that landed inside a solid to the nearest free spot (spiral search)
const _cl = (v, a, b) => Math.max(a, Math.min(b, v));
const _blocked = (x, y, rad) => solids.some(r => Math.hypot(x - _cl(x, r.x, r.x + r.w), y - _cl(y, r.y, r.y + r.h)) < rad);
function nudge(x, y, rad) { if (!_blocked(x, y, rad)) return [x, y];
  for (let d = 10; d < 260; d += 10) for (let a = 0; a < 6.283; a += .5236) { const nx = Math.round(x + Math.cos(a) * d), ny = Math.round(y + Math.sin(a) * d); if (nx > 30 && ny > 30 && nx < W - 30 && ny < H - 30 && !_blocked(nx, ny, rad)) return [nx, ny]; }
  return [x, y]; }
presentSpawns.forEach(p => { [p[0], p[1]] = nudge(p[0], p[1], 24); });
powerSpawns.forEach(p => { [p[0], p[1]] = nudge(p[0], p[1], 24); });
tunnels.forEach(t => { for (const k of ['a', 'b']) { const [x, y] = nudge(t[k].x, t[k].y, 40); t[k].x = x; t[k].y = y; } });
santaPatrol.forEach(p => { [p[0], p[1]] = nudge(p[0], p[1], 30); });
module.exports = { W, H, solids, bridges, bushes, tunnels, bases, presentSpawns, powerSpawns, santaPatrol };
