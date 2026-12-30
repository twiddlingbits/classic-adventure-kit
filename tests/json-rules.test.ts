import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createSession, defineGame, loadRules } from '../src/index.ts'
import { host } from '../cli/host.ts'

const base = {
  id:'vault', title:'The vault', start:'hall', initial:{light:true, attempts:0},
  rooms:[{id:'hall',name:'Hall',description:'A stone hall.',exits:[{id:'east',to:'vault'}]},
    {id:'vault',name:'Vault',description:'A vault.'}],
  objects:[{id:'lamp',name:'Oil lamp',at:'hall',portable:true},
    {id:'red',name:'Red key',aliases:['key'],at:'hall'},
    {id:'blue',name:'Blue key',aliases:['key'],at:'hall'}]
}
const session = (extra:object) => createSession(loadRules({...base,...extra}))

test('JSON actions can choose their aliases without replacing the standard handler', () => {
  for (const option of [{}, {inheritAliases:true}, {inheritAliases:false}]) {
    const s = session({actions:{examine:{...option,aliases:['inspect','look at']}}})
    s.start()
    const result = s.submit('examine lamp')
    assert.equal(result.status,'ok')
    assert.equal(result.turnsSpent,0)
    for (const alias of ['inspect','look at']) assert.equal(s.submit(alias+' lamp').text,result.text)
    for (const alias of ['x','read'])
      assert.equal(s.submit(alias+' lamp').status,option.inheritAliases===false ? 'unknown' : 'ok')
  }
})

test('invalid JSON fields, references and effects fail before the first move',()=>{
  for (const invalid of [
    {actions:{examine:{inheritAliases:'false'}}},
    {gmInstructions:'anything'}, {initial:{light:'true'}}, {rooms:[]},
    {actions:{wish:{parameters:{count:'integer'}}}},
    {actions:{wish:{rules:[]}}}, {actions:{wish:{rules:[{}]}}},
    {actions:{wish:{rules:[{text:'{missing}'}]}}},
    {actions:{wish:{rules:[{text:'OK',if:{state:{attempts:{}}}}]}}},
    {actions:{wish:{rules:[{text:'OK',if:{status:'ok'}}]}}},
    {actions:{wish:{rules:[{effects:[{set:{light:1}}]}]}}},
    {actions:{wish:{rules:[{effects:[{add:{light:1}}]}]}}},
    {actions:{wish:{rules:[{effects:[{moveObject:'red',to:'outside'}]}]}}},
    {events:{after:[{effects:[{room:'hall',exit:'north',hidden:true}]}]}},
    {events:{leave:[{effects:[{movePlayer:'hall'}]}]}},
    {events:{turnEnd:[{effects:[{choose:[]}]}]}},
    {events:{after:[{effects:[{movePlayer:'vault',score:9}]}]}},
    {limits:{attempts:{min:1}}}, {limits:{light:{max:1}}},
    {details:{hall:[{if:{at:'hall'},text:'Here.'}]}, events:{start:[{effects:[{room:'hall',description:'Oops.'}]}]}},
    {containers:{red:{accepts:['lamp']}},events:{start:[{effects:[{moveObject:'blue',to:'in:red'}]}]}},
    {actions:{wish:{magic:true,rules:[{text:'A secret.'}]}},phrases:[{input:'open',action:{verb:'wish'}}]},
    {phrases:[{input:'test',action:{verb:'go',parameters:{}}}]},
    {phrases:[{input:'test',action:{verb:'go',noun:'north'}}]},
    {phrases:[{input:'test',action:{verb:'missing'}}]}
  ]) assert.throws(()=>session(invalid),JSON.stringify(invalid))
})

test('conditions, bounded integers, exact answers, word matching, effects and ending order',()=>{
  const s=session({
    limits:{attempts:{max:2,min:0}},
    actions:{enter:{literal:true,rules:[
      {if:{literal:'007',state:{attempts:{min:2}}},effects:[{movePlayer:'vault'}],result:'victory',text:'Unlocked.'},
      {if:{words:'Start again'},effects:[{add:{attempts:-5}}],text:'Reset.'},
      {if:{literal:true},effects:[{add:{attempts:1}}],text:'Attempt {attempts:2}.'}
    ]}},
    events:{end:[{effects:[{score:5}],text:'First.'},{text:'Second.'}]}
  })
  s.start()
  const before=s.snapshot()
  assert.throws(()=>s.restore({...before,state:{...before.state,attempts:3}}),/outside limits/)
  assert.deepEqual(s.snapshot(),before)
  const enter=(literal:string)=>s.execute({verb:'enter',literal})
  assert.equal(enter('bad').text,'Attempt 01.')
  assert.equal(enter('START AGAIN').text,'Reset.')
  assert.equal(s.snapshot().state.attempts,0)
  assert.equal(enter('7').text,'Attempt 01.')
  assert.equal(enter('7').text,'Attempt 02.')
  assert.equal(enter('7').text,'Attempt 02.')
  assert.equal(s.execute({verb:'enter'}).status,'blocked')
  assert.deepEqual(enter('007').messages,['Unlocked.','First.','Second.'])
  assert.equal(s.getPlayerView().score,5)
  assert.equal(s.getPlayerView().location.id,'vault')
})

