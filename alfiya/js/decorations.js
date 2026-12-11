/* Puts matched objects into the village and flies them there. */
window.FS = window.FS || {};
FS.deco = (() => {
  let placed = {}, flights = [];
  const cl = id => document.getElementById('cl-' + id);
  const units = k => FS.state.units[k] || 0;
  const wanted = k => Math.floor(Math.min(1, units(k) / FS.NEED) * FS.ITEMS[k].slots.length + 1e-6);

  function place(k, i, animate) {
    const it = FS.ITEMS[k], [c, x, y, w, rot] = it.slots[i], e = document.createElement('img');
    e.src = it.img ? `assets/${it.img}.webp` : FS.icon(k);
    e.alt = '';
    e.className = 'v ' + (it.under ? 'z' + (it.under + 1) : 'z4');
    e.style.cssText = `left:${x / 7}%;top:${y / 10}%;width:${w / 7}%;rotate:${rot || 0}deg`;
    cl(c).append(e);
    if (animate) {
      gsap.from(e, { scale: 0, duration: .55, ease: 'back.out(2.2)' });
      FS.puff(e, 8, 'gold');
      FS.audio.play('place');
    }
  }
  function sync(animate) {
    for (const k of FS.USEFUL) {
      while ((placed[k] || 0) < wanted(k)) { place(k, placed[k] || 0, animate); placed[k] = (placed[k] || 0) + 1; }
    }
    FS.village.glow();
  }
  function reset() { placed = {}; FS.village.build(); sync(false); }

  function targetOf(k) {
    const it = FS.ITEMS[k], s = it.slots[Math.min(placed[k] || 0, it.slots.length - 1)], r = cl(s[0]).getBoundingClientRect();
    return { x: r.left + s[1] / 700 * r.width, y: r.top + s[2] / 1000 * r.height, w: s[3] / 700 * r.width };
  }
  function flyOne(k, from, delay, then) {
    const to = targetOf(k), e = document.createElement('img'), s = from.width, d = FS.calm ? .01 : .95;
    e.src = FS.icon(k);
    e.alt = '';
    e.className = 'flyer';
    e.style.cssText = `left:${from.left}px;top:${from.top}px;width:${s}px;height:${s}px`;
    document.body.append(e);
    const p = new Promise(res => {
      const t = gsap.timeline({ delay, onComplete: () => { e.remove(); then(); res(); } });
      t.to(e, { scale: 1.25, duration: d * .18, ease: 'power2.out' })
        .to(e, { x: to.x - from.left - s / 2, duration: d, ease: 'power1.in' }, '>')
        .to(e, { y: to.y - from.top - s / 2, duration: d, ease: 'back.in(1.4)' }, '<')
        .to(e, { scale: Math.max(.25, Math.min(1.2, to.w / s)), rotation: 360, duration: d, ease: 'none' }, '<');
    });
    flights.push(p);
    p.then(() => { flights = flights.filter(x => x !== p); });
  }
  /* n: how much decoration this adds. Counted at once, shown when the objects land. */
  function send(k, rects, n) {
    FS.state.units[k] = Math.min(FS.NEED, units(k) + n);
    rects.forEach((r, i) => flyOne(k, r, i * .07, () => sync(true)));
  }
  /* Match 4+ bonus: helps whichever decorations are furthest behind. */
  function bonus(rect, times) {
    for (let i = 0; i < times; i++) {
      const k = FS.USEFUL.filter(x => units(x) < FS.NEED).sort((a, b) => units(a) - units(b))[0];
      if (!k) return;
      send(k, [rect], 3);
    }
  }
  return { reset, send, bonus, settled: async () => { while (flights.length) await Promise.all(flights); } };
})();
