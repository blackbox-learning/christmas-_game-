/* Game flow: one question at the start, then 12 rounds of six swaps. Each finished round clears snow until the door opens. */
window.FS = window.FS || {};
(() => {
  const $ = s => document.querySelector(s);

  FS.ui = {
    toast(t) {
      const e = $('#toast');
      e.textContent = t;
      gsap.killTweensOf(e);
      gsap.fromTo(e, { opacity: 0, y: 10, scale: .9 }, { opacity: 1, y: 0, scale: 1, duration: .25 });
      gsap.to(e, { opacity: 0, delay: 1.6, duration: .4, overwrite: false });
    },
    info() {
      const s = FS.state;
      $('#score').textContent = s.score.toLocaleString('en');
      $('#round').textContent = `Round ${Math.min(s.round + 1, FS.ROUNDS)} of ${FS.ROUNDS}`;
      $('#swaps').textContent = Math.max(0, s.swaps);
      $('#tries').innerHTML = [0, 1, 2].map(i => `<i class="${i < 3 - s.wrong ? '' : 'gone'}"></i>`).join('');
      $('#tries').hidden = s.door.some(Boolean);
      $('#tries').setAttribute('aria-label', `${3 - s.wrong} question attempts left`);
    },
    meters() {
      const { total, areas } = FS.beauty();
      $('#beauty').textContent = total;
      for (const a in areas) {
        const m = $('#m-' + a);
        m.querySelector('b i').style.width = areas[a] * 100 + '%';
        m.querySelector('em').textContent = `${Math.round(areas[a] * FS.AREAS[a].max)}/${FS.AREAS[a].max}`;
      }
      document.querySelectorAll('#wanted li').forEach(li => {
        const u = FS.state.units[li.dataset.k] || 0, done = u >= FS.NEED, area = FS.ITEMS[li.dataset.k].area;
        li.classList.toggle('done', done);
        li.style.setProperty('--p', u / FS.NEED);
        li.querySelector('small').textContent = !area ? 'Extra' : done ? 'Done' : FS.AREAS[area].name;
      });
    },
    wanted(list) {
      $('#wanted').innerHTML = list.map(k => `<li data-k="${k}" class="${FS.ITEMS[k].area || 'extra'}" title="${FS.ITEMS[k].name}"><span><img src="${FS.icon(k)}" alt="${FS.ITEMS[k].name}"></span><small></small></li>`).join('');
      FS.ui.meters();
    }
  };
  const roundList = () => FS.state.plan[Math.min(FS.state.round, FS.ROUNDS - 1)];

  /* ---- Fit the puzzle and the village to any screen ---- */
  function fit() {
    const vw = innerWidth, vh = innerHeight, portrait = vw / vh < .82, root = document.documentElement.style;
    document.body.classList.toggle('portrait', portrait);
    root.setProperty('--dc', (portrait ? Math.max(9, Math.min(16, vw * .034)) : Math.max(8, Math.min(20, vh * .023))) + 'px');
    const foot = $('.g-foot').offsetHeight;
    const cell = Math.max(24, Math.floor(portrait
      ? Math.min((vw - 20) / 10, vh * .075, 72)
      : Math.min((vh - foot - $('.g-door').offsetHeight - $('.g-info').offsetHeight - 26) / 5, vw * .05, 92)));
    root.setProperty('--cell', cell + 'px');
    let w, h;
    if (portrait) {
      const r = $('.g-village').getBoundingClientRect();
      h = Math.min(r.height, vw / 2 / .7); w = h * .7;
      root.setProperty('--ground', r.bottom + 'px');
      root.setProperty('--cl-bottom', vh - r.bottom + 'px');
    } else {
      const side = (vw - cell * 10 - 24) / 2;
      w = Math.min(side * 1.02, (vh - foot - 30) * .7); h = w / .7;
      root.setProperty('--ground', vh + 'px');
      root.setProperty('--cl-bottom', foot + 'px');
    }
    root.setProperty('--clw', w + 'px');
    root.setProperty('--clh', h + 'px');
  }

  /* ---- Questions. Resolves true on a correct answer, false after three wrong in a row. ---- */
  function ask() {
    return new Promise(done => {
      const s = FS.state, all = FS.QUESTIONS.map((_, i) => i);
      if (s.used.length >= all.length) s.used = s.used.slice(-1);
      const pool = all.filter(i => !s.used.includes(i));
      const id = pool[Math.floor(Math.random() * pool.length)], [q, right, ...wrong] = FS.QUESTIONS[id];
      s.used.push(id);
      FS.save();
      const note = $('#q-note'), list = $('#q-options'), next = $('#q-next');
      const hearts = () => { $('#q-left').innerHTML = $('#tries').innerHTML; };
      hearts();
      $('#q-text').textContent = q;
      note.textContent = s.wrong ? `Careful! ${3 - s.wrong} ${s.wrong === 2 ? 'try' : 'tries'} left.` : 'Answer correctly to start the game.';
      list.innerHTML = '';
      next.hidden = true;
      FS.shuffle([right, ...wrong]).forEach(t => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'opt'; b.textContent = t;
        b.onclick = async () => {
          list.querySelectorAll('button').forEach(x => { x.disabled = true; if (x.textContent === right) x.classList.add('right'); });
          if (t === right) {
            s.wrong = 0;
            FS.audio.play('right'); FS.ui.info();
            note.textContent = 'Correct!';
            await FS.wait(900);
            $('#question').hidden = true;
            return done(true);
          }
          b.classList.add('wrong');
          s.wrong++;
          if (s.wrong >= 3) FS.drop('save'); else FS.save();
          FS.audio.play('wrong'); FS.ui.info(); hearts();
          note.textContent = `Not quite. The answer is ${right}.`;
          next.textContent = s.wrong >= 3 ? 'Continue' : 'Try another question';
          next.hidden = false;
          next.focus();
          next.onclick = () => {
            if (s.wrong < 3) ask().then(done);
            else { $('#question').hidden = true; done(false); }
          };
        };
        list.append(b);
      });
      $('#question').hidden = false;
      gsap.fromTo('#question .card', { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: .3 });
    });
  }

  function showSanta() {
    return new Promise(r => {
      const b = $('#spotted button');
      FS.audio.play('santa');
      $('#spotted').hidden = false;
      gsap.fromTo('#spotted img', { scale: 0, rotation: -40 }, { scale: 1, rotation: 0, duration: .8, ease: 'back.out(1.6)' });
      b.focus();
      b.onclick = () => { $('#spotted').hidden = true; r(); };
    });
  }

  /* ---- Main loop ---- */
  async function run() {
    const s = FS.state;
    $('#title').hidden = true;
    for (;;) {
      if (s.phase === 'question') {
        await FS.wait(350);
        const first = FS.door.cleared() === 0;   // the question is asked only at the start
        if (first && !await ask()) { FS.audio.play('over'); $('#over').hidden = false; $('#over button').focus(); return; }
        if (!first) FS.ui.toast('Round complete! Snow is clearing');
        // Saved before the animation, so a refresh cannot lose progress.
        s.phase = 'play'; s.swaps = FS.SWAPS;
        if (await FS.door.clear(FS.CLEAR)) await showSanta();
      }
      if (FS.door.cleared() >= FS.CELLS) { await FS.wait(700); return FS.finale(); }
      FS.ui.wanted(roundList()); FS.ui.info();
      document.body.classList.add('playing');
      await FS.grid.play(roundList());
      document.body.classList.remove('playing');
      s.round++; s.phase = 'question';
      FS.save();
      FS.ui.info();
    }
  }

  /* A reload is the cleanest fresh start: no old timers or animations can leak in. */
  function fresh() {
    FS.drop('save');
    try { sessionStorage.setItem('findsanta.go', '1'); } catch (e) { /* storage blocked */ }
    location.reload();
  }
  function begin() { FS.audio.start(); FS.save(); run(); }

  function shelf() {
    const got = FS.load('rewards') || [], best = FS.load('best'), all = Object.values(FS.REWARDS).flat();
    $('#best').textContent = best === null ? '' : `Best village score: ${best}`;
    $('#shelf').hidden = !got.length;
    $('#shelf-list').innerHTML = all.filter(r => got.includes(r[1])).map(r => `<li title="${r[1]}"><img src="${FS.icon(r[0])}" alt="${r[1]}"></li>`).join('');
    $('#shelf-count').textContent = `Rewards collected: ${got.length} of ${all.length}`;
  }

  addEventListener('DOMContentLoaded', () => {
    $('#meters').innerHTML = Object.entries(FS.AREAS).map(([k, a]) => `<li id="m-${k}"><span>${a.name}</span><b><i></i></b><em></em></li>`).join('');
    $('#tiles').innerHTML = '<i></i>'.repeat(FS.CELLS);
    for (const k of ['music', 'fx']) {
      const b = $('#btn-' + k), show = () => b.setAttribute('aria-pressed', FS.audio.isOn(k));
      show();
      b.onclick = () => { FS.audio.toggle(k); show(); };
    }
    const saved = FS.loadSave();
    FS.state = saved || FS.newState();
    FS.grid.init(); FS.snowfall(); shelf();
    FS.deco.reset(); FS.door.build(); FS.ui.info(); FS.ui.wanted(roundList());
    fit();
    addEventListener('resize', fit);
    if (document.fonts) document.fonts.ready.then(fit);

    $('#resume').hidden = !saved;
    $('#resume').onclick = begin;
    $('#start').onclick = saved ? fresh : begin;
    if (saved) { $('#start').textContent = 'New game'; $('#start').classList.add('plain'); }
    document.querySelectorAll('[data-help]').forEach(b => { b.onclick = () => { $('#help').hidden = false; $('#help button').focus(); }; });
    $('#help button').onclick = () => { $('#help').hidden = true; };
    $('#over button').onclick = fresh;
    $('#play-again').onclick = fresh;
    // Browsers allow sound only after the first tap.
    addEventListener('pointerdown', () => { if ($('#title').hidden) FS.audio.start(); }, { passive: true });
    let go = null;
    try { go = sessionStorage.getItem('findsanta.go'); sessionStorage.removeItem('findsanta.go'); } catch (e) { /* storage blocked */ }
    if (go && !saved) run();
  });
})();
