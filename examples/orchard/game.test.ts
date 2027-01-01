import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadRules } from 'classic-adventure-kit'
import { createSession } from 'classic-adventure-kit/engine'
import { formatReply, runCommand } from 'classic-adventure-kit/helpers'
import game from './game.cak.ts'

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
  const source = JSON.parse(readFileSync(new URL('./adventure.cak.json',import.meta.url),'utf8'))
  const sessions = [createSession(game,{seed:42}), createSession(loadRules(source),{seed:42})]
  for (const session of sessions) session.start()
  return sessions
}

test('one gate works from either side, even after a visit to the shed', () => {
  for (const s of pairedSessions()) {
    const play = (input: string) => runCommand(s, input)
    const exits = () => s.getPlayerView().exits.map(exit => exit.id)
    assert.equal(play('close gate').turnsSpent, 0)
    play('examine sparrow')
    play('open gate')
    assert.equal(play('close gate').turnsSpent, 1)
    assert.deepEqual(exits(), [])
    assert.match(s.getPlayerView().location!.description, /Ripples.*bars the way/)
    assert.notEqual(play('east').status, 'ok')
    play('open latch')
    play('east')
    assert.match(formatReply(play('examine gate').parts), /latch is up/)
    assert.equal(play('shut gate').status, 'ok')
    assert.deepEqual(exits(), ['south'])
    const closed = JSON.stringify(s.snapshot())
    assert.notEqual(play('west').status, 'ok')
    assert.equal(play('open gate').status, 'ok')
    s.undo()
    assert.deepEqual(exits(), ['south'])
    assert.equal(play('open gate').status, 'ok')
    s.restore(JSON.parse(closed))
    assert.deepEqual(exits(), ['south'])
    assert.match(formatReply(play('examine gate').parts), /holds the gate shut/)
    for (const line of ['lift roof', 'get key', 'south', 'give key', 'north']) {
      assert.equal(play(line).status, 'ok', line)
    }
    assert.deepEqual(exits(), ['south'])
    assert.equal(play('unlatch gate').status, 'ok')
    assert.match(s.getPlayerView().location!.description, /Mrs Finch holds/)
    assert.deepEqual(exits(), ['west', 'south'])
    assert.equal(play('west').status, 'ok')
    assert.match(s.getPlayerView().location!.description, /Ripples.*stands open/)
    assert.equal(play('close gate').status, 'ok')
    assert.deepEqual(exits(), [])
  }
})

test('returning to the orchard updates a gate saved on the courtyard side', () => {
  for (const s of pairedSessions()) {
    for (const line of ['open gate', 'east']) runCommand(s, line)
    const saved = JSON.parse(JSON.stringify(s.snapshot()))
    delete saved.objects.gate.at
    saved.objects.gate.description = 'The latch is up. The way east is clear.'
    for (const route of [['west', 'east'], ['south', 'north']]) {
      s.restore(structuredClone(saved))
      for (const line of route) assert.equal(runCommand(s, line).status, 'ok')
      assert.equal(formatReply(runCommand(s, 'examine gate').parts), 'The latch is up. The gate stands open.')
      assert.equal(runCommand(s, 'close gate').status, 'ok')
    }
  }
})

test('working with Mrs Finch requires a hammer and the damaged roof', () => {
  for (const s of pairedSessions()) {
    for (const line of ['open gate', 'east', 'lift roof', 'grab key', 'south', 'give key', 'drop hammer', 'north']) {
      assert.equal(runCommand(s,line).status, 'ok', line)
    }
    const missing = runCommand(s,'fix roof with finch')
    assert.equal(missing.status, 'blocked')
    assert.match(formatReply(missing.parts), /need the hammer/)
    for (const line of ['south','get hammer','north']) runCommand(s,line)
    for (const line of ['fix white hive with finch','fix roof with tree','fix roof on finch']) {
      assert.equal(runCommand(s,line).status, 'blocked', line)
    }
    const win = runCommand(s,'repair roof with mrs finch')
    assert.equal(win.outcome,'victory')
    assert.equal(win.turnsSpent,1)
    s.undo()
    assert.equal(runCommand(s,'fix roof with hammer').outcome,'victory')
  }
})

