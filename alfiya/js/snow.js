/* Santa's snowy door (10 x 5 cells), the hidden peephole, and falling snow. */
window.FS = window.FS || {};
FS.wait = ms => new Promise(r => setTimeout(r, ms));
FS.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

FS.door = (() => {
  let el;
  const cleared = () => FS.state.door.filter(Boolean).length;
  function progress() {
    const n = cleared();
    document.getElementById('door-count').textContent = `${n} / ${FS.CELLS}`;
    document.documentElement.style.setProperty('--door', n / FS.CELLS);
  }
  function reveal(i) {
    const d = el.children[i];
    d.classList.add('clear');
    if (i === FS.state.peep) d.innerHTML = '<img src="assets/scene/peephole.webp" alt="Peephole with Santa inside">';
  }
  function build() {
    el = document.getElementById('door-cells');
    el.innerHTML = '';
    for (let i = 0; i < FS.CELLS; i++) {
      const d = document.createElement('div');
      d.className = 'dcell';
      el.append(d);
      if (FS.state.door[i]) reveal(i);
    }
    progress();
  }
  /* Clear n random snowy cells. Resolves true if the peephole was found. */
  async function clear(n) {
    const left = FS.shuffle(FS.state.door.map((v, i) => v ? -1 : i).filter(i => i >= 0)).slice(0, n);
    left.forEach(i => { FS.state.door[i] = true; });
    FS.save();
    for (const i of left) {
      FS.audio.play('snow');
      FS.puff(el.children[i], 7);
      reveal(i);
      await FS.wait(280);
    }
    progress();
    return left.includes(FS.state.peep);
  }
  return { build, clear, cleared };
})();

/* A little burst of snow or sparkles from an element. */
FS.puff = (target, n, cls) => {
  if (FS.calm) return;
  const r = target.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i');
    s.className = 'bit ' + (cls || '');
    s.style.left = r.left + r.width / 2 + 'px';
    s.style.top = r.top + r.height / 2 + 'px';
    document.body.append(s);
    const a = Math.random() * 6.28, d = 14 + Math.random() * 34;
    gsap.to(s, { x: Math.cos(a) * d, y: Math.sin(a) * d + 12, opacity: 0, scale: .3, duration: .5 + Math.random() * .4, ease: 'power2.out', onComplete: () => s.remove() });
  }
};

FS.snowfall = () => {
  if (FS.calm) return;
  const c = document.getElementById('snowfall'), x = c.getContext('2d');
  let w, h;
  const size = () => { w = c.width = innerWidth; h = c.height = innerHeight; };
  size();
  addEventListener('resize', size);
  const flakes = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: .8 + Math.random() * 2, s: .0005 + Math.random() * .001, p: Math.random() * 6 }));
  (function draw() {
    x.clearRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,255,255,.75)';
    for (const f of flakes) {
      f.y += f.s; f.p += .01;
      if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); }
      x.beginPath();
      x.arc(f.x * w + Math.sin(f.p) * 14, f.y * h, f.r, 0, 6.3);
      x.fill();
    }
    requestAnimationFrame(draw);
  })();
};

FS.confetti = n => {
  if (FS.calm) return;
  const cols = ['#f6c453', '#e0314f', '#2f9e6e', '#ffffff', '#7fc4ff'];
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i');
    s.className = 'confetti';
    s.style.background = cols[i % 5];
    s.style.left = Math.random() * 100 + 'vw';
    document.body.append(s);
    gsap.fromTo(s, { y: -20, rotation: 0 }, { y: innerHeight + 30, x: (Math.random() - .5) * 200, rotation: 720 * Math.random(), duration: 2 + Math.random() * 2.5, delay: Math.random() * 1.5, ease: 'none', onComplete: () => s.remove() });
  }
};
