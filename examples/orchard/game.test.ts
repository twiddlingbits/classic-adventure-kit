import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { formatReply, createSession, loadRules, runCommand } from 'classic-adventure-kit'
import game from './game.ts'

test('both the question and the next random text reply survive a save', () => {
  const session = createSession(game,{seed:42})
  session.start()
  for (const command of ['open gate','east','move roof']) runCommand(session, command)
  const result = runCommand(session, 'examine hive')
  assert.equal(result.status,'clarify')
  assert.equal(result.turnsSpent,0)
  const save = session.snapshot()
  const answer = runCommand(session, 'white')
  const waitReply = runCommand(session, 'wait')
  const end = session.snapshot()
  assert.match(formatReply(answer.parts),/steady humming/)
  assert.equal(end.turn,4)
  session.restore(save)
  assert.equal(session.getPlayerView().question?.choices.length,2)
  assert.equal(session.getPlayerView().turn,3)
  assert.deepEqual(runCommand(session, 'white'),answer)
  assert.deepEqual(runCommand(session, 'wait'),waitReply)
  assert.deepEqual(session.snapshot(),end)
})

test('the game is winnable using just player commands', () => {
  const session = createSession(game)
  session.start()
  for (const command of ['unlatch gate','e','lift roof','get key','s','give key','n']) runCommand(session, command)
  assert.equal(runCommand(session, 'fix roof').outcome,'victory')
  session.undo()
  assert.equal(session.getPlayerView().turn,7)
})

function pairedSessions() {
  const source = JSON.parse(readFileSync(new URL('./adventure.json',import.meta.url),'utf8'))
  const sessions = [createSession(game,{seed:42}), createSession(loadRules(source),{seed:42})]
  for (const session of sessions) session.start()
  return sessions
}

test('taking the roof lifts it without carrying it, in either edition', () => {
  for (const s of pairedSessions()) {
    const setup = () => { for (const command of ['open gate','east','examine roof']) runCommand(s, command) }
    setup()
    const lift = runCommand(s, 'lift roof')
    const revealed = s.getPlayerView()
    for (const command of ['take roof','get the roof','tak roo','get it','pick up the lid',null]) {
      s.reset()
      setup()
      const result = command ? runCommand(s, command) : s.execute({verb:'take',noun:'roof'})
      assert.equal(result.status,'ok')
      assert.equal(formatReply(result.parts),formatReply(lift.parts))
      assert.equal(result.turnsSpent,1)
      assert.deepEqual(s.getPlayerView(),revealed)
      assert.equal(runCommand(s, 'take key').status,'ok')
      assert.equal(runCommand(s, 'get roof').status,'blocked')
      assert.deepEqual(s.getPlayerView().inventory.map(o=>o.id),['brass-key'])
    }
  }
})

test('the scrap leaves with the sparrow, and only the key answers to ribbon on return', () => {
  const sessions = pairedSessions()
  for (const s of sessions) {
    for (const input of ['ex fou','x fou']) assert.equal(runCommand(s, input).status,'unknown')
    assert.equal(runCommand(s, 'exa fou').status,'ok')
    assert.match(formatReply(runCommand(s, 'get fou').parts),/block of stone/)
    for (const input of ['open gate','east','lift roof','get key','west']) assert.equal(runCommand(s, input).status,'ok',input)
    assert.match(formatReply(runCommand(s, 'exa rib').parts),/stamped/)
    assert.match(formatReply(runCommand(s, 'get scrap').parts),/flew off/)
    for (const input of ['drop key','get rib']) assert.equal(runCommand(s, input).status,'ok',input)
    for (const input of ['east','go into the shed']) assert.equal(runCommand(s, input).status,'ok',input)
    assert.equal(runCommand(s, 'go shed').status,'blocked')
    assert.equal(runCommand(s, 'give key').status,'ok')
    for (const input of ['go shed','go she','enter shed','walk shed','go into the tool shed']) {
      const result = runCommand(s, input)
      assert.match(formatReply(result.parts),/empty hammer hook/)
      assert.equal(result.turnsSpent,0)
      assert.equal(s.getPlayerView().location?.id,'path')
    }
  }
  assert.deepEqual(sessions[0].getPlayerView(),sessions[1].getPlayerView())
})

test('abbreviations and longer commands produce the same journey in both editions', () => {
  const sessions = pairedSessions()
  for (const line of [
    'exa fou', 'unl gat', 'go through the gate', 'exa hive', 'red', 'get key', 'wait',
    'look under roof', 'take key', 'exa red', 'sou', 'talk to keeper', 'put key in lock', 'north', 'fix white', 'fix roof'
  ]) {
    const [a,b] = sessions.map(s => runCommand(s, line))
    assert.deepEqual(a,b,line)
    const expected = line==='exa hive' ? 'clarify' : line==='fix white' || line==='get key' ? 'blocked' :
      line==='fix roof' ? 'ended' : 'ok'
    assert.equal(a.status,expected,line)
    assert.deepEqual(sessions[0].getPlayerView(),sessions[1].getPlayerView(),line)
  }
  for (const s of sessions) {
    assert.equal(s.getPlayerView().outcome,'victory')
    assert.equal(s.inspectWorld().objects.red.description,'Four bright nail heads gleam in the rain.')
    for (const finish of ['give Mrs Finch the key','give her the key','unl she with key']) {
      for (let i = 0; i < 3; i++) s.undo()
      const result = runCommand(s, finish)
      assert.equal(result.status,'ok',finish)
      assert.ok(!result.outcome)
      assert.equal(runCommand(s, 'north').status,'ok')
      assert.equal(runCommand(s, 'fix roof').outcome,'victory')
    }
  }
})

test('three-letter matching and the two-word cap can be set independently', () => {
  for (const threeLetters of [false,true]) {
    for (const twoWords of [false,true]) {
      const s = createSession({...game,parser:{threeLetters,twoWords}})
      s.start()
      assert.equal(runCommand(s, 'exa fou').status,threeLetters ? 'ok' : 'unknown')
      assert.equal(runCommand(s, 'lift the latch').status,twoWords ? 'unknown' : 'ok')
      assert.equal(runCommand(s, 'x gate').status,'unknown')
      assert.equal(runCommand(s, 'ex gate').status,'unknown')
      assert.equal(runCommand(s, 'read gate').status,'ok')
    }
  }
})
