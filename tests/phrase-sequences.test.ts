import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createSession, defineGame, loadRules} from '../src/index.ts'

const scene = {
  id:'delivery',title:'Delivery',start:'porch',initial:{},
  rooms:[{id:'porch',name:'Porch',description:'Outside.',exits:[{id:'east',to:'hall'}]},
    {id:'hall',name:'Hall',description:'Inside.'}],
  objects:[{id:'parcel',name:'Parcel',at:'hall',portable:true}]
}
const collect = [{verb:'go',noun:'east'},{verb:'take',noun:'parcel'}]
const sessions = [
  () => createSession(defineGame({...scene, register(g) {
    g.standard()
    g.phrase(/^collect, please$/i,()=>collect,{allowComma:true})
    g.phrase(/^grab (.+)$/i,m=>({verb:'take',noun:m[1]}))
  }})),
  () => createSession(loadRules({...scene,phraseEndings:{polite:[', please']},phrases:[
    {input:'collect',ending:'polite',action:collect},
    {input:'grab parcel',action:{verb:'take',noun:'parcel'}}
  ]}))
]

test('a declared comma phrase resolves each step on arrival and undoes as one line',async()=>{
  for(const makeSession of sessions){
    const s=makeSession(); s.start()
    let calls=0
    const result=await s.submitWithParser('COLLECT,please THEN DROP IT',async()=>{calls++;return null})
    assert.equal(calls,0)
    assert.deepEqual(result.results.map(r=>r.status),['ok','ok','ok'])
    assert.equal(s.getPlayerView().location.id,'hall')
    assert.equal(s.getPlayerView().objects[0].id,'parcel')
    s.undo()
    assert.equal(s.getPlayerView().location.id,'porch')
    assert.equal(s.getPlayerView().turn,0)
    assert.equal(s.submit('east then grab parcel, look').results.length,3)
    const blocked=s.submit('collect, please then look')
    assert.equal(blocked.status,'blocked')
    assert.equal(blocked.skipped,2)
  }
})

test('validate every phrase action, every named ending and magic restrictions',()=>{
  for(const phrase of [
    {input:'collect',action:[]},
    {input:'collect',action:[collect[0],{verb:'missing'}]},
    {input:'collect',action:[collect[0],{verb:'go',noun:'nowhere'}]},
    {input:'collect',action:collect,ending:'missing'}
  ]) assert.throws(()=>loadRules({...scene,phrases:[phrase]}),/phrases/)
  const actions={secret:{magic:true,rules:[{text:'Opened.'}]}}
  const phrase={input:'collect',action:[collect[0],{verb:'secret'}]}
  assert.throws(()=>createSession(loadRules({...scene,actions,phrases:[phrase]})),/Invalid phrase verb/)
  const s=createSession(defineGame({...scene,register(g){
    g.standard()
    g.action('secret',()=>g.ok('Opened.'),{magic:true})
    g.phrase(/^collect$/,()=>phrase.action)
  }}))
  s.start()
  const result=s.submit('collect')
  assert.equal(result.status,'unknown')
  assert.doesNotMatch(result.text,/Opened/)
})
