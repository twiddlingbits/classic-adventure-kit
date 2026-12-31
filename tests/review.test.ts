import { interpretInput } from './interpret.ts'
import { formatReply, runCommand } from '../src/helpers.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { defineGame, type World } from '../src/index.ts'
import { createSession } from '../src/runtime.ts'

function play(register: (g: World<{ count: number }>) => void = () => {}) {
  const game = defineGame({
    id: 'review', title: 'Review', start: 'hall', initial: { count: 0 },
    locations: [
      { id: 'hall', name: 'Hall', description: 'Hall', exits: [{ id: 'east', destinationId: 'garden' }] },
      { id: 'garden', name: 'Garden', description: 'Garden' },
      { id: 'cellar', name: 'Cellar', description: 'Cellar' }
    ],
    objects: [
      { id: 'key', name: 'gold key', at: 'hall', portable: true },
      { id: 'silver', name: 'silver key', at: 'hall', portable: true },
      { id: 'secret', name: 'secret key', at: 'hall', hidden: true }
    ],
    register(g){ g.standard(); register(g) }
  })
  const s = createSession(game, { seed: 42 })
  s.start()
  return s
}

test('a leave event that changes the route prevents movement', () => {
  const s = play(g => g.on('leave', () => { g.exits[0].destinationId = 'cellar' }))
  const r = s.executeLine([{verb:'go',noun:'east'},{verb:'wait'}])
  assert.equal(r.status, 'blocked')
  assert.equal(r.turnsSpent, 0)
  assert.equal(s.snapshot().locationId, 'hall')
  assert.equal(s.inspectWorld().locations.hall.exits![0].destinationId, 'cellar')
})

test('an object ID matching the typed noun does not settle ambiguity', () => {
  const s = play()
  assert.equal(runCommand(s, 'take key').status, 'clarify')
  assert.equal(s.getPlayerView().turn, 0)
  assert.equal(runCommand(s, 'gold').status, 'ok')
  assert.equal(s.inspectWorld().objects.key.at, 'carried')
})

test('quoted prepositions and separators both belong to the literal', () => {
  const s = play(g => g.action('chant', a => g.ok(a.literal!), { literal: true }))
  const r = runCommand(s, 'chant "Wait in place THEN run"')
  assert.equal(formatReply(r.parts), 'Wait in place THEN run')
  assert.equal(r.turnsSpent, 1)
})

test('a clarification retains the original literal after saving', () => {
  const s = play(g => g.action('write', a => g.ok(a.literal + ' on ' + a.target), { literal: true }))
  assert.equal(runCommand(s, 'write 0015 on key').status, 'clarify')
  s.restore(s.snapshot())
  const r = runCommand(s, 'silver')
  assert.equal(formatReply(r.parts), '0015 on silver')
  assert.equal(r.turnsSpent, 1)
})

test('a model cannot convert a negation or question into a puzzle answer', async () => {
  for (const text of ["Don't chant 0015", 'What if I chant 0015 today?']) {
    const s = play(g => g.action('chant', () => { g.state.count++; return g.ok() }, { literal: true }))
    const before = s.snapshot()
    await interpretInput(s, text, async () => ({ verb: 'chant', literal: '0015' }))
    assert.deepEqual(s.snapshot(), before, text)
  }
})

test('restore rejects a hidden pending choice without changing the session', () => {
  const s = play()
  const bad = s.snapshot()
  bad.pending = {
    field: 'noun', prompt: 'Which key?', action: { verb: 'take', noun: 'key' },
    choices: [{ id: 'key', name: 'gold key' }, { id: 'secret', name: 'secret key' }]
  }
  runCommand(s, 'wait')
  const before = s.snapshot()
  assert.throws(() => s.restore(bad))
  assert.deepEqual(s.snapshot(), before)
})

test('a malformed exit list cannot replace the game or erase undo history', () => {
  const s = play()
  const bad = s.snapshot()
  Object.assign(bad.locations, { hall: { exits: '' } })
  runCommand(s, 'wait')
  assert.throws(() => s.restore(bad))
  assert.deepEqual(s.snapshot().turn, 1)
  assert.equal(s.undo().status, 'ok')
})

test('a leave event can stop movement and the rest of a line', () => {
  const s = play(g => g.on('leave', () => g.fail('The gate closes.')))
  const r = s.executeLine([{verb:'go',noun:'east'},{verb:'take',noun:'key'}])
  assert.equal(r.status, 'blocked')
  assert.equal(r.turnsSpent, 0)
  assert.equal(s.snapshot().locationId, 'hall')
  assert.equal(s.inspectWorld().objects.key.at, 'hall')
})

test('author variables captured during registration still work after restore', () => {
  const s = play(g => {
    const { state } = g
    g.action('count', () => { state.count++; return g.ok() })
  })
  const before = s.snapshot()
  runCommand(s, 'count')
  assert.equal(s.snapshot().state.count, 1)
  s.restore(before)
  runCommand(s, 'count')
  assert.equal(s.snapshot().state.count, 1)
})
