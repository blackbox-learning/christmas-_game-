/* Beauty score out of 100, measured from decorations really placed in the village. */
window.FS = window.FS || {};
FS.areaPercent = area => {
  const ks = FS.USEFUL.filter(k => FS.ITEMS[k].area === area);
  return ks.reduce((t, k) => t + Math.min(1, (FS.state.units[k] || 0) / FS.NEED), 0) / ks.length;
};
FS.beauty = () => {
  let t = 0;
  const areas = {};
  for (const a in FS.AREAS) { areas[a] = FS.areaPercent(a); t += areas[a] * FS.AREAS[a].max; }
  return { total: Math.round(t), areas };
};
FS.TIERS = [
  { id: 'legendary', name: 'Legendary', min: 90, look: 'A golden magical gift' },
  { id: 'premium',   name: 'Premium',   min: 70, look: 'A silver and gold gift' },
  { id: 'standard',  name: 'Standard',  min: 40, look: 'A red and green gift' },
  { id: 'basic',     name: 'Basic',     min: 0,  look: 'A simple wrapped present' }
];
FS.tierFor = score => FS.TIERS.find(t => score >= t.min);
