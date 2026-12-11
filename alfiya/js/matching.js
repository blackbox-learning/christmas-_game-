/* Pure Match-3 rules. A board is a flat array of 50 object keys (10 columns x 5 rows). */
window.FS = window.FS || {};
FS.COLS = 10; FS.ROWS = 5;

FS.findRuns = g => {
  const runs = [], C = FS.COLS, R = FS.ROWS;
  const scan = (len, lines, at) => {
    for (let l = 0; l < lines; l++) for (let i = 0; i < len;) {
      const t = g[at(l, i)]; let j = i + 1;
      while (j < len && g[at(l, j)] === t) j++;
      if (t && j - i >= 3) runs.push({ type: t, cells: Array.from({ length: j - i }, (_, n) => at(l, i + n)) });
      i = j;
    }
  };
  scan(C, R, (r, c) => r * C + c);
  scan(R, C, (c, r) => r * C + c);
  return runs;
};

FS.adjacent = (a, b) => {
  const C = FS.COLS;
  return Math.abs(Math.floor(a / C) - Math.floor(b / C)) + Math.abs(a % C - b % C) === 1;
};

FS.swapped = (g, a, b) => { const n = g.slice(); [n[a], n[b]] = [n[b], n[a]]; return n; };

FS.allMoves = g => {
  const out = [], C = FS.COLS;
  for (let i = 0; i < g.length; i++) for (const j of [i + 1, i + C]) {
    if (j >= g.length || !FS.adjacent(i, j) || g[i] === g[j]) continue;
    if (FS.findRuns(FS.swapped(g, i, j)).length) out.push([i, j]);
  }
  return out;
};

FS.newBoard = types => {
  for (;;) {
    const g = [];
    for (let i = 0; i < FS.COLS * FS.ROWS; i++) {
      let t;
      do t = types[Math.floor(Math.random() * types.length)];
      while ((i % FS.COLS > 1 && g[i - 1] === t && g[i - 2] === t) ||
             (i >= 2 * FS.COLS && g[i - FS.COLS] === t && g[i - 2 * FS.COLS] === t));
      g.push(t);
    }
    if (FS.allMoves(g).length > 2) return g;
  }
};
