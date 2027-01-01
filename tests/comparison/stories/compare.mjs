// Offline comparison. References come from record.mjs, never from the ports.
import { readFile, readdir } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { hollow, hollowId, loadGame, ports } from '../../games.ts';
import { createSession } from '../../../src/runtime.ts';
import { formatReply, runCommand } from '../../../src/helpers.ts';
import { actions } from './actions.mjs';

const fixtures = new URL('./reference/', import.meta.url);
// The historical recordings use the original game's object properties.
const hollowVariables = {
  'lamp.on': 'lampLit', 'lamp.fuel': 'lampOil', 'flask.spent': 'flaskEmpty',
  'slab.open': 'sunstoneReleased', 'lever.pulled': 'shaftOpen', 'cricket.wrapped': 'cricketMuffled'
};
const options = new Set(process.argv.slice(2));
const commands = options.delete('--commands');
const json = options.delete('--json');
const all = options.delete('--all');
const ids = choices => choices.map(item => item.id).sort();
const fields = new Map();
const totals = { games: 0, cases: 0, failed: 0, entries: 0, wins: 0, losses: 0, undos: 0 };

const singleInputs = new Map([
  ['open curtain then wind orchestra', ['open curtain','wind orchestra']],
  ['hoist moon then wind orchestra', ['hoist moon','wind orchestra']],
  ['Ring the bell twice', ['Ring the bell','Ring the bell']],
  ['take meat and feed the dog', ['take meat','feed the dog']],
  ['take bottle and drink it', ['take bottle','drink it']],
  ['take boulder and throw it at the troll', ['take boulder','throw it at the troll']]
]);

function perform(session, step) {
  if (step.control) {
    if (step.control !== 'undo') throw Error('Unknown control ' + step.control);
    return session.undo();
  }
  if (commands) {
    const text = step.text ?? step.mechanics;
    const result = runCommand(session, text);
    if (!result.compound) return result;
    // The historical transcripts include multi-action lines. Verify the free
    // refusal, then replay their explicit equivalents as individual inputs.
    if (result.turnsSpent || result.createsUndoPoint || result.status !== 'unknown')
      throw Error('Compound changed the game: ' + text);
    const inputs = singleInputs.get(text);
    if (!inputs) throw Error('Unmapped historical command: ' + text);
    let answer;
    for (const command of inputs) {
      answer = runCommand(session, command);
      if (answer.status !== 'ok') break;
    }
    return answer;
  }
  // The ferry passenger hasn't chosen an item yet. Let the host ask which
  // snack they mean and resolve the numbered answer to an object ID.
  if (step.text === '1' || step.proposals.some(p => p.verb === 'pay' && !p.parameters?.item))
    return runCommand(session, step.text);
  const line = actions(step);
  if (!line.length) throw Error('Unmapped input ' + step.text);
  return line.length === 1 ? session.execute(line[0]) : session.executeLine(line);
}

function inspect(session, expected, step, result) {
  const view = session.getPlayerView();
  const data = session.inspectWorld();
  const diffs = [];
  function check(key, wanted, actual) {
    if (!isDeepStrictEqual(actual, wanted))
      diffs.push([key, JSON.stringify(wanted) + ' vs ' + JSON.stringify(actual)]);
  }
  check('location', expected.location, view.location.id);
  check('inventory', expected.inventory, ids(view.inventory));
  const inside = Object.fromEntries(Object.entries(data.objects)
    .filter(([, item]) => item.at.startsWith('in:'))
    .map(([id, item]) => [id, item.at.slice(3)]));
  check('inside', expected.inside, inside);
  check('objects', expected.objects, ids(view.visibleObjects));
  check('exits', expected.exits, ids(view.exits));
  check('outcome', expected.outcome, view.outcome ?? null);
  if (expected.score !== null) check('score', expected.score, view.score);
  for (const id of expected.removed) check(id, 'nowhere', data.objects[id]?.at);
  for (const [key, value] of Object.entries(expected.properties)) {
    const name = data.game === hollowId && data.saveVersion >= 2
      ? hollowVariables[key]
      : key === 'lamp.fuel' ? 'oil' : key.split('.')[1];
    check(key, value, data.state[name]);
  }
  if (step.control === 'undo') check('undo', 'ok', result.status);
  if (step.status) check('status', step.status, result.status);
  for (const text of step.visible ?? []) if (!formatReply(result.parts).includes(text)) diffs.push(['missing text', text]);
  for (const text of step.absent ?? []) if (formatReply(result.parts).includes(text)) diffs.push(['unexpected text', text]);
  return diffs;
}

async function run(folder) {
  const reference = JSON.parse(await readFile(new URL(folder + '.json', fixtures), 'utf8'));
  const game = await loadGame(ports.get(folder), json ? 'adventure.cak.json' : 'game.cak.ts');
  if (reference.id !== game.id || reference.title !== game.title) throw Error('Unexpected game ID or title');
  totals.games++;
  let failed = 0;
  for (const test of reference.cases) {
    totals.cases++;
    const session = createSession(game, { seed: test.seed });
    session.start();
    const expected = structuredClone(reference.opening);
    const seen = new Set();
    const report = (at, mismatches) => {
      for (const [field, message] of mismatches) {
        fields.set(field, (fields.get(field) ?? 0) + 1);
        if (all || !seen.has(field)) console.error(folder + '/' + test.name, at, field, message);
        seen.add(field);
      }
    };
    report('opening', inspect(session, expected, {}, {}));
    for (const [i, step] of test.steps.entries()) {
      const at = (i + 1) + ' ' + (step.text ?? step.mechanics ?? step.control);
      for (const key of Object.keys(expected)) if (Object.hasOwn(step, key)) expected[key] = step[key];
      try {
        const result = perform(session, step);
        totals.entries++;
        if (step.control) totals.undos++;
        if (step.status === 'ended' && expected.outcome === session.getPlayerView().outcome)
          totals[expected.outcome === 'victory' ? 'wins' : 'losses']++;
        report(at, inspect(session, expected, step, result));
      } catch (error) {
        report(at, [['exception', error.message]]);
        break;
      }
    }
    if (seen.size) failed++;
  }
  totals.failed += failed;
  console.log(folder, reference.cases.length - failed + '/' + reference.cases.length);
}

const references = (await readdir(fixtures)).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort();
const folders = references.filter(id => hollow || id !== hollowId);
if (!references.includes(hollowId) || !isDeepStrictEqual(folders, [...ports.keys()].sort()))
  throw Error('Historical references must match all active ports');
for (const name of options) if (!folders.includes(name)) throw Error('Unknown folder or flag ' + name);
for (const folder of options.size ? options : folders) {
  try { await run(folder); }
  catch (error) { console.error(folder, error.message); process.exitCode = 1; }
}
console.log(json ? 'JSON' : 'TypeScript', commands ? 'Commands' : 'Actions', JSON.stringify(totals));
// Matching directory names alone cannot detect deleting a port and its reference together.
const minimum = hollow ? {games:12, cases:41} : {games:11, cases:37};
if (!options.size && (totals.games < minimum.games || totals.cases < minimum.cases))
  throw Error('Expected at least '+minimum.cases+' historical cases across '+minimum.games+' games');
if (fields.size) {
  console.error('Mismatches by field', JSON.stringify(Object.fromEntries(fields)));
  process.exitCode = 1;
}
