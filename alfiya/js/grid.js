/* The puzzle board: drawing, dragging, matching, falling and refilling. */
window.FS = window.FS || {};
FS.grid = (() => {
  const C = 10;
  let el, g, pieces, types, busy = true, sel = null, finish = null, hintTimer;
  const cell = () => el.clientWidth / C;
  const tween = (els, v) => new Promise(r => els.length ? gsap.to(els, { ...v, onComplete: r }) : r());
  const at = (b, i) => { b.style.left = i % C * 10 + '%'; b.style.top = Math.floor(i / C) * 20 + '%'; };

  function init() {
    el = document.getElementById('board');
    let start = null;
    el.addEventListener('pointerdown', e => {
      const p = e.target.closest('.piece');
      if (!p || busy) return;
      start = { i: pieces.indexOf(p), x: e.clientX, y: e.clientY };
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', e => {
      if (!start || busy) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < cell() * .38) return;
      const i = start.i, j = i + (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * C);
      start = null;
      if (j >= 0 && j < FS.CELLS && FS.adjacent(i, j)) { select(null); swap(i, j); }
    });
    el.addEventListener('pointerup', () => { if (start) { tap(start.i); start = null; } });
    el.addEventListener('pointercancel', () => { start = null; });
    // Keyboard: arrows move between objects, Enter or Space selects.
    el.addEventListener('click', e => {
      const p = e.detail === 0 && e.target.closest('.piece');
      if (p) tap(pieces.indexOf(p));
    });
    el.addEventListener('keydown', e => {
      const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -C, ArrowDown: C }[e.key], i = pieces ? pieces.indexOf(document.activeElement) : -1;
      if (!d || i < 0) return;
      e.preventDefault();
      if (i + d >= 0 && i + d < FS.CELLS && FS.adjacent(i, i + d)) pieces[i + d].focus();
    });
  }
  function select(i) {
    if (sel !== null && pieces[sel]) pieces[sel].classList.remove('sel');
    sel = i;
    if (i !== null) { pieces[i].classList.add('sel'); FS.audio.play('pick'); }
  }
  function tap(i) {
    if (busy) return;
    if (sel === null) select(i);
    else if (sel === i) select(null);
    else if (FS.adjacent(sel, i)) { const a = sel; select(null); swap(a, i); }
    else select(i);
  }
  function make(k, i) {
    const b = document.createElement('button');
    b.className = 'piece';
    b.type = 'button';
    b.setAttribute('aria-label', FS.ITEMS[k].name);
    b.innerHTML = `<img src="${FS.icon(k)}" alt="" draggable="false">`;
    at(b, i);
    el.append(b);
    return b;
  }
  async function deal() {
    el.querySelectorAll('.piece').forEach(p => p.remove());
    g = FS.newBoard(types);
    pieces = g.map(make);
    await new Promise(r => gsap.from(pieces, { y: -cell() * 5.5, opacity: 0, duration: .5, ease: 'bounce.out', stagger: { each: .012, from: 'end' }, onComplete: r }));
  }
  function arm() {
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => {
      if (busy) return;
      const m = FS.allMoves(g)[0];
      if (m) gsap.fromTo(m.map(i => pieces[i]), { scale: 1 }, { scale: 1.16, duration: .3, yoyo: true, repeat: 3 });
      arm();
    }, 9000);
  }
  async function moveTo(list, dur, ease) {          // list of [piece, newIndex]
    const from = list.map(([p]) => [p.offsetLeft, p.offsetTop]);
    list.forEach(([p, i]) => at(p, i));
    await Promise.all(list.map(([p], n) => new Promise(r =>
      gsap.fromTo(p, { x: from[n][0] - p.offsetLeft, y: from[n][1] - p.offsetTop, scale: 1 }, { x: 0, y: 0, duration: dur, ease, onComplete: r }))));
  }
  async function swap(a, b) {
    if (busy) return;
    busy = true;
    clearTimeout(hintTimer);
    FS.audio.play('swap');
    const flip = () => {
      [g[a], g[b]] = [g[b], g[a]];
      [pieces[a], pieces[b]] = [pieces[b], pieces[a]];
      return moveTo([[pieces[a], a], [pieces[b], b]], .18, 'power2.out');
    };
    await flip();
    if (!FS.findRuns(g).length) {                  // no match: swap back, costs nothing
      FS.audio.play('bad');
      await flip();
      busy = false; arm();
      return;
    }
    FS.state.swaps--;
    FS.ui.info();
    await resolve();
    FS.save();
    if (FS.state.swaps <= 0) return end();
    if (!FS.allMoves(g).length) { FS.ui.toast('No moves left. Shuffling!'); await deal(); }
    busy = false; arm();
  }
  async function resolve() {
    let combo = 0, runs;
    while ((runs = FS.findRuns(g)).length) {
      combo++;
      const dead = new Set();
      let msg = combo > 1 ? `Combo x${combo}!` : '';
      for (const r of runs) {
        const n = r.cells.length, area = FS.ITEMS[r.type].area;
        const rects = r.cells.filter(i => !dead.has(i)).map(i => pieces[i].firstChild.getBoundingClientRect());
        FS.state.score += n * 10 * combo + (n - 3) * 50;
        if (area && (FS.state.units[r.type] || 0) < FS.NEED) FS.deco.send(r.type, rects, n);
        else r.cells.forEach(i => FS.puff(pieces[i], 4));
        if (n > 3 && area) FS.deco.bonus(pieces[r.cells[0]].firstChild.getBoundingClientRect(), (n - 3) * 2);
        if (n >= 5) { FS.state.swaps++; msg = 'Match 5! Bonus decorations and +1 swap'; }
        else if (n === 4 && area) msg = 'Match 4! Bonus decorations';
        r.cells.forEach(i => dead.add(i));
      }
      if (msg) FS.ui.toast(msg);
      FS.audio.play(runs.some(r => r.cells.length > 3) ? 'big' : 'match', combo);
      FS.ui.info(); FS.ui.meters();
      await tween([...dead].map(i => pieces[i]), { scale: 0, duration: .2, ease: 'power2.in' });
      dead.forEach(i => pieces[i].remove());
      await drop(dead);
    }
  }
  async function drop(dead) {
    const moves = [], fresh = [], c = cell();
    for (let x = 0; x < C; x++) {
      let to = FS.ROWS - 1;
      for (let y = to; y >= 0; y--) {
        const i = y * C + x;
        if (dead.has(i)) continue;
        const j = to-- * C + x;
        if (i !== j) { g[j] = g[i]; pieces[j] = pieces[i]; moves.push([pieces[j], j]); }
      }
      const holes = to + 1;
      for (; to >= 0; to--) {
        const j = to * C + x;
        g[j] = types[Math.floor(Math.random() * types.length)];
        pieces[j] = make(g[j], j);
        fresh.push(pieces[j]);
        gsap.set(pieces[j], { y: -c * holes, opacity: 0 });
      }
    }
    await Promise.all([moveTo(moves, .32, 'power2.in'), tween(fresh, { y: 0, opacity: 1, duration: .34, ease: 'power2.in' })]);
  }
  async function end() {
    clearTimeout(hintTimer);
    await FS.deco.settled();
    const r = finish;
    finish = null;
    if (r) r();
  }
  /* Play one round. Resolves when all swaps are used. */
  async function play(list) {
    types = list; busy = true; sel = null;
    await deal();
    if (FS.state.swaps <= 0) return;
    busy = false; arm();
    return new Promise(r => { finish = r; });
  }
  return { init, play, hint: () => FS.allMoves(g)[0], pieces: () => pieces, ready: () => !busy };
})();
