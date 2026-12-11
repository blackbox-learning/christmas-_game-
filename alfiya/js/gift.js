/* The ending: Santa comes out, fetches a gift, and the player opens it. */
window.FS = window.FS || {};
FS.REWARDS = {
  legendary: [['star_gold', 'Golden Star of Christmas'], ['reindeer', 'Captain of the Sleigh'], ['sack', "Santa's Magic Sack"]],
  premium:   [['bell', 'Jingle Bell Badge'], ['train', 'Toy Train Master'], ['wreath', 'Village Designer Wreath']],
  standard:  [['snowman', 'Snowman Friend'], ['lantern', 'Lantern Keeper'], ['stocking', 'Stuffed Stocking']],
  basic:     [['cane', 'Candy Cane Badge'], ['ginger', 'Gingerbread Helper'], ['pinecone', 'Lucky Pine Cone']]
};
FS.finale = async () => {
  const $ = s => document.querySelector(s), santa = $('#fin-santa'), say = $('#fin-say');
  const { total, areas } = FS.beauty(), tier = FS.tierFor(total);
  const [icon, reward] = FS.REWARDS[tier.id][Math.floor(Math.random() * 3)];
  const got = FS.load('rewards') || [], best = FS.load('best');
  if (!got.includes(reward)) got.push(reward);
  FS.store('rewards', got);
  FS.store('best', Math.max(best || 0, total));
  FS.drop('save');

  document.body.classList.add('ending');
  $('#finale').hidden = false;
  const doors = open => {
    FS.audio.play('door');
    return new Promise(r => gsap.timeline({ onComplete: r })
      .to('.leaf.l', { rotationY: open ? -105 : 0, duration: 1, ease: 'power2.inOut' }, 0)
      .to('.leaf.r', { rotationY: open ? 105 : 0, duration: 1, ease: 'power2.inOut' }, 0));
  };
  const move = v => new Promise(r => gsap.to('#fin-who', { ...v, onComplete: r }));
  const out = () => move({ scale: 1, duration: .9, ease: 'back.out(1.4)' });
  const speak = async (t, ms) => { say.textContent = t; say.classList.add('on'); await FS.wait(ms); say.classList.remove('on'); };

  gsap.from('.bigdoor', { scale: .5, opacity: 0, duration: .7, ease: 'back.out(1.5)' });
  gsap.set('#fin-who', { scale: .6 });
  await FS.wait(1100);
  await doors(true);
  FS.audio.play('santa'); FS.confetti(70);
  await out();
  await speak('Ho ho ho! You found me!', 2300);
  await speak('What a village! Wait here, I have something for you.', 2800);
  await move({ scale: .6, duration: .7, ease: 'power2.in' });
  await doors(false);
  await FS.wait(700);
  const gift = $('#fin-gift');
  gift.src = `assets/scene/gift_${tier.id}.webp`;
  gift.classList.add('on', tier.id);
  await doors(true);
  FS.confetti(60); FS.audio.play('santa');
  await out();
  await speak(`Your village scored ${total} out of 100. This gift is for you!`, 3000);

  $('#res-score').textContent = total;
  $('#res-tier').textContent = tier.name + ' gift';
  $('#res-look').textContent = tier.look;
  $('#res-best').textContent = best === null || total > best ? 'New best score!' : `Best score: ${best}`;
  $('#res-bars').innerHTML = Object.keys(FS.AREAS).map(a =>
    `<li><span>${FS.AREAS[a].name}</span><b><i style="width:${Math.round(areas[a] * 100)}%"></i></b><em>${Math.round(areas[a] * 100)}%</em></li>`).join('');
  const big = $('#res-gift'), btn = $('#open-gift');
  big.src = gift.src;
  $('#res-stage').className = 'res-stage ' + tier.id;
  $('#result').hidden = false;
  gsap.from('#result .card', { y: 60, opacity: 0, duration: .5 });
  btn.focus({ preventScroll: true });
  btn.onclick = async () => {
    btn.disabled = true;
    await new Promise(r => gsap.to(big, { rotation: 7, duration: .08, yoyo: true, repeat: 11, onComplete: r }));
    gsap.set(big, { rotation: 0 });
    big.src = 'assets/scene/gift_open.webp';
    FS.audio.play('gift');
    FS.confetti({ legendary: 180, premium: 110, standard: 70, basic: 40 }[tier.id]);
    const p = $('#res-prize');
    p.src = FS.icon(icon);
    p.alt = reward;
    p.hidden = false;
    gsap.fromTo(p, { y: 60, scale: .2, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: .9, ease: 'back.out(1.8)' });
    $('#res-tier').textContent = reward;
    $('#res-look').textContent = `You unlocked a ${tier.name.toLowerCase()} reward!`;
    btn.hidden = true;
    $('#play-again').hidden = false;
    $('#play-again').focus({ preventScroll: true });
  };
};
