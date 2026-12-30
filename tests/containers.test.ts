import test from 'node:test'
import assert from 'node:assert/strict'
import { createSession, defineGame } from '../src/index.ts'

const game=defineGame({
  id:'jewels', title:'Jewels', start:'vault', initial:{open:true},
  rooms:[{id:'vault',name:'Vault',description:'A vault.'}],
  objects:[
    {id:'round',name:'Round gem',portable:true,at:'carried'},
    {id:'square',name:'Square gem',portable:true,at:'carried'},
    {id:'box',name:'Gold box',portable:true,at:'carried'},
    {id:'silver',name:'Silver box',at:'vault'}
  ],
  containers:{box:{capacity:1,open:'open'},silver:{depositOnly:true,accepts:['square']}},
  register(g){g.standard()}
})

test('both choices require explicit answers across resume, with one charge and one undo',()=>{
  const s=createSession(game)
  s.start()
  assert.equal(s.submit('put gem in box').text,'Which gem?')
  s.restore(s.snapshot())
  assert.equal(s.submit('round').text,'Which box?')
  assert.equal(s.getPlayerView().turn,0)
  s.restore(s.snapshot())
  assert.equal(s.submit('gold').status,'ok')
  assert.equal(s.getPlayerView().packed[0].id,'round')
  assert.equal(s.getPlayerView().turn,1)
  assert.equal(s.undo().status,'ok')
  assert.equal(s.getPlayerView().prompt,'Which box?')
  assert.equal(s.submit('silver').status,'blocked')
})
test('capacity, deposit-only and closed containers constrain every access path',()=>{
  const s=createSession(game)
  s.start()
  const put={verb:'put',preposition:'in',target:'box'}
  s.execute({...put,noun:'round'})
  assert.equal(s.execute({...put,noun:'square'}).status,'blocked')
  s.execute({verb:'close',noun:'box'})
  assert.deepEqual(s.getPlayerView().packed,[])
  assert.equal(s.execute({verb:'take',noun:'round'}).status,'blocked')
  s.execute({verb:'open',noun:'box'})
  assert.equal(s.execute({verb:'take',noun:'round'}).status,'ok')
  assert.equal(s.execute({...put,noun:'square',target:'silver'}).status,'ok')
  assert.equal(s.submit('take square').status,'blocked')
  const save=s.snapshot()
  assert.throws(()=>s.restore({...save,saveVersion:99}))
  const invalid=s.snapshot()
  assert.equal(invalid.objects.round,undefined)
  invalid.objects.round={at:'in:silver'}
  assert.throws(()=>s.restore(invalid))
  assert.deepEqual(s.snapshot(),save)
})
