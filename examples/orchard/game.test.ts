import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createSession, loadRules } from 'classic-adventure-kit'
import game from './game.ts'

test('both the question and the next random text reply survive a save', () => {
  const session = createSession(game,{seed:42})
  session.start()
  for (const command of ['open gate','east','move roof']) session.submit(command)
  const result = session.submit('examine hive')
  assert.equal(result.status,'clarify')
  assert.equal(result.turnsSpent,0)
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
  for (const command of ['unlatch gate','e','lift roof','get key','s','give key','n']) session.submit(command)
  assert.equal(session.submit('fix roof').outcome,'victory')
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
    const setup = () => { for (const command of ['open gate','east','examine roof']) s.submit(command) }
    setup()
    const lift = s.submit('lift roof')
    const revealed = s.getPlayerView()
    for (const command of ['take roof','get the roof','tak roo','get it','pick up the lid',null]) {
      s.reset()
      setup()
      const result = command ? s.submit(command) : s.execute({verb:'take',noun:'roof'})
      assert.equal(result.status,'ok')
      assert.equal(result.text,lift.text)
      assert.equal(result.turnsSpent,1)
      assert.deepEqual(s.getPlayerView(),revealed)
      assert.equal(s.submit('take key').status,'ok')
      assert.equal(s.submit('get roof').status,'blocked')
      assert.deepEqual(s.getPlayerView().inventory.map(o=>o.id),['brass-key'])
    }
  }
})

test('the scrap leaves with the sparrow, and only the key answers to ribbon on return', () => {
  const sessions = pairedSessions()
  for (const s of sessions) {
    for (const input of ['ex fou','x fou']) assert.equal(s.submit(input).status,'unknown')
    assert.equal(s.submit('exa fou').status,'ok')
    assert.match(s.submit('get fou').text,/block of stone/)
    for (const input of ['open gate','east','lift roof','get key','west']) assert.equal(s.submit(input).status,'ok',input)
    assert.match(s.submit('exa rib').text,/stamped/)
    assert.match(s.submit('get scrap').text,/flew off/)
    for (const input of ['drop key','get rib']) assert.equal(s.submit(input).status,'ok',input)
    for (const input of ['east','go into the shed']) assert.equal(s.submit(input).status,'ok',input)
    assert.equal(s.submit('go shed').status,'blocked')
    assert.equal(s.submit('give key').status,'ok')
    for (const input of ['go shed','go she','enter shed','walk shed','go into the tool shed']) {
      const result = s.submit(input)
      assert.match(result.text,/empty hammer hook/)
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
    const [a,b] = sessions.map(s => s.submit(line))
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
      assert.equal(s.submit('x gate').status,'unknown')
      assert.equal(s.submit('ex gate').status,'unknown')
      assert.equal(s.submit('read gate').status,'ok')
    }
  }
})