test('both formats expose verb meanings, keep rules private and require explicit magic',async()=>{
  const meaning='Speak a word.'
  const json=loadRules({...base,actions:{plugh:{meaning,magic:true,rules:[{text:'Hidden result.',result:'victory'}]}}})
  const ts=defineGame({...base,register(g){
    g.action('plugh',()=>g.win('Hidden result.'),{magic:true,meaning})
  }})
  for(const s of [createSession(json),createSession(ts)]){
    let calls=0
    const guess=async()=>{calls++; return {verb:'plugh'}}
    assert.equal((await s.submitWithParser('please try this',guess)).status,'blocked')
    s.start()
    const info=s.getBriefing()
    assert.equal(info.verbs.find(v=>v.name==='plugh')?.meaning,meaning)
    assert.doesNotMatch(JSON.stringify(info),/Hidden result|attempts/)
    assert.equal((await s.submitWithParser('please try this',guess)).turnsSpent,0)
    assert.equal(s.getPlayerView().outcome,undefined)
    assert.equal((await s.submitWithParser('say plugh',guess)).outcome,'victory')
    assert.equal((await s.submitWithParser('please try this',guess)).status,'ended')
    assert.equal(calls,1)
  }
})

test('a failed restore leaves a question intact and cannot reveal an obscured choice or change a route',()=>{
  const s=session({lighting:{darkRooms:['hall'],sources:[{object:'lamp',active:'light'}],description:'Dark.'}})
  s.start()
  assert.equal(s.submit('x key').status,'clarify')
  const save=s.snapshot()
  assert.throws(()=>s.restore({...save,state:{...save.state,light:false}}))
  assert.throws(()=>s.restore({...save,rooms:{hall:{exits:[{id:'east',to:'hall'}]}}}),/exit layout/)
  assert.deepEqual(s.snapshot(),save)
  assert.equal(s.submit('red').status,'ok')
})

test('a container opened in darkness hides its concealed contents',()=>{
  const s=session({initial:{light:false,open:false},containers:{red:{open:'open'}},
    objects:[...base.objects,{id:'coin',at:'in:red',portable:true,name:'Gold coin',hidden:true}],
    lighting:{darkRooms:['hall'],sources:[{object:'lamp',active:'light'}],visibleInDark:['red'],description:'Dark.'}})
  s.start()
  assert.doesNotMatch(s.submit('open red key').text,/coin/i)
  assert.doesNotMatch(JSON.stringify(s.getBriefing()),/coin/i)
})

test('same game ID and slot keep two independent saves',()=>{
  const temp=mkdtempSync(join(tmpdir(),'cak-slots-'))
  try {
    const a=session({}), b=createSession(defineGame({...base,register(g){g.standard()}}))
    const first=host(a,temp), second=host(b,temp)
    first.start()
    second.start()
    first.input('take lamp')
    first.input('save')
    second.input('east')
    second.input('save')
    assert.throws(()=>a.restore(b.snapshot()),/Incompatible/)
    first.input('restart')
    second.input('restart')
    first.input('load')
    second.input('load')
    assert.deepEqual(first.view().inventory.map(o=>o.id),['lamp'])
    assert.equal(second.view().location.id,'vault')
  } finally { rmSync(temp,{recursive:true}) }
})

test('a free refusal updates room and object details without success events or a clock tick',()=>{
  const detail = [{if:{state:{stuck:false}},text:'Unlocked.'},{if:{state:{stuck:true}},text:'Jammed.'}]
  const s=session({
    initial:{stuck:false}, details:{hall:detail,red:detail},
    actions:{push:{blockers:[{if:{at:'hall'},effects:[{set:{stuck:true}}],text:'It jams.'}],rules:[{text:'OK'}]}},
    events:{after:[{text:'Success.'}],turnEnd:[{text:'Tick.'}]}
  })
  s.start()
  assert.match(s.getPlayerView().location.description,/Unlocked/)
  const r=s.submit('push')
  assert.equal(r.status,'blocked')
  assert.equal(r.turnsSpent,0)
  assert.equal(r.text,'It jams.')
  const jammed=s.snapshot()
  assert.equal(s.getPlayerView().location.description,'A stone hall. Jammed.')
  s.undo()
  assert.match(s.getPlayerView().location.description,/Unlocked/)
  s.restore(jammed)
  assert.match(s.submit('look').text,/A stone hall. Jammed/)
  assert.match(s.submit('examine red key').text,/Jammed/)
})

test('GO conditions retain the arrival room when successive rooms reuse the same exit ID',()=>{
  const s=session({
    rooms:[base.rooms[0],{...base.rooms[1],exits:[{id:'east',to:'garden'}]},
      {id:'garden',name:'Garden',description:'Daylight.'}],
    lighting:{darkRooms:['vault'],sources:[{object:'lamp',active:'light'}],description:'Dark.'},
    events:{
      leave:[{if:{to:'vault',darkDestination:true},text:'Leaving hall.'}],
      enter:[{if:{to:'vault',darkDestination:true},text:'Entering vault.'},{if:{to:'garden'},text:'Entering garden.'}],
      after:[{if:{to:'vault'},text:'In vault.'}],
      turnEnd:[{if:{to:'vault',darkDestination:true},text:'Still dark.'}]
    }
  })
  s.start()
  assert.deepEqual(s.submit('east').messages.slice(0,4),['Leaving hall.','Entering vault.','In vault.','Still dark.'])
  assert.deepEqual(s.submit('east').messages,['Entering garden.','Daylight.'])
})
