import { interpretInput } from './interpret.ts'
import { formatReply, runCommand } from '../src/helpers.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createSession, type GameSession } from '../src/runtime.ts'
import orchard from '../examples/orchard/game.cak.ts'
import { host } from '../cli/host.ts'

// Simulate a session row and a unique (session, request) receipt in one database.
// Every request uses a new engine and only data that survived JSON storage.
function store<Save>(open: () => GameSession<Save>) {
  const first = open()
  first.start()
  let current = JSON.stringify(first.snapshot())
  let revision = 0
  let evaluations = 0
  const history: string[] = []
  const receipts = new Map<string, { input: string; response: string }>()

  function request(id: string, expected: number, input: string, beforeCommit?: () => void) {
    function retry() {
      const previous = receipts.get(id)
      if (previous && previous.input !== input) throw Error('Request ID reused')
      return previous?.response
    }
    const cached = retry()
    if (cached) return cached
    if (expected !== revision) throw Error('Stale request')
    const session = open()
    const before = current
    session.restore(JSON.parse(before))
    evaluations++
    const undo = input === 'undo'
    const move = undo ? undefined : runCommand(session, input)
    const previous = history.at(-1)
    const result = move ?? (previous ? session.restore(JSON.parse(previous)) : session.undo())
    const response = JSON.stringify({revision: expected+1, text:formatReply(result.parts), status:result.status, view:session.getPlayerView()})
    const next = JSON.stringify(session.snapshot())
    beforeCommit?.()

    // One atomic commit, represented by synchronous operations here.
    const winner = retry()
    if (winner) return winner
    if (expected !== revision) throw Error('Stale request')
    if (undo) history.pop()
    else if (move?.createsUndoPoint) history.push(before)
    current = next
    revision++
    receipts.set(id, {input,response})
    return response
  }
  return {request, evaluations: () => evaluations}
}

const replica = () => createSession(orchard, {undoLimit:0, seed:42})

test('fresh replicas retain a question, pronoun, clock, random sequence and line-level undo', () => {
  const {request} = store(replica)
  let n=0
  const run = (line:string) => JSON.parse(request(String(n),n++,line))
  run('open gate')
  run('east')
  assert.equal(run('lift roof').view.turn,3)
  assert.equal(run('examine hive').view.question.choices.length,2)
  assert.match(run('white').text,/steady humming/)
  assert.match(run('examine it').text,/steady humming/)
  const sound = run('wait')
  assert.equal(sound.view.turn,4)
  assert.equal(run('undo').view.turn,3)
  assert.equal(run('wait').text,sound.text)
  run('undo')
  assert.equal(run('undo').view.turn,2)
  assert.equal(run('undo').view.turn,1)
  const initial = run('undo').view
  assert.equal(initial.turn,0)
  assert.equal(initial.location.id,'courtyard')
  assert.deepEqual(initial.inventory,[])
  assert.equal(run('undo').status,'blocked')
  assert.match(run('go gate').text,/can’t go/)
})

test('replicas reject stale writers and return the original response on retry', () => {
  const db = store(replica)
  const first = db.request('a',0,'wait')
  assert.equal(db.request('a',0,'wait'),first)
  assert.equal(db.evaluations(),1)
  assert.throws(() => db.request('a',0,'east'),/reused/)
  assert.throws(() => db.request('b',1,'wait',() => db.request('c',1,'open gate')),/Stale/)
  const attempts = db.evaluations()
  let saved = ''
  const duplicate = db.request('d',2,'wait',()=>{ saved=db.request('d',2,'wait') })
  assert.equal(duplicate,saved)
  assert.equal(db.evaluations()-attempts,2)
  assert.equal(JSON.parse(duplicate).view.turn,3)
  assert.equal(db.request('a',0,'wait'),first)
  assert.equal(JSON.parse(db.request('e',3,'wait')).view.turn,4)
  assert.equal(JSON.parse(store(replica).request('a',0,'wait')).view.turn,1)
})

test('a structured or interpreted input signals a checkpoint even with local history off', async () => {
  const s = replica()
  s.start()
  assert.equal(s.execute({verb:'take',noun:'brass-key'}).createsUndoPoint,false)
  assert.equal(s.executeLine([{verb:'open',noun:'gate'}, {verb:'go',noun:'east'}]).createsUndoPoint,true)
  assert.equal(s.execute({verb:'look'}).createsUndoPoint,false)
  const reply = await interpretInput(s, 'linger',async()=>({verb:'wait'}))
  assert.equal(reply.createsUndoPoint,true)
  assert.equal(s.undo().status,'blocked')
})

test('the shell accepts an adapter with an opaque string save and no TypeScript world fields', () => {
  const s = replica()
  const adapter: GameSession<string> = {
    ...s,
    snapshot: () => JSON.stringify(s.snapshot()),
    restore: data => s.restore(JSON.parse(data))
  }
  const directory = mkdtempSync(join(tmpdir(),'kit-save-'))
  try {
    const shell = host(adapter,directory)
    assert.match(shell.start().text,/shed key/)
    assert.equal(shell.input('save')!.text,'Saved.')
    shell.input('open gate')
    assert.equal(shell.view().turn,1)
    assert.match(shell.input('load')!.text,/Restored/)
    assert.equal(shell.view().turn,0)
  } finally { rmSync(directory,{recursive:true,force:true}) }
})

test('untyped requests cannot switch between command and structured action APIs', async () => {
  const s = replica()
  s.start()
  const before = s.snapshot()
  const actions = JSON.parse('[{"verb":"wait"}]')
  assert.throws(() => runCommand(s, actions), /command string/)
  await assert.rejects(interpretInput(s, actions,async()=>null), /command string/)
  assert.throws(() => s.executeLine(JSON.parse('"wait"')), /array of actions/)
  assert.throws(() => s.executeLine(JSON.parse('[{"verb":"wait"},"wait"]')), /structured action/)
  assert.deepEqual(s.snapshot(),before)
})

test('a database reordering JSON keys cannot change the meaning of a numbered choice', () => {
  const live = replica()
  live.start()
  runCommand(live, 'open gate')
  runCommand(live, 'east')
  const saved = live.snapshot()
  saved.objects = {red:{description:'Soft buzzing.'},white:{description:'A steady humming in the hive.'}}
  saved.locations.orchard = {name:'Bee garden'}
  live.restore(saved)
  saved.locations = Object.fromEntries(Object.entries(saved.locations).reverse())
  const resumed = replica()
  resumed.restore(saved)
  assert.deepEqual(resumed.getPlayerView(),live.getPlayerView())
  assert.deepEqual(runCommand(resumed, 'examine hive'),runCommand(live, 'examine hive'))
  assert.match(formatReply(runCommand(resumed, '1').parts),/steady humming/)
})