test('the courtyard keeps the gate and fountain independent in either order', () => {
  for (const gateFirst of [false,true]) {
    const sessions = pairedSessions()
    for (const s of sessions) {
      const room = () => s.getPlayerView().location.description
      const initial = room()
      assert.match(initial,/sparrow.*red ribbon.*bars the way/)
      if (gateFirst) {
        runCommand(s,'open gate')
        assert.match(room(),/sparrow.*red ribbon.*stands open/)
      }
      const before = room()
      const flight = runCommand(s,'examine fountain').parts
      assert.equal(flight.length,2)
      assert.ok(flight[0].type==='text' && flight[1].type==='text')
      assert.doesNotMatch(flight[0].text,/ribbon/)
      assert.match(flight[1].text,/snatches.*red ribbon.*hives.*frayed/)
      assert.match(room(),gateFirst ? /Ripples.*stands open/ : /Ripples.*bars the way/)
      assert.doesNotMatch(room(),/sparrow|ribbon/)
      s.undo()
      assert.equal(room(),before)
      runCommand(s,'examine fountain')
      if (!gateFirst) runCommand(s,'open gate')
      assert.match(room(),/Ripples.*stands open/)
      const after = room()
      runCommand(s,'e')
      for (const line of ['w','look']) {
        const {parts} = runCommand(s,line)
        assert.equal(parts.length,1)
        assert.ok(parts[0].type==='location')
        assert.equal(parts[0].source,line==='w' ? 'automatic' : 'reply')
        assert.equal(parts[0].location.description,after)
        assert.equal(room(),after)
      }
    }
    assert.deepEqual(sessions[0].getPlayerView(),sessions[1].getPlayerView())
  }
})

test('showing the key leaves it available for GIVE IT, and undo hides the shed tools again', () => {
  for (const s of pairedSessions()) {
    for (const line of ['open gate','east','lift roof','get key','south']) runCommand(s,line)
    const before = s.getPlayerView()
    const show = runCommand(s,'show key')
    assert.equal(show.turnsSpent,0)
    assert.match(formatReply(show.parts),/my key/)
    assert.deepEqual(s.getPlayerView(),before)
    assert.match(formatReply(runCommand(s,'give it').parts),/unlocks the shed/)
    assert.ok(s.getPlayerView().visibleObjects.some(o=>o.id==='rack'))
    s.undo()
    assert.deepEqual(s.getPlayerView(),before)
  }
})

test('earlier open-shed saves reveal tools on a visit or inspection, never on inventory', () => {
  for (const s of pairedSessions()) {
    for (const line of ['open gate','east','lift roof','get key','south','unlock shed']) runCommand(s,line)
    const saved = JSON.parse(JSON.stringify(s.snapshot()))
    delete saved.objects.rack
    for (const visit of [['examine shed'],['peek inside'],['north','south']]) {
      s.restore(structuredClone(saved))
      const before = s.snapshot()
      runCommand(s,'inventory')
      assert.deepEqual(s.snapshot(),before)
      for (const line of visit) runCommand(s,line)
      assert.match(formatReply(runCommand(s,'examine spade').parts),/Rakes and spades/)
    }
  }
})

test('searching the tree after a snack never supplies another pear', () => {
  for (const s of pairedSessions()) {
    for (const line of ['open gate','east','eat pear']) runCommand(s,line)
    const reply = runCommand(s,'look under tree')
    assert.match(formatReply(reply.parts),/beetle/)
    assert.equal(reply.turnsSpent,0)
    assert.equal(runCommand(s,'take pear').status,'blocked')
  }
})

