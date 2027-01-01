import { runCommand } from '../src/helpers.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSession } from '../src/runtime.ts'
import moon from '../games/paper-moon/game.cak.ts'
import tram from '../games/the-last-tram/game.cak.ts'
import { walkthrough } from '../cli/walkthrough.ts'

test('the words in the Paper Moon clues work at the prompt',()=>{
  const s=createSession(moon)
  s.start()
  for (const command of ['fix moon','wait','wait','fly moon']) runCommand(s, command)
  assert.equal(runCommand(s, 'tug cord').outcome,'victory')
  s.reset()
  for (const command of ['east','open brass shutter','turn focus ring','turn wheel','west']) runCommand(s, command)
  assert.equal(runCommand(s, 'tug cord').outcome,'victory')
})

test('tram accepts the short bench command and the description of the fare slot',()=>{
  const s=createSession(tram)
  s.start()
  for (const command of ['sit on bench','take token','east','insert token into brass slot','ring bell','ring bell']) runCommand(s, command)
  assert.equal(runCommand(s, 'get on tram').outcome,'victory')
})

test('walkthrough assertions can catch hidden clues and missing public clues',()=>{
  const action={verb:'examine',noun:'sheet'}
  for (const expect of [{textExcludes:'Wait for clear paste'}, {textContains:['paste','elephant']}, {textContains:[]}])
    assert.throws(()=>walkthrough(moon,{name:'test',steps:[{action,expect}]}),/Step 1/)
})
