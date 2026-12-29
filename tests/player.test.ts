import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSession } from '../src/index.ts'
import moon from '../games/paper-moon/game.ts'
import tram from '../games/the-last-tram/game.ts'
import { walkthrough } from '../cli/walkthrough.ts'

test('the words in the Paper Moon clues work at the prompt',()=>{
  const s=createSession(moon)
  s.start()
  assert.equal(s.submit('fix moon then wait twice then fly moon then tug cord').outcome,'victory')
  s.reset()
  assert.equal(s.submit('east then open brass shutter then turn focus ring then turn wheel then west then tug cord').outcome,'victory')
})

test('tram accepts the short bench command and the description of the fare slot',()=>{
  const s=createSession(tram)
  s.start()
  assert.equal(s.submit('sit on bench then take token then east then insert token into brass slot then ring bell twice then get on tram').outcome,'victory')
})

test('walkthrough assertions can catch hidden clues and missing public clues',()=>{
  const action={verb:'examine',noun:'sheet'}
  for (const expect of [{textExcludes:'Wait for clear paste'}, {textContains:['paste','elephant']}, {textContains:[]}])
    assert.throws(()=>walkthrough(moon,{name:'test',steps:[{action,expect}]}),/Step 1/)
})

