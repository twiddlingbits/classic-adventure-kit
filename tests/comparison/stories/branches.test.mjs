import { hollow, loadGame, ports } from '../../games.ts';
// Extra paths checked against the JSON games separately from their recorded cases.
// Keep the action sequence and expectations independent of the TypeScript rules.
import assert from 'node:assert/strict';
import test, {describe} from 'node:test';
import { createSession } from '../../../src/runtime.ts';
import { formatReply, runCommand } from '../../../src/helpers.ts';

for (const format of ['typescript','json-rules']) describe(format,()=>{
  async function open(folder) {
    const game = await loadGame(ports.get(folder), format==='json-rules' ? 'adventure.cak.json' : 'game.cak.ts');
    const session = createSession(game, { seed: 0 });
    session.start();
    return session;
  }

  function act(session, verb, noun, status = 'ok') {
    const result = session.execute({ verb, ...(noun && { noun }) });
    assert.equal(result.status, status, [verb, noun, formatReply(result.parts)].join(' '));
    return result;
  }

  test('the ferry accepts an explicitly chosen snack even if the other is carried', async () => {
    const s = await open('night-ferry');
    assert.equal(runCommand(s, 'offer snack').status, 'clarify');
    assert.deepEqual(s.getPlayerView().question.choices.map(c => c.id), ['pear', 'bun']);
    act(s, 'take', 'pear');
    assert.equal(s.getPlayerView().question, undefined);
    assert.equal(runCommand(s, 'offer snack to ferryman').status, 'clarify');
    assert.equal(runCommand(s, 'pear').status, 'ok');
    assert.equal(s.inspectWorld().objects.pear.at, 'nowhere');
    assert.equal(s.inspectWorld().objects.bun.at, 'landing');
  });

  test('the complete showtime works without first examining the poster', async () => {
    const s = await open('cat-cinema');
    act(s, 'go', 'up');
    assert.equal(s.execute({ verb: 'enter', literal: '015' }).status, 'blocked');
    assert.equal(s.execute({ verb: 'enter', literal: '0015' }).status, 'ok');
    assert.equal(act(s, 'start', 'projector', 'ended').outcome, 'victory');
  });

  test('dropping the kite after opening the gate leaves the return route playable', async () => {
    const s = await open('kite-line');
    act(s, 'take', 'kite');
    act(s, 'open', 'gate');
    act(s, 'drop', 'kite');
    act(s, 'go', 'south');
    assert.equal(s.inspectWorld().objects.kite.at, 'dunes');
    act(s, 'go', 'north');
    act(s, 'take', 'kite');
    assert.equal(act(s, 'go', 'south', 'ended').outcome, 'victory');
  });

  test('the emergency weight works with a reed under an open hatch', async () => {
    const s = await open('salt-on-the-horn');
    act(s, 'go', 'west');
    act(s, 'take', 'weight');
    act(s, 'go', 'east');
    act(s, 'go', 'north');
    act(s, 'go', 'down');
    act(s, 'take', 'reed');
    act(s, 'go', 'up');
    for (const [noun, target] of [['reed', 'chamber'], ['weight', 'cradle']])
      assert.equal(s.execute({ verb: 'put', noun, preposition: 'in', target }).status, 'ok');
    assert.equal(s.snapshot().state.open, true);
    assert.equal(act(s, 'sound', 'lever', 'ended').outcome, 'victory');
  });

  test('the gap blocks a carried swarm but allows a return to a dropped basket', async () => {
    const s = await open('telling-the-bees');
    act(s, 'go', 'south');
    act(s, 'take', 'basket');
    act(s, 'take', 'balm');
    act(s, 'examine', 'straw-hive');
    act(s, 'go', 'gap');
    act(s, 'lure', 'swarm');
    act(s, 'take', 'swarm');
    act(s, 'drop', 'basket');
    act(s, 'go', 'gap');
    act(s, 'go', 'gap');
    act(s, 'take', 'basket');
    act(s, 'go', 'gap', 'blocked');
    assert.equal(s.inspectWorld().objects.swarm.at, 'in:basket');
  });

  test('the reed stays inside the closed chamber through save and restore', async () => {
    const s = await open('salt-on-the-horn');
    act(s, 'go', 'north');
    act(s, 'go', 'down');
    act(s, 'take', 'reed');
    act(s, 'go', 'up');
    const seat = { verb: 'put', noun: 'reed', preposition: 'in', target: 'chamber' };
    assert.equal(s.execute(seat).status, 'ok');
    act(s, 'close', 'chamber');
    const save = JSON.parse(JSON.stringify(s.snapshot()));
    act(s, 'open', 'chamber');
    act(s, 'take', 'reed');
    act(s, 'go', 'south');
    s.restore(save);
    assert.equal(s.getPlayerView().location.id, 'deck');
    assert.equal(s.inspectWorld().objects.reed.at, 'in:chamber');
    assert.ok(!s.getPlayerView().visibleObjects.some(o => o.id === 'reed'));
    act(s, 'take', 'reed', 'blocked');
    act(s, 'open', 'chamber');
    act(s, 'take', 'reed');
    assert.equal(s.execute(seat).status, 'ok');
    act(s, 'close', 'chamber');
    assert.equal(act(s, 'sound', 'lever', 'ended').outcome, 'victory');
  });

  test('the empty bottle cannot add strength, and the dropped boulder is throwable', async () => {
    const s = await open('toll-bridge');
    act(s, 'take', 'meat');
    act(s, 'feed', 'dog');
    act(s, 'go', 'north');
    act(s, 'take', 'potion');
    act(s, 'drink', 'potion');
    act(s, 'drink', 'potion', 'blocked');
    assert.equal(s.snapshot().state.strength, 2);
    act(s, 'take', 'boulder');
    act(s, 'drop', 'boulder');
    assert.equal(s.execute({ verb: 'throw', noun: 'boulder', preposition: 'at', target: 'troll' }).status, 'ok');
    assert.equal(act(s, 'go', 'north', 'ended').outcome, 'victory');
  });

  test('the seated traveler can reach the token and walk straight to the platform', async () => {
    const s = await open('the-last-tram');
    act(s, 'go', 'sit');
    const view = s.getPlayerView();
    assert.deepEqual(view.exits.map(e => e.id).sort(), ['east', 'stand']);
    assert.deepEqual(view.visibleObjects.map(o => o.id).sort(), ['bench', 'notice', 'token']);
    act(s, 'take', 'token');
    act(s, 'drop', 'token');
    act(s, 'go', 'stand');
    act(s, 'take', 'token');
    act(s, 'go', 'sit');
    act(s, 'go', 'east');
    assert.equal(s.snapshot().locationId, 'platform');
    assert.equal(s.inspectWorld().objects.token.at, 'carried');
  });

  test('spoiled sheets stop at the printed maximum', async () => {
    const s = await open('last-proof');
    for (let i = 0; i < 100; i++) act(s, 'print', 'press', 'blocked');
    assert.equal(s.snapshot().state.spoiled, 99);
  });

  test('the winch keeps turning during a refused third phrase', async () => {
    const s = await open('mouse-matinee');
    act(s, 'go', 'up');
    const play = literal => s.execute({ verb: 'play', literal }).status;
    assert.equal(play('long short short'), 'ok');
    assert.equal(play('short short long'), 'ok');
    assert.equal(s.snapshot().state.lift, 1);
    assert.equal(play('short short long'), 'blocked');
    assert.equal(s.snapshot().state.lift, 2);
  });

  test('inventory is free, but LOOK and an attempted second coat both dry paste', async () => {
    const s = await open('paper-moon');
    act(s, 'paste', 'moon');
    act(s, 'inventory');
    assert.equal(s.snapshot().state.seam, 2);
    act(s, 'look');
    assert.equal(s.snapshot().state.seam, 3);
    act(s, 'paste', 'moon', 'blocked');
    assert.equal(s.snapshot().state.seam, 4);
    act(s, 'hoist', 'moon');
  });

  test('a sword dropped on the path falls beyond reach until the player descends', async () => {
    const s = await open('one-heartbeat');
    act(s, 'take', 'sword');
    act(s, 'go', 'climb');
    act(s, 'drop', 'sword');
    act(s, 'take', 'sword', 'blocked');
    act(s, 'go', 'down');
    act(s, 'take', 'sword');
  });

  test('the ledge and the leap both count looking and failed grabs', async () => {
    const s = await open('one-heartbeat');
    act(s, 'take', 'sword');
    act(s, 'go', 'climb');
    act(s, 'go', 'up');
    const ledge = s.snapshot();
    for (const [verb, noun, status] of [['look', undefined, 'ok'], ['take', 'gold', 'blocked']]) {
      s.restore(ledge);
      act(s, verb, noun, status);
      assert.equal(s.snapshot().state.timeLeft, 1);
      act(s, 'go', 'jump', 'attention');
      act(s, verb, noun, 'ended');
      assert.equal(s.snapshot().outcome, 'defeat');
      assert.equal(s.snapshot().locationId, 'lair');
      assert.equal(s.snapshot().state.caught, true);
    }
    s.restore(ledge);
    act(s, 'go', 'jump', 'attention');
    act(s, 'strike', 'dragon', 'ended');
    assert.equal(s.snapshot().outcome, 'defeat');
    assert.equal(s.snapshot().locationId, 'lair');
    assert.equal(s.snapshot().state.exposed, true);
  });

  test('a deliberately aimed attack from the ground hits armor', async () => {
    const s = await open('one-heartbeat');
    act(s, 'take', 'sword');
    assert.equal(runCommand(s, 'stab the dragon in the eye').outcome, 'defeat');
    assert.equal(s.snapshot().state.exposed, true);
  });

  if (!hollow) return;
  test('unlit travel requires a previously traversed passage, in either direction', async () => {
    const s = await open('the-hollow-that-answers');
    act(s, 'go', 'east', 'blocked');
    act(s, 'light', 'lamp');
    act(s, 'go', 'east', 'blocked');
    act(s, 'take', 'lamp');
    act(s, 'go', 'east');
    act(s, 'go', 'east', 'attention');
    act(s, 'go', 'west');
    act(s, 'extinguish', 'lamp');
    act(s, 'go', 'east', 'attention');
    assert.equal(s.snapshot().locationId, 'roost');
    assert.deepEqual(s.getPlayerView().visibleObjects.map(o => o.id), ['pool-mouth']);
    act(s, 'wait');
    act(s, 'go', 'east', 'blocked');
    assert.equal(s.snapshot().locationId, 'roost');
    act(s, 'go', 'west');
    act(s, 'go', 'west');
    assert.equal(s.snapshot().locationId, 'hut');
  });

  test('the emergency flask adds six units once, and a repeat attempt spends oil', async () => {
    const s = await open('the-hollow-that-answers');
    const oil = s.snapshot().saveVersion >= 2 ? 'lampOil' : 'oil';
    act(s, 'take', 'lamp');
    act(s, 'light', 'lamp');
    act(s, 'go', 'east');
    act(s, 'take', 'flask');
    for (let i = 0; i < 5; i++) act(s, 'wait');
    assert.equal(s.snapshot().state[oil], 12);
    act(s, 'pour', 'flask');
    assert.equal(s.snapshot().state[oil], 17);
    act(s, 'pour', 'flask', 'blocked');
    assert.equal(s.snapshot().state[oil], 16);
  });

})
