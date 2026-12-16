// Local baseline comparison: informed vs legal-random policies over story, practice and mixed tasks.
// Run: bun scripts/benchmark.mjs
import '../engine/garak-core.js';
import '../game/data/hangul.js';
import '../game/rules.js';
import '../engine/garak-ga-bridge.js';
import { act as informedAct } from '../agents/informed.mjs';
import { reset as resetInformed } from '../agents/informed.mjs';

const { Garak, HANGUL: H, GAME_RULES: R } = globalThis;
const EPISODES = 24;

function runEpisode(descriptor, policy, seed) {
  const bridge = Garak.createBridge(R);
  bridge.reset({ ...descriptor, seed });
  let guard = 0;
  while (bridge.status() === 'playing' && guard++ < 200) {
    const obs = R.env.observe(bridge.state(), 'player');
    const legal = bridge.legalActions().filter((a) => !a.idle);
    const id = policy({ observation: obs, legal });
    bridge.step(id);
  }
  const st = bridge.state();
  const v = R.env.verify(st, 'player', null);
  return { success: v.success, score: v.score, mistakes: st.totalMistakes, hints: st.totalHints, maxCombo: st.maxCombo };
}

function randomPolicy({ legal }) {
  const places = legal.filter((a) => a.type === 'place');
  if (!places.length) return legal[hintsAllowed(legal) ? legal.length - 1 : 0]?.id || 'wait';
  return places[Math.floor(Math.random() * places.length)].id;
}
function hintsAllowed(legal) {
  return legal.some((a) => a.id === 'hint');
}

function summarize(label, rows) {
  const wins = rows.filter((r) => r.success).length;
  const avg = (k) => (rows.reduce((s, r) => s + r[k], 0) / rows.length).toFixed(2);
  console.log(
    `${label.padEnd(34)} success ${String(Math.round((wins / rows.length) * 100)).padStart(3)}%  score ${avg('score').padStart(8)}  mistakes ${avg('mistakes').padStart(5)}  hints ${avg('hints').padStart(4)}  combo ${avg('maxCombo').padStart(5)}`
  );
}

resetInformed();
console.log(`Informed vs legal-random across ${EPISODES} seeds per task\n`);
const tasks = [
  { label: 'story act1 verse1 (cons-plain)', descriptor: { scenario: { mode: 'story', act: 1, wave: 0 } } },
  { label: 'story act2 verse1 (vowels-plain)', descriptor: { scenario: { mode: 'story', act: 2, wave: 0 } } },
  { label: 'story act3 verse1 (doubles seeded)', descriptor: { scenario: { mode: 'story', act: 3, wave: 0 } } },
  { label: 'story act4 verse1 (compounds)', descriptor: { scenario: { mode: 'story', act: 4, wave: 0 } } },
  { label: 'story act5 (jamo-40)', descriptor: { scenario: { mode: 'story', act: 5, wave: 0 } } },
  { label: 'story act6 (syllables)', descriptor: { scenario: { mode: 'story', act: 6, wave: 0 } } },
  { label: 'mixed difficulty 1', descriptor: { scenario: 'mixed', difficulty: 1 } },
  { label: 'mixed difficulty 2', descriptor: { scenario: 'mixed', difficulty: 2 } },
  { label: 'mixed difficulty 3', descriptor: { scenario: 'mixed', difficulty: 3 } },
  { label: 'mixed difficulty 4', descriptor: { scenario: 'mixed', difficulty: 4 } },
  { label: 'practice cons-all normal', descriptor: { scenario: { mode: 'practice', setId: 'cons-all', level: 'normal' } } },
  { label: 'endless (one verse)', descriptor: { scenario: { mode: 'endless' } } },
];
for (const { label, descriptor } of tasks) {
  const inf = [];
  const rnd = [];
  for (let i = 0; i < EPISODES; i++) {
    const seed = 400000 + i;
    inf.push(runEpisode(descriptor, informedAct, seed));
    rnd.push(runEpisode(descriptor, randomPolicy, seed));
  }
  summarize('informed  ' + label, inf);
  summarize('random    ' + label, rnd);
  console.log('');
}
void H;
