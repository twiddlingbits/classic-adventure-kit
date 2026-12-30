import test from 'node:test'
import assert from 'node:assert/strict'
import { createSession } from 'classic-adventure-kit'
import game from './game.ts'

test('both the question and the next random text reply survive a save', () => {
  const session = createSession(game,{seed:42})
  session.start()
  const result = session.submit('open gate then take key then east then examine hive then south')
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
  assert.equal(session.submit('unlatch gate, get key then e then s').outcome,'victory')
  session.undo()
  assert.equal(session.getPlayerView().turn,0)
})
