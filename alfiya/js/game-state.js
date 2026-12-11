/* Game state and Local Storage. Each student's progress stays on their own device. */
window.FS = window.FS || {};
FS.store = (k, v) => { try { localStorage.setItem('findsanta.' + k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } };
FS.load = k => { try { return JSON.parse(localStorage.getItem('findsanta.' + k)); } catch (e) { return null; } };
FS.drop = k => { try { localStorage.removeItem('findsanta.' + k); } catch (e) { /* storage blocked */ } };

FS.newState = () => ({
  v: 1, plan: FS.makePlan(), round: 0, swaps: 0, phase: 'question',
  door: Array(FS.CELLS).fill(false), peep: Math.floor(Math.random() * FS.CELLS),
  units: {}, score: 0, wrong: 0, used: []
});
FS.save = () => FS.store('save', FS.state);
FS.loadSave = () => {
  const s = FS.load('save');
  return s && s.v === 1 && Array.isArray(s.door) && Array.isArray(s.plan) ? s : null;
};
