/* Catalogue of every puzzle object: where it goes and where it appears in the village.
   Positions are [cluster, x, y, width, rotation] on a 700 x 1000 drawing area.
   Cluster "L" = tree and sleigh side, "R" = house and dining table side. */
window.FS = window.FS || {};

FS.AREAS = {
  tree:    { name: 'Tree',    max: 40 },
  sleigh:  { name: 'Sleigh',  max: 25 },
  house:   { name: 'House',   max: 20 },
  village: { name: 'Village', max: 15 }
};

FS.NEED = 9;          // objects needed to complete one decoration type
FS.ROUNDS = 12;       // puzzle rounds (the door opens after the last one)
FS.SWAPS = 6;         // valid swaps in each round
FS.CELLS = 50;
FS.CLEAR = 4;         // door cells cleared at the start and after each round

FS.ITEMS = {
  // --- Christmas tree (positions are generated below)
  ball_red:    { name: 'Red bauble',     area: 'tree', tone: 'red', hang: 6, w: 34 },
  ball_gold:   { name: 'Gold bauble',    area: 'tree', hang: 6, w: 34 },
  ball_blue:   { name: 'Blue bauble',    area: 'tree', hang: 6, w: 34 },
  bow:         { name: 'Red ribbon',     area: 'tree', tone: 'red', hang: 5, w: 46 },
  star_gold:   { name: 'Gold star',      area: 'tree', hang: 4, w: 38 },
  star_silver: { name: 'Silver star',    area: 'tree', hang: 4, w: 38 },
  cane:        { name: 'Candy cane',     area: 'tree', hang: 5, w: 28 },
  snowflake:   { name: 'Snowflake',      area: 'tree', hang: 5, w: 38 },
  balloons:    { name: 'Balloons',       area: 'tree', hang: 3, w: 46 },
  garland:     { name: 'Garland',        area: 'tree', slots: [['L',215,315,160],['L',215,440,250],['L',215,565,335]] },

  // --- Santa's sleigh
  reindeer:    { name: 'Reindeer',       area: 'sleigh', img: 'scene/deer', slots: [['L',205,862,135],['L',118,876,135],['L',36,890,135]] },
  bell:        { name: 'Jingle bell',    area: 'sleigh', slots: [['L',405,905,44],['L',490,908,44],['L',575,905,44]] },
  sack:        { name: "Santa's sack",   area: 'sleigh', tone: 'red', under: 1, slots: [['L',530,790,120],['L',455,800,100],['L',590,775,100]] },
  hat:         { name: 'Santa hat',      area: 'sleigh', tone: 'red', slots: [['L',318,768,66,-12],['L',652,748,66,10],['L',425,822,54]] },
  parcels:     { name: 'Parcels',        area: 'sleigh', under: 1, slots: [['L',420,800,86],['L',560,770,96],['L',485,760,86]] },
  reins:       { name: 'Harness',        area: 'sleigh', slots: [['L',285,845,110],['L',190,858,110],['L',105,870,110]] },
  holly:       { name: 'Holly',          area: 'sleigh', slots: [['L',400,850,50],['L',560,862,54],['L',635,832,48]] },

  // --- Santa's house
  wreath:      { name: 'Wreath',         area: 'house', slots: [['R',457,465,88],['R',308,432,54],['R',585,434,50]] },
  stocking:    { name: 'Stocking',       area: 'house', tone: 'red', slots: [['R',355,398,42],['R',565,398,42],['R',235,405,42]] },
  candle:      { name: 'Candle',         area: 'house', slots: [['R',308,486,26],['R',585,486,24],['R',179,490,24]] },
  lantern:     { name: 'Lantern',        area: 'house', tone: 'lamp', slots: [['R',378,585,50],['R',540,585,50],['R',262,612,46]] },
  firewood:    { name: 'Firewood',       area: 'house', slots: [['R',62,850,92],['R',150,858,92],['R',104,822,84]] },
  lights:      { name: 'Fairy lights',   area: 'house', slots: [['R',350,290,130,-40],['R',588,288,130,40],['R',460,365,150,0]] },
  doorbells:   { name: 'Door bells',     area: 'house', slots: [['R',457,378,60],['R',250,350,46],['R',655,372,46]] },
  poinsettia:  { name: 'Poinsettia',     area: 'house', tone: 'red', slots: [['R',330,628,48],['R',600,620,50],['R',190,622,46]] },

  // --- Village and Christmas table
  snowman:     { name: 'Snowman',        area: 'village', slots: [['L',555,668,118],['L',462,690,84],['L',645,690,84]] },
  lamp:        { name: 'Street lamp',    area: 'village', tone: 'lamp', under: 2, slots: [['L',500,570,66],['L',606,560,66],['L',680,580,60]] },
  gift:        { name: 'Gift box',       area: 'village', slots: [['L',215,700,76],['L',120,692,64],['L',310,692,64]] },
  pine:        { name: 'Snowy pines',    area: 'village', under: 1, slots: [['L',560,460,150],['L',650,490,130],['L',470,480,120]] },
  train:       { name: 'Toy train',      area: 'village', slots: [['R',66,935,112],['R',162,945,108],['R',252,955,104]] },
  sign:        { name: 'Signboard',      area: 'village', slots: [['R',255,705,96],['R',38,610,70],['L',40,680,72]] },
  cake:        { name: 'Christmas cake', area: 'village', tone: 'cake', slots: [['R',490,736,82],['R',400,744,66],['R',582,744,66]] },
  cupcake:     { name: 'Cupcake',        area: 'village', tone: 'cake', slots: [['R',345,758,44],['R',640,758,44],['R',445,784,44]] },
  ginger:      { name: 'Gingerbread man',area: 'village', slots: [['R',540,784,48],['R',372,794,46],['R',614,794,46]] },
  pudding:     { name: 'Pudding',        area: 'village', tone: 'cake', slots: [['R',493,792,54],['R',410,798,50],['R',576,798,50]] },
  cocoa:       { name: 'Hot chocolate',  area: 'village', slots: [['R',330,800,42],['R',655,800,42],['R',455,814,42]] },

  // --- Fillers: pretty, but they decorate nothing
  pinecone:    { name: 'Pine cone', area: null },
  chocolate:   { name: 'Chocolate', area: null },
  donut:       { name: 'Donut',     area: null },
  cookie:      { name: 'Cookie',    area: null }
};

