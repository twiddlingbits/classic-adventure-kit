import test from 'node:test'
import assert from 'node:assert/strict'
import { createSession, defineGame } from '../src/index.ts'
import orchard from '../examples/orchard/game.ts'

const game = defineGame({
  id:'harbor', title:'Harbor', start:'pier', initial:{high:false},
  rooms:[
    {id:'pier',name:'Pier',description:'Cold.',exits:[{id:'east',to:'bay',aliases:['e']}]},
    {id:'bay',name:'Bay',description:'At sea.'}
  ],
  objects:[
    {id:'bell',name:'Bell',at:'pier',portable:true,aliases:['gong'],description:'Brass.'},
    {id:'constructor',name:'Boat builder',at:'bay'}
  ],
  register(g) {
    g.standard()
    g.action('tide',()=>{
      g.state.high=true
      const exit=g.exits[0]
      exit.hidden=true
      exit.aliases!.push('out')
      g.objects.bell.aliases!.push('chime')
      delete g.objects.bell.description
      g.objects['constructor'].name = 'Shipwright'
      return g.ok()
    })
    g.action('fail',()=>{
      g.location.exits!.length=0
      g.objects.bell.aliases!.push('wrong')
      throw Error('Interrupted')
    })
  }
})

test('a save omits default entities and drops a change as soon as it is reversed',()=>{
  const s=createSession(game)
  s.start()
  assert.equal(s.snapshot().version,2)
  assert.deepEqual(s.snapshot().objects,{})
  assert.deepEqual(s.snapshot().rooms,{})
  s.submit('take bell')
  assert.deepEqual(s.snapshot().objects,{bell:{at:'carried'}})
  s.submit('drop bell')
  assert.deepEqual(s.snapshot().objects,{})
  s.undo()
  assert.deepEqual(s.getPlayerView().inventory.map(o=>o.id),['bell'])
  s.undo()
  assert.deepEqual(s.snapshot().objects,{})
})

test('nested changes and field removals survive JSON, rollback and undo without leaking',()=>{
  const s=createSession(game)
  s.start()
  const fresh=s.inspectWorld()
  s.submit('tide')
  const save=s.snapshot()
  assert.deepEqual(save.objects,{
    bell:{aliases:['gong','chime'],description:null},constructor:{name:'Shipwright'}
  })
  assert.deepEqual(save.rooms,{pier:{exits:[{id:'east',to:'bay',aliases:['e','out'],hidden:true}]}})
  const altered=s.inspectWorld()
  assert.throws(()=>s.submit('fail'),/Interrupted/)
  assert.deepEqual(s.inspectWorld(),altered)
  s.undo()
  assert.deepEqual(s.inspectWorld(),fresh)
  const copy=createSession(game)
  copy.restore(JSON.parse(JSON.stringify(save)))
  assert.deepEqual(copy.inspectWorld(),altered)
  save.objects.bell.aliases!.push('mutated')
  assert.deepEqual(copy.inspectWorld(),altered)
  copy.reset()
  assert.deepEqual(copy.getPlayerView(),s.getPlayerView())
  assert.deepEqual(game.objects![0].aliases,['gong'])
  assert.deepEqual(game.rooms[0].exits![0].aliases,['e'])
})

test('a version 1 save resumes a pending question and is subsequently written compactly',()=>{
  const s=createSession(orchard,{seed:3})
  s.start()
  for(const cmd of ['open gate','east','lift roof','examine hive']) s.submit(cmd)
  const previous = s.inspectWorld()
  assert.equal(previous.version,1)
  previous.objects=Object.fromEntries(Object.entries(previous.objects).reverse())
  const next=createSession(orchard)
  next.restore(previous)
  assert.deepEqual(s.snapshot(),next.snapshot())
  assert.deepEqual(next.submit('1'),s.submit('1'))
  assert.deepEqual(next.submit('wait'),s.submit('wait'))
  assert.deepEqual(next.inspectWorld(),s.inspectWorld())
})

test('unknown changes and invalid required fields cannot replace the live game or undo history',()=>{
  const s=createSession(game)
  s.start()
  s.submit('take bell')
  const saved=s.snapshot()
  for (const bad of [
    {rooms:{unknown:{name:'Lost'}}}, {objects:{bell:{name:null}}},
    {rooms:{pier:{id:'bay'}}}, {objects:{none:{at:'pier'}}},
    {objects:{bell:{at:'missing'}}}, {rooms:{pier:{exits:[{id:'e',to:'void'}]}}},
    {objects:{bell:{unexpected:3}}}, {rooms:[]}, {version:17}, {saveVersion:99}
  ]) assert.throws(()=>s.restore(JSON.parse(JSON.stringify({...saved,...bad}))))
  assert.deepEqual(s.snapshot(),saved)
  s.undo()
  assert.equal(s.getPlayerView().turn,0)
})
