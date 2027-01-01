import { runCommand } from '../src/helpers.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { defineGame } from '../src/index.ts'
import { createSession } from '../src/runtime.ts'
import orchard from '../examples/orchard/game.cak.ts'

const game = defineGame({
  id:'harbor', title:'Harbor', start:'pier', initial:{high:false},
  locations:[
    {id:'pier',name:'Pier',description:'Cold.',exits:[{id:'east',destinationId:'bay',aliases:['e']}]},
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
  assert.equal(s.snapshot().version,3)
  assert.deepEqual(s.snapshot().objects,{})
  assert.deepEqual(s.snapshot().locations,{})
  runCommand(s, 'take bell')
  assert.deepEqual(s.snapshot().objects,{bell:{at:'carried'}})
  runCommand(s, 'drop bell')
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
  runCommand(s, 'tide')
  const save=s.snapshot()
  assert.deepEqual(save.objects,{
    bell:{aliases:['gong','chime'],description:null},constructor:{name:'Shipwright'}
  })
  assert.deepEqual(save.locations,{pier:{exits:[{id:'east',destinationId:'bay',aliases:['e','out'],hidden:true}]}})
  const altered=s.inspectWorld()
  assert.throws(()=>runCommand(s, 'fail'),/Interrupted/)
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
  assert.deepEqual(game.locations[0].exits![0].aliases,['e'])
})

test('a version 1 save resumes a pending question and is subsequently written compactly',()=>{
  const s=createSession(orchard,{seed:3})
  s.start()
  for(const cmd of ['open gate','east','lift roof','examine hive']) runCommand(s, cmd)
  const previous = s.inspectWorld()
  assert.equal(previous.version,1)
  previous.objects=Object.fromEntries(Object.entries(previous.objects).reverse())
  const next=createSession(orchard)
  next.restore(previous)
  assert.deepEqual(s.snapshot(),next.snapshot())
  assert.deepEqual(runCommand(next, '1'),runCommand(s, '1'))
  assert.deepEqual(runCommand(next, 'wait'),runCommand(s, 'wait'))
  assert.deepEqual(next.inspectWorld(),s.inspectWorld())
})

test('unknown changes and invalid required fields cannot replace the live game or undo history',()=>{
  const s=createSession(game)
  s.start()
  runCommand(s, 'take bell')
  const saved=s.snapshot()
  for (const bad of [
    {locations:{unknown:{name:'Lost'}}}, {objects:{bell:{name:null}}},
    {locations:{pier:{id:'bay'}}}, {objects:{none:{at:'pier'}}},
    {objects:{bell:{at:'missing'}}}, {locations:{pier:{exits:[{id:'e',destinationId:'void'}]}}},
    {objects:{bell:{unexpected:3}}}, {locations:[]}, {version:17}, {saveVersion:99}
  ]) assert.throws(()=>s.restore(JSON.parse(JSON.stringify({...saved,...bad}))))
  assert.deepEqual(s.snapshot(),saved)
  s.undo()
  assert.equal(s.getPlayerView().turn,0)
})

test('a compact v2 save upgrades changed exit destinations and labels without modifying the input',()=>{
  const s=createSession(game)
  s.start()
  const {locationId,locations,...other}=s.snapshot()
  const old = {...other,version:2,room:locationId,
    rooms:{pier:{exits:[{id:'east',name:'East along the quay',to:'bay',aliases:['e']}]}}}
  const original = structuredClone(old)
  s.restore(JSON.parse(JSON.stringify(old)))
  assert.deepEqual(s.getPlayerView().exits,[{id:'east',label:'East along the quay'}])
  assert.equal(s.snapshot().version,3)
  assert.equal(s.snapshot().locations.pier.exits![0].destinationId,'bay')
  s.restore(old as unknown as ReturnType<typeof s.snapshot>)
  assert.deepEqual(old,original)
  runCommand(s, 'east')
  assert.equal(s.getPlayerView().location.id,'bay')
})
