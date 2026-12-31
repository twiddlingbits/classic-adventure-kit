import { formatReply, runCommand } from '../src/helpers.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { defineGame, loadRules, type Variables } from '../src/index.ts'
import { createSession } from '../src/runtime.ts'

const game=defineGame({
  id:'jewels', title:'Jewels', start:'vault', initial:{open:true},
  locations:[{id:'vault',name:'Vault',description:'A vault.'}],
  objects:[
    {id:'round',name:'Round gem',portable:true,at:'carried'},
    {id:'square',name:'Square gem',portable:true,at:'carried'},
    {id:'box',name:'Gold box',portable:true,at:'carried'},
    {id:'silver',name:'Silver box',at:'vault'}
  ],
  containers:{box:{capacity:1,open:'open'},silver:{depositOnly:true,accepts:['square']}},
  register(g){g.standard()}
})

test('a container can start closed with an item already inside in both formats',()=>{
  const vault = {
    id:'vault', title:'Vault', start:'vault', initial:{open:false},
    locations:game.locations,
    objects:[{id:'box',name:'Gold box',at:'vault'}, {id:'gem',name:'Gem',at:'in:box',portable:true}],
    containers:{box:{open:'open'}}
  }
  const ts = defineGame<Variables>({...vault,register(g){g.standard()}})
  for (const s of [createSession(loadRules(vault)), createSession(ts)]) {
    s.start()
    const save = s.snapshot()
    assert.deepEqual(s.getPlayerView().visibleObjects.map(o=>o.id),['box'])
    assert.equal(s.execute({verb:'take',noun:'gem'}).status,'blocked')
    assert.equal(runCommand(s, 'open box and take gem').status,'unknown')
    assert.deepEqual(s.snapshot(),save)
    assert.equal(runCommand(s, 'open box').status,'ok')
    assert.equal(runCommand(s, 'take gem').status,'ok')
    assert.deepEqual(s.getPlayerView().inventory.map(o=>o.id),['gem'])
    s.restore(save)
    assert.equal(s.inspectWorld().objects.gem.at,'in:box')
    assert.deepEqual(s.getPlayerView().visibleObjects.map(o=>o.id),['box'])
  }
})

test('both choices require explicit answers across resume, with one charge and one undo',()=>{
  const s=createSession(game)
  s.start()
  assert.equal(formatReply(runCommand(s, 'put gem in box').parts),'Which gem?')
  s.restore(s.snapshot())
  assert.equal(formatReply(runCommand(s, 'round').parts),'Which box?')
  assert.equal(s.getPlayerView().turn,0)
  s.restore(s.snapshot())
  assert.equal(runCommand(s, 'gold').status,'ok')
  assert.equal(s.getPlayerView().carriedContents[0].id,'round')
  assert.equal(s.getPlayerView().turn,1)
  assert.equal(s.undo().status,'ok')
  assert.equal(s.getPlayerView().question?.prompt,'Which box?')
  assert.equal(runCommand(s, 'silver').status,'blocked')
})
test('capacity, deposit-only and closed containers constrain every access path',()=>{
  const s=createSession(game)
  s.start()
  const put={verb:'put',preposition:'in',target:'box'}
  s.execute({...put,noun:'round'})
  assert.equal(s.execute({...put,noun:'square'}).status,'blocked')
  s.execute({verb:'close',noun:'box'})
  assert.deepEqual(s.getPlayerView().carriedContents,[])
  assert.equal(s.execute({verb:'take',noun:'round'}).status,'blocked')
  s.execute({verb:'open',noun:'box'})
  assert.equal(s.execute({verb:'take',noun:'round'}).status,'ok')
  assert.equal(s.execute({...put,noun:'square',target:'silver'}).status,'ok')
  assert.equal(runCommand(s, 'take square').status,'blocked')
  const save=s.snapshot()
  assert.throws(()=>s.restore({...save,saveVersion:99}))
  const invalid=s.snapshot()
  assert.equal(invalid.objects.round,undefined)
  invalid.objects.round={at:'in:silver'}
  assert.throws(()=>s.restore(invalid))
  assert.deepEqual(s.snapshot(),save)
})