/* Spread the hanging ornaments evenly over the tree. */
(function hangOnTree() {
  const pts = [], rows = [2, 2, 3, 4, 5, 5, 6, 7, 8];
  rows.forEach((n, k) => {
    const y = 178 + k * 51, half = 178 * (y - 70) / 520;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n * 2 - 1, j = ((k * 7 + i * 13) % 10 - 5);
      pts.push([215 + t * half + j, y + ((k * 3 + i * 5) % 9 - 4) * 2.2]);
    }
  });
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
  for (const it of Object.values(FS.ITEMS)) {
    if (!it.hang) continue;
    it.slots = pts.splice(0, it.hang).map(([x, y]) => ['L', x, y, it.w]);
  }
  FS.ITEMS.star_gold.slots[3] = ['L', 215, 82, 78];   // the tree topper goes on last
})();

FS.USEFUL = Object.keys(FS.ITEMS).filter(k => FS.ITEMS[k].area);
FS.FILLERS = Object.keys(FS.ITEMS).filter(k => !FS.ITEMS[k].area);
FS.icon = k => `assets/items/${k}.webp`;

FS.shuffle = a => {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

/* Every useful object appears in exactly two rounds. Look-alikes are kept apart. */
FS.makePlan = () => {
  const half = () => {
    for (;;) {
      const a = FS.shuffle(FS.USEFUL.slice()), rounds = [];
      for (let i = 0; i < 6; i++) rounds.push(a.slice(i * 6, i * 6 + 6));
      const ok = rounds.every(r => {
        const n = {};
        r.forEach(k => { const t = FS.ITEMS[k].tone; if (t) n[t] = (n[t] || 0) + 1; });
        return Object.values(n).every(v => v <= 2);
      });
      if (ok) return rounds;
    }
  };
  return [...half(), ...half()].map((r, i) => [...r, FS.FILLERS[i % FS.FILLERS.length]]);
};
