// Regeneration only. Use the original engine and its own offline case validator.
// Run from the kit root with paths to ai-adventure-kit and universal-adventure-catalog.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const [, , engine, catalog] = process.argv;
if (!engine || !catalog) throw Error('Pass the engine and catalog checkout directories, in that order.');
const { replay } = await import(pathToFileURL(join(engine, 'scripts/classic/replay.mjs')));
const { briefing } = await import(pathToFileURL(join(engine, 'engine/classic/index.ts')));
const { validateAdventure } = await import(pathToFileURL(join(engine, 'engine/classic/format/adventure.ts')));
const output = new URL('./reference/', import.meta.url);
const examples = join(engine, 'examples/classic');
const archive = join(engine, 'docs/build-plans/03e22-classic-acceptance/independent');
const read = async path => JSON.parse(await readFile(path, 'utf8'));
const ids = items => items.map(item => item.id).sort();

// A steps-only case has no original English sentence. Name the same targets,
// preserve argument order, and keep compound instructions on a single line.
function command({ verb, targetId, parameters }) {
  switch (verb) {
    case 'move': return targetId;
    case 'strike': return parameters.aim === 'eye' ? 'stab the dragon in the eye' : 'strike dragon';
    case 'play': return 'play ' + parameters.beats.join(' ');
    case 'put': return 'put ' + parameters.item + ' in ' + targetId;
    case 'open-curtain': case 'open-shutter': case 'turn-mask': return verb.replace('-', ' ');
    default:
      assert.equal(parameters, undefined, 'Untranslated mechanics arguments for ' + verb);
      return [verb, targetId].filter(Boolean).join(' ');
  }
}

function proposals(story, state, turn) {
  if (turn.steps) return turn.steps;
  const calls = turn.replies?.filter(reply => reply.call).map(({ call }) => call.arguments) ?? [];
  if (calls.length) return calls;
  if (turn.text === 'journal' || turn.text === '1') return [];
  // The old engine handled standalone compass directions locally.
  const route = briefing(story, state).routes.find(r => r.id === turn.text || r.aliases.includes(turn.text));
  assert.ok(route, 'No matching route for ' + turn.text);
  return [{ verb: 'move', targetId: route.id }];
}

function project(story, state) {
  const { objects, routes } = briefing(story, state);
  const held = Object.entries(state.positions).filter(([, p]) => p.kind === 'held').map(([id]) => id).sort();
  const inside = {};
  const removed = [];
  for (const [id, p] of Object.entries(state.positions)) {
    if (p.kind === 'inside') inside[id] = p.container;
    if (p.kind === 'offstage') removed.push(id);
  }
  return {
    location: state.location, inventory: held,
    objects: ids(objects.filter(item => !item.held && !held.includes(item.inside))),
    exits: ids(routes),
    properties: { ...state.properties }, inside, removed: removed.sort(),
    outcome: state.lost ? 'defeat' : state.won ? 'victory' : null,
    score: state.score ?? null,
  };
}

function status({ result, report, run }) {
  if (run.state.lost || run.state.won) return 'ended';
  const outcome = result.event?.outcome;
  if (outcome === 'blocked' || outcome === 'clarify') return outcome;
  if (result.event?.enteredDanger || report.results?.at(-1)?.stop === 'interrupted') return 'attention';
  assert.ok([undefined, 'succeeded', 'observed'].includes(outcome), 'Unexpected source outcome ' + outcome);
  return 'ok';
}

function evidence(story, { turn, run }, prior) {
  // The original GM can paraphrase. Require the author's lines where available,
  // in addition to all explicit positive and negative text assertions.
  const state = run.state;
  const lines = new Set(turn.expect?.visible);
  const absent = new Set(turn.expect?.absent);
  const clues = briefing(story, state).knownClues;
  if (!turn.control) for (const clue of clues) if (!prior.includes(clue)) lines.add(clue);
  if (turn.text === 'journal') {
    const poster = story.objects.find(obj => obj.id === 'poster').discovery[0].text;
    (clues.includes(poster) ? lines : absent).add(poster);
  }
  if (state.won) {
    const wins = story.endings.filter(e => e.outcome === 'win' && e.points === state.score);
    assert.equal(wins.length, 1, 'Ambiguous authored ending');
    lines.add(wins[0].text);
  }
  if (state.lost) lines.add(state.lossText);
  return { ...(lines.size && { visible: [...lines] }), ...(absent.size && { absent: [...absent] }) };
}

