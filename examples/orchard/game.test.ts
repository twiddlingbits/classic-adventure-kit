import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createSession, loadRules } from 'classic-adventure-kit'
import game from './game.ts'

test('both the question and the next random text reply survive a save', () => {
  const session = createSession(game,{seed:42})
  session.start()
  const result = session.submit('open gate then east then move roof then examine hive then south')
  assert.equal(result.status,'clarify')
  assert.equal(result.turnsSpent,3)
  const save = session.snapshot()
  const answer = session.submit('white')
  const waitReply = session.submit('wait')
  const end = session.snapshot()
  assert.match(answer.text,/steady humming/)
  assert.equal(end.turn,4)
  session.restore(save)
  assert.equal(session.getPlayerView().choices.length,2)
  assert.equal(session.getPlayerView().turn,3)
  assert.deepEqual(session.submit('white'),answer)
  assert.deepEqual(session.submit('wait'),waitReply)
  assert.deepEqual(session.snapshot(),end)
})

test('the game is winnable using just player commands', () => {
  const session = createSession(game)
  session.start()
  assert.equal(session.submit('unlatch gate, e then lift roof then get key then s then give key then n then fix roof').outcome,'victory')
  session.undo()
  assert.equal(session.getPlayerView().turn,0)
})

test('abbreviations and longer commands produce the same journey in both editions', () => {
  const source = JSON.parse(readFileSync(new URL('./adventure.json',import.meta.url),'utf8'))
  const sessions = [createSession(game,{seed:42}), createSession(loadRules(source),{seed:42})]
  for (const session of sessions) session.start()
  for (const line of [
    'exa fou', 'unl gat', 'go through the gate', 'exa hive', 'red', 'wait',
    'look under roof', 'get key', 'x red', 'sou', 'talk to keeper', 'put key in lock', 'north', 'fix white', 'fix roof'
  ]) {
    const [a,b] = sessions.map(s => s.submit(line))
    assert.deepEqual(a,b,line)
    assert.equal(a.status, line==='exa hive' ? 'clarify' : line==='fix white' ? 'blocked' : line==='fix roof' ? 'ended' : 'ok',line)
    assert.deepEqual(sessions[0].getPlayerView(),sessions[1].getPlayerView(),line)
  }
  for (const s of sessions) {
    assert.equal(s.getPlayerView().outcome,'victory')
    assert.equal(s.inspectWorld().objects.red.description,'Four bright nail heads gleam in the rain.')
    for (const finish of ['give Mrs Finch the key','give her the key','unl she with key']) {
      for (let i = 0; i < 3; i++) s.undo()
      const result = s.submit(finish)
      assert.equal(result.status,'ok',finish)
      assert.ok(!result.outcome)
      assert.equal(s.submit('north').status,'ok')
      assert.equal(s.submit('fix roof').outcome,'victory')
    }
  }
})

test('three-letter matching and the two-word cap can be set independently', () => {
  for (const threeLetters of [false,true]) {
    for (const twoWords of [false,true]) {
      const s = createSession({...game,parser:{threeLetters,twoWords}})
      s.start()
      assert.equal(s.submit('exa fou').status,threeLetters ? 'ok' : 'unknown')
      assert.equal(s.submit('lift the latch').status,twoWords ? 'unknown' : 'ok')
      assert.equal(s.submit('x gate').status,'ok')
    }
  }
})