test('Mrs Finch calls once and the work still to do stays in the orchard', () => {
  for (const s of pairedSessions()) {
    for (const line of ['open gate','east','lift roof','get key','south']) runCommand(s,line)
    const call = runCommand(s,'give key').parts.at(-1)
    assert.ok(call?.type==='text')
    assert.match(call.text,/hammer.*Quickly/)
    assert.doesNotMatch(s.getPlayerView().location.description,/Finch|padlocked/)
    for (const line of ['north','look','south','north']) {
      const {parts} = runCommand(s,line)
      assert.equal(parts.length,1)
      assert.ok(parts[0].type==='location')
      const {description} = parts[0].location
      assert.doesNotMatch(description,/Quickly|hands you a hammer/)
      if (line !== 'south') assert.match(description,/holds the roof.*nail in each corner/)
    }
    assert.equal(runCommand(s,'fix roof').outcome,'victory')
  }
})

test('both lids are in scope and the white lid never reveals the key', () => {
  for (const s of pairedSessions()) {
    for (const command of ['open gate','east','exa white','exa redd']) runCommand(s,command)
    const closed = s.getPlayerView()
    const question = runCommand(s,'open lid')
    assert.equal(question.status,'clarify')
    assert.equal(question.turnsSpent,0)
    assert.deepEqual(s.getPlayerView().question?.choices.map(o=>o.id),['white','roof'])
    const pending = JSON.stringify(s.snapshot())
    for (const answer of ['white','white lid','1']) {
      s.restore(JSON.parse(pending))
      const refusal = runCommand(s,answer)
      assert.equal(refusal.status,'blocked')
      assert.match(formatReply(refusal.parts),/straps hold.*bees/)
      assert.deepEqual(s.getPlayerView(),closed)
    }
    for (const answer of ['fallen','roof','red lid','2']) {
      s.restore(JSON.parse(pending))
      const lift = runCommand(s,answer)
      assert.equal(lift.turnsSpent,1)
      assert.match(formatReply(lift.parts),/brass key/)
      assert.ok(s.getPlayerView().visibleObjects.some(o=>o.id==='brass-key'))
    }
  }
})

test('taking the roof lifts it without carrying it, in either edition', () => {
  for (const s of pairedSessions()) {
    const setup = () => { for (const command of ['open gate','east','examine roof']) runCommand(s, command) }
    setup()
    const lift = runCommand(s, 'lift roof')
    const revealed = s.getPlayerView()
    for (const command of ['take roof','get the roof','tak roo','get it','pick up the fallen lid',null]) {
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
    assert.equal(s.getPlayerView().location.id,'path')
  }
  assert.deepEqual(sessions[0].getPlayerView(),sessions[1].getPlayerView())
})

test('the shed is a destination from the orchard and an object on the path', () => {
  for (const s of pairedSessions()) {
    for (const input of ['open gate','east','lift roof','take key']) runCommand(s,input)
    for (const travel of ['go shed','go she','enter the shed','walk shed','go into the tool shed']) {
      assert.equal(runCommand(s,travel).status,'ok',travel)
      assert.equal(s.getPlayerView().location.id,'path')
      assert.equal(runCommand(s,'north').status,'ok')
    }
    runCommand(s,'south to the shed')
    for (const open of [false,true]) {
      if (open) assert.equal(runCommand(s,'give key').status,'ok')
      const path = s.getPlayerView()
      assert.deepEqual(path.exits,[{id:'north',label:'North to the hives'}])
      for (const input of ['inside','in','look inside shed','inspect shed','peek','peek inside','peek in shed','peek into the shed']) {
        const result = runCommand(s,input)
        assert.match(formatReply(result.parts),open ? /empty hammer hook/ : /locked/,input)
        assert.equal(result.turnsSpent,0)
        assert.deepEqual(s.getPlayerView(),path)
      }
      const move = runCommand(s,'go inside')
      assert.equal(move.status,'blocked')
      assert.equal(move.turnsSpent,0)
    }
    assert.equal(runCommand(s,'north to the hives').status,'ok')
    assert.equal(runCommand(s,'fix roof').outcome,'victory')
  }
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