async function record(directory, { template = false, salt = false } = {}) {
  const source = await read(join(directory, template ? 'starter.json' : 'adventure.json'));
  const story = structuredClone(source);
  if (salt) {
    assert.equal(story.formatVersion, 26);
    story.formatVersion = 27;
    delete story.duration; // Format 27 moves this listing field out of adventure.json.
  }
  validateAdventure(story);
  const tests = salt ? directory : join(directory, 'tests');
  const files = (await readdir(tests)).filter(file => file.endsWith('.case.json')).sort();
  assert.ok(files.length);
  const hash = createHash('sha256').update(JSON.stringify(source));
  const cases = [];
  let opening;
  for (const file of files) {
    const draft = await read(join(tests, file));
    hash.update(file).update(JSON.stringify(draft));
    let last;
    let clues, beforeState;
    const steps = [];
    await replay(story, draft, {
      before({ state }, text, step) {
        beforeState = state;
        if (step !== 1) return;
        last = project(story, state);
        clues = briefing(story, state).knownClues;
        opening ??= last;
        assert.deepEqual(opening, last);
      },
      after(event) {
        const { turn, run } = event;
        const next = project(story, run.state);
        const changes = Object.fromEntries(Object.entries(next).filter(([key, value]) => !isDeepStrictEqual(last[key], value)));
        const input = turn.control ? { control: turn.control }
          : turn.text ? { text: turn.text } : { mechanics: turn.steps.map(command).join(' then ') };
        steps.push({
          ...input, ...(!turn.control && { proposals: proposals(story, beforeState, turn), status: status(event) }),
          ...changes, ...evidence(story, event, clues),
        });
        last = next;
        clues = briefing(story, run.state).knownClues;
      },
    });
    assert.equal(steps.length, draft.turns.length);
    cases.push({ name: file.replace('.case.json', ''), seed: draft.seed ?? 0, steps });
  }
  return { id: story.id, title: story.title, sourceSHA256: hash.digest('hex'), opening, cases };
}

const references = [];
for (const item of await readdir(examples, { withFileTypes: true })) {
  if (item.isDirectory() && (await readdir(join(examples, item.name))).includes('adventure.json'))
    references.push([item.name, await record(join(examples, item.name))]);
}
assert.equal(references.length, 10);
references.push(['kite-line', await record(join(engine, 'authoring/classic/templates'), { template: true })]);
references.push(['the-hollow-that-answers', await record(join(catalog, 'classic/the-hollow-that-answers'))]);
const revised = await record(join(archive, 'revised'), { salt: true });
const original = await record(join(archive, 'first-working'), { salt: true });
for (const oldCase of original.cases) {
  const current = revised.cases.find(test => test.name === oldCase.name);
  if (oldCase.name === 'recovery') {
    assert.equal(current.steps[10].mechanics, 'close chamber');
    assert.deepEqual(current.steps.toSpliced(10, 1), oldCase.steps);
  } else if (oldCase.name === 'reed') {
    assert.equal(oldCase.steps.length, 10);
    assert.equal(current.steps.length, 12);
    assert.deepEqual(oldCase.steps.slice(1, 9), current.steps.slice(1, 9));
    assert.equal(oldCase.steps[9].outcome, 'victory');
    assert.equal(current.steps[9].status, 'blocked');
    assert.equal(current.steps[11].outcome, 'victory');
  } else assert.deepEqual(current, oldCase);
}
references.push(['salt-on-the-horn', revised]);

// One source entry per line. Omitted world fields carry over from the previous
// entry, starting from the common opening. An explicit {} or [] clears a field.
function serialize({ cases, ...header }) {
  const lines = ['{'];
  for (const [key, value] of Object.entries(header)) lines.push('  "' + key + '": ' + JSON.stringify(value) + ',');
  lines.push('  "cases": [');
  lines.push(cases.map(({ name, seed, steps }) =>
    '    { "name": ' + JSON.stringify(name) + ', "seed": ' + seed + ', "steps": [\n' +
    steps.map(step => '      ' + JSON.stringify(step)).join(',\n') + '\n    ] }').join(',\n'));
  return [...lines, '  ]', '}', ''].join('\n');
}
const retired = new URL('retired/', output);
await mkdir(retired, { recursive: true });
for (const [folder, data] of references) {
  const json = serialize(data);
  assert.deepEqual(JSON.parse(json), data);
  const destination = folder === 'the-customs-shed' ? retired : output;
  await writeFile(new URL(folder + '.json', destination), json);
  console.log(folder, data.cases.length, 'cases,', data.cases.flatMap(test => test.steps).length, 'entries');
}
console.log('Earlier Salt draft', original.sourceSHA256, 'verified separately, reed victory moved from entry 10 to 12.');
