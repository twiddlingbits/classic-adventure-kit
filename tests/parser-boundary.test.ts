import {Parser} from '../src/parser.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createSession, defineGame, loadRules, type Game} from '../src/index.ts'

const scene = {
  id:'delivery',title:'Delivery',start:'porch',initial:{},
  rooms:[{id:'porch',name:'Porch',description:'Outside.',exits:[{id:'east',to:'hall'}]},
    {id:'hall',name:'Hall',description:'Inside.'}],
  objects:[{id:'parcel',name:'Parcel',at:'hall',portable:true}]
}
const collect = [{verb:'go',noun:'east'},{verb:'take',noun:'parcel'}]
const games: Game<any>[] = [
  defineGame({...scene,register(g) { g.standard() }}),
  loadRules(scene)
]

test('direct actions, Classic commands and a simulated host plan have identical effects', t=>{
  for (const game of games) {
    const make = ()=>createSession(game,{traceActions:true,seed:22})
    const typed=make(), direct=make(), planned=make()
    typed.start()
    direct.start()
    planned.start()
    const classic=typed.submit('east then pick parcel up')
    assert.deepEqual(planned.executeLine(collect),classic)
    assert.deepEqual(planned.snapshot(),typed.snapshot())
    const disabled = ()=>{ throw Error('Structured actions must not parse words') }
    for (const name of ['parse','resolve','verb','split'] as const)
      t.mock.method(Parser.prototype,name,disabled)
    assert.deepEqual(direct.executeLine(collect),classic)
    assert.deepEqual(direct.snapshot(),typed.snapshot())
    assert.equal(direct.execute({verb:'take',noun:'parcel'}).status,'blocked')
    direct.undo()
    assert.equal(direct.getPlayerView().turn,0)
    assert.equal(direct.execute({verb:'take',noun:'parcel'}).status,'blocked')
    t.mock.restoreAll()
  }
})

test('IT stays local, survives restore, and needs an available object',async()=>{
  for (const game of games) {
    const s=createSession(game,{traceActions:true})
    s.start()
    assert.equal(s.submit('pick it up').text,'Which object do you mean?')
    s.submit('east then examine parcel')
    const here=s.snapshot()
    let received=false
    await s.submitWithParser('please help',async (_,info)=>{
      received=true
      assert.ok(!Object.hasOwn(info,'focus'))
      return null
    })
    assert.ok(received)
    for (const noun of ['it','them']) {
      const guess=await s.submitWithParser('please fetch it',async()=>({verb:'take',noun}))
      assert.equal(guess.turnsSpent,0)
      assert.deepEqual(s.snapshot(),here)
    }
    assert.deepEqual(s.submit('pick IT up').action,{verb:'take',noun:'parcel'})
    assert.equal(s.submit('put it down').status,'ok')
    s.restore(here)
    assert.equal(s.submit('pick it up').status,'ok')
    s.reset()
    assert.equal(s.submit('pick it up').text,'Which object do you mean?')
  }
})

test('game definitions cannot supply parser callbacks or sequence tables',()=>{
  const game=defineGame({...scene,register(g){
    assert.equal('phrase' in g,false)
    g.standard()
  }})
  const s=createSession(game)
  s.start()
  assert.equal(s.submit('east when the bell rings').turnsSpent,0)
  assert.equal(s.submit('east, time with bell').turnsSpent,0)
  assert.equal(s.getPlayerView().location.id,'porch')
  assert.throws(()=>loadRules({...scene,phrases:[{input:'collect',action:collect}]}),/phrases/)
  assert.throws(()=>loadRules({...scene,phraseEndings:{}}),/phraseEndings/)
})

test('a comma cannot turn a qualification into a move and a second abbreviated verb',()=>{
  const s=createSession(defineGame({...scene,parser:{threeLetters:true},register(g){g.standard()}}))
  s.start()
  for (const text of ['east, waiting for the bell','east, taking cover under the arch']) {
    assert.equal(s.submit(text).status,'unknown')
    assert.equal(s.getPlayerView().location.id,'porch')
  }
  assert.equal(s.submit('east, wai').results.length,2)
})

test('explicit magic words work after a comma or AND, without guessing a missing word',()=>{
  const s=createSession(defineGame({...scene,register(g){
    g.standard()
    g.action('xyzzy',()=>g.win(),{magic:true})
  }}))
  for (const text of ['look and xyzzy','look, xyzzy','look, say xyzzy']) {
    s.reset()
    assert.equal(s.submit('look, say the magic word').outcome,undefined)
    assert.equal(s.submit(text).outcome,'victory')
  }
})

test('generic grammar uses registered verbs and preserves named tools',()=>{
  const s=createSession(defineGame({...scene,objects:[
    {id:'panel',name:'Control panel',at:'porch'},
    {id:'brush',name:'Brush',at:'porch'}
  ],register(g) {
    g.action('use',()=>g.fail('Use it how?'))
    g.action('scrub',()=>g.ok())
    g.action('push',()=>g.ok())
    g.action('jump',()=>g.ok())
    g.action('switch-on|switch on',()=>g.ok())
  }}),{traceActions:true})
  s.start()
  assert.deepEqual(s.submit('switch the panel on').action,{verb:'switch-on',noun:'panel'})
  assert.deepEqual(s.submit('use brush to scrub the panel').action,
    {verb:'scrub',noun:'panel',preposition:'with',target:'brush'})
  assert.equal(s.submit('use a missing tool to scrub the panel').turnsSpent,0)
  assert.deepEqual(s.submit('give the panel a push').action,{verb:'push',noun:'panel'})
  assert.deepEqual(s.submit('try jumping again').action,{verb:'jump'})
  assert.equal(s.submit('give the panel a twist').turnsSpent,0)
})
