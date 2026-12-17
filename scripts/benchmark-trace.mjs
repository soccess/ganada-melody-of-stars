// Local baseline comparison for 별길 따라쓰기 (star-path tracing): informed vs legal-random.
// Run: bun scripts/benchmark-trace.mjs
import '../engine/garak-core.js';
import '../game/data/hangul.js';
import '../game/data/jamo-strokes.js';
import '../game/trace-rules.js';
import { act as informedAct } from '../agents/trace-informed.mjs';
import { act as randomAct } from '../agents/trace-random.mjs';

const { TRACE_RULES: R, createTraceBridge } = globalThis;
const EPISODES = 24;

function runEpisode(descriptor, policy, seed) {
  const bridge = createTraceBridge(R);
  bridge.reset({ ...descriptor, seed });
  let guard = 0;
  while (bridge.status() === 'playing' && guard++ < 2500) {
    const S = bridge.state();
    const action = policy({ observation: R.env.observe(S), legal: bridge.legalActions(), state: S, rules: R });
    if (!action) break;
    bridge.step(action);
  }
  const S = bridge.state();
  const v = R.env.verify(S);
  return { success: v.success, stars: S.stars, accuracy: S.accuracy, assists: S.assists, nudges: S.nudges, restarts: S.totalRestarts };
}

function summarize(label, rows) {
  const wins = rows.filter((r) => r.success).length;
  const three = rows.filter((r) => r.success && r.stars === 3).length;
  const avg = (k) => (rows.reduce((s, r) => s + r[k], 0) / rows.length).toFixed(2);
  console.log(
    `${label.padEnd(40)} success ${String(Math.round((wins / rows.length) * 100)).padStart(3)}%  3★ ${String(Math.round((three / rows.length) * 100)).padStart(3)}%  avg stars ${avg('stars')}  accuracy ${avg('accuracy')}  nudges ${avg('nudges').padStart(5)}  assists ${avg('assists')}`
  );
}

console.log(`별길 따라쓰기 — informed vs legal-random across ${EPISODES} seeds per task\n`);
const tasks = [
  { label: 'vowel-first · ㅏ (2 strokes)', descriptor: { scenario: 'course', course: 'vowel-first', ch: 'ㅏ' } },
  { label: 'vowel-first · ㅛ (3 strokes)', descriptor: { scenario: 'course', course: 'vowel-first', ch: 'ㅛ' } },
  { label: 'cons-first · ㄱ (1 bent stroke)', descriptor: { scenario: 'course', course: 'cons-first', ch: 'ㄱ' } },
  { label: 'cons-first · ㅎ (3 strokes, circle)', descriptor: { scenario: 'course', course: 'cons-first', ch: 'ㅎ' } },
  { label: 'cons-twins · ㅃ (8 strokes)', descriptor: { scenario: 'course', course: 'cons-twins', ch: 'ㅃ' } },
  { label: 'vowel-twins · ㅞ (5 strokes)', descriptor: { scenario: 'course', course: 'vowel-twins', ch: 'ㅞ' } },
  { label: 'mixed difficulty 1 (≤2 strokes)', descriptor: { scenario: 'mixed', difficulty: 1 } },
  { label: 'mixed difficulty 3 (≤4 strokes)', descriptor: { scenario: 'mixed', difficulty: 3 } },
  { label: 'mixed difficulty 4 (≥4 strokes)', descriptor: { scenario: 'mixed', difficulty: 4 } },
];
for (const { label, descriptor } of tasks) {
  const inf = [];
  const rnd = [];
  for (let i = 0; i < EPISODES; i++) {
    const seed = 400000 + i;
    inf.push(runEpisode(descriptor, informedAct, seed));
    rnd.push(runEpisode(descriptor, randomAct, seed));
  }
  summarize('informed  ' + label, inf);
  summarize('random    ' + label, rnd);
  console.log('');
}
