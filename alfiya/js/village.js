/* The village drawing: two clusters placed left and right of the puzzle. */
window.FS = window.FS || {};
FS.village = (() => {
  const img = (src, x, y, w, cls) => `<img class="v ${cls}" src="assets/scene/${src}.webp" alt="" style="left:${x / 7}%;top:${y / 10}%;width:${w / 7}%">`;
  function build() {
    document.getElementById('cl-L').innerHTML =
      img('fence', 575, 640, 250, 'z0') + img('tree', 215, 385, 430, 'z1 lit-tree') + img('sleigh', 480, 850, 420, 'z3 lit-sleigh');
    document.getElementById('cl-R').innerHTML =
      img('house', 385, 366, 620, 'z1 lit-house') +
      `<div class="door-snow" style="left:${457 / 7}%;top:58%;width:${150 / 7}%"></div>` +
      img('hearth', 104, 755, 185, 'z1 lit-hearth') +
      `<svg class="v z2" style="left:${495 / 7}%;top:84%;width:${410 / 7}%" viewBox="0 0 410 230">
        <path d="M60 70h16v150H60zM334 70h16v150h-16z" fill="#4a2b18"/>
        <path d="M22 60h18v165H22zM370 60h18v165h-18z" fill="#6b4022"/>
        <path d="M50 4h310l48 74H2z" fill="#b3172f"/>
        <path d="M95 4h220l16 74H79z" fill="#f4ecdf"/>
        <path d="M2 78h406v14q-14 22-29 0-14 22-29 0-14 22-29 0-14 22-29 0-14 22-29 0-14 22-29 0-14 22-29 0-14 22-29 0-14 22-29 0-14 22-29 0-14 22-29 0-14 22-29 0-14 22-29 0-14 22-29 0z" fill="#8d1024"/>
      </svg>`;
  }
  /* Colours warm up as each area is finished. */
  function glow() {
    const { areas } = FS.beauty(), st = document.documentElement.style;
    for (const a in areas) st.setProperty('--' + a, areas[a].toFixed(3));
    st.setProperty('--fire', Math.min(1, (FS.state.units.firewood || 0) / FS.NEED).toFixed(2));
  }
  return { build, glow };
})();
