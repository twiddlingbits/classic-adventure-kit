import { formatReply, runCommand } from '../src/helpers.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defineGame } from '../src/index.ts'
import { createSession } from '../src/runtime.ts'
import { hollow, loadGame } from './games.ts'

test('movement prepositions resolve visible exit aliases without guessing', () => {
  const game = defineGame({
    id:'movement', title:'Movement', start:'hall', initial:{},
    locations:[
      {id:'hall',name:'Hall',description:'',exits:[
        {id:'east',destinationId:'vault',label:'East to the vault',aliases:['vault']},
        {id:'west',destinationId:'cellar',label:'For the vault'},
        {id:'north',destinationId:'secret',label:'Secret',aliases:['secret'],hidden:true}
      ]},
      {id:'vault',name:'Vault',description:''},
      {id:'cellar',name:'Cellar',description:''},
      {id:'secret',name:'Secret',description:''}
    ],
    register(g) { g.standard() }
  })
  for (const text of ['go to the vault','go toward vault','go towards the vault']) {
    const s = createSession(game); s.start()
    assert.equal(runCommand(s, text).status,'ok',text)
    assert.equal(s.getPlayerView().location.id,'vault',text)
  }
  const exact = createSession(game); exact.start()
  assert.equal(runCommand(exact, 'go for the vault').status,'ok')
  assert.equal(exact.getPlayerView().location.id,'cellar')
  for (const text of ['go for the secret','go to the nowhere']) {
    const s = createSession(game); s.start()
    assert.equal(runCommand(s, text).status,'blocked',text)
    assert.equal(s.getPlayerView().location.id,'hall',text)
    assert.equal(s.getPlayerView().turn,0,text)
  }
})

if (hollow) test('Hollow recognizes the vault destination in both formats and keeps its danger', async () => {
  for (const file of ['game.cak.ts','adventure.cak.json']) {
    const game = await loadGame(hollow,file)
    for (const destination of ['head for the vault','go to the vault']) {
      const s = createSession(game); s.start()
      for (const command of ['take lamp','light lamp','east','east']) runCommand(s, command)
      assert.equal(s.getPlayerView().location.id,'roost')
      const result = runCommand(s, destination)
      assert.equal(result.status,'blocked',destination)
      assert.equal(result.turnsSpent,1,destination)
      assert.match(formatReply(result.parts),/screech/i)
      assert.equal(s.getPlayerView().location.id,'roost')
      s.undo()
      assert.equal(runCommand(s, 'wait').status,'ok')
      assert.equal(runCommand(s, destination).status,'ok',destination)
      assert.equal(s.getPlayerView().location.id,'vault')
    }
  }
})
