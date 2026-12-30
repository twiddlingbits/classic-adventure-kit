import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createSession, defineGame, loadRules } from '../src/index.ts'
import hollow from '../games/the-hollow-that-answers/game.ts'

test('movement prepositions resolve visible exit aliases without guessing', () => {
  const game = defineGame({
    id:'movement', title:'Movement', start:'hall', initial:{},
    rooms:[
      {id:'hall',name:'Hall',description:'',exits:[
        {id:'east',to:'vault',name:'East to the vault',aliases:['vault']},
        {id:'west',to:'cellar',name:'For the vault'},
        {id:'north',to:'secret',name:'Secret',aliases:['secret'],hidden:true}
      ]},
      {id:'vault',name:'Vault',description:''},
      {id:'cellar',name:'Cellar',description:''},
      {id:'secret',name:'Secret',description:''}
    ],
    register(g) { g.standard() }
  })
  for (const text of ['go to the vault','go toward vault','go towards the vault']) {
    const s = createSession(game); s.start()
    assert.equal(s.submit(text).status,'ok',text)
    assert.equal(s.getPlayerView().location.id,'vault',text)
  }
  const exact = createSession(game); exact.start()
  assert.equal(exact.submit('go for the vault').status,'ok')
  assert.equal(exact.getPlayerView().location.id,'cellar')
  for (const text of ['go for the secret','go to the nowhere']) {
    const s = createSession(game); s.start()
    assert.equal(s.submit(text).status,'blocked',text)
    assert.equal(s.getPlayerView().location.id,'hall',text)
    assert.equal(s.getPlayerView().turn,0,text)
  }
})

test('Hollow recognizes the vault destination in both formats and keeps its danger', () => {
  const json = loadRules(JSON.parse(readFileSync('games/the-hollow-that-answers/adventure.json','utf8')))
  for (const make of [() => createSession(hollow), () => createSession(json)]) {
    for (const destination of ['head for the vault','go to the vault']) {
      const s = make(); s.start()
      for (const command of ['take lamp','light lamp','east','east']) s.submit(command)
      assert.equal(s.getPlayerView().location.id,'roost')
      const result = s.submit(destination)
      assert.equal(result.status,'blocked',destination)
      assert.equal(result.turnsSpent,1,destination)
      assert.match(result.text,/screech/i)
      assert.equal(s.getPlayerView().location.id,'roost')
      s.undo()
      assert.equal(s.submit('wait').status,'ok')
      assert.equal(s.submit(destination).status,'ok',destination)
      assert.equal(s.getPlayerView().location.id,'vault')
    }
  }
})
