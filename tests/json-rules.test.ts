import { interpretInput } from './interpret.ts'
import { runCommand, publicBriefing } from '../src/index.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createSession, defineGame, loadRules } from '../src/index.ts'
import { host } from '../cli/host.ts'

const base = {
  id:'vault', title:'The vault', start:'hall', initial:{light:true, attempts:0},
  locations:[{id:'hall',name:'Hall',description:'A stone hall.',exits:[{id:'east',destinationId:'vault'}]},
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
    const result = runCommand(s, 'examine lamp')
    assert.equal(result.status,'ok')
    assert.equal(result.turnsSpent,0)
    for (const alias of ['inspect','look at']) assert.equal(runCommand(s, alias+' lamp').text,result.text)
    for (const alias of ['x','read'])
      assert.equal(runCommand(s, alias+' lamp').status,option.inheritAliases===false ? 'unknown' : 'ok')
  }
})

test('invalid JSON fields, references and effects fail before the first move',()=>{
  for (const invalid of [
    {actions:{examine:{inheritAliases:'false'}}},
    {gmInstructions:'anything'}, {initial:{light:'true'}}, {locations:[]},
    {actions:{wish:{parameters:{count:'integer'}}}},
    {actions:{wish:{rules:[]}}}, {actions:{wish:{rules:[{}]}}},
    {actions:{wish:{rules:[{text:'{missing}'}]}}},
    {actions:{wish:{rules:[{text:'OK',if:{state:{attempts:{}}}}]}}},
    {actions:{wish:{rules:[{text:'OK',if:{status:'ok'}}]}}},
    {actions:{wish:{rules:[{effects:[{set:{light:1}}]}]}}},
    {actions:{wish:{rules:[{effects:[{add:{light:1}}]}]}}},
    {actions:{wish:{rules:[{effects:[{moveObject:'red',to:'outside'}]}]}}},
    {events:{after:[{effects:[{location:'hall',exit:'north',hidden:true}]}]}},
    {events:{leave:[{effects:[{movePlayer:'hall'}]}]}},
    {events:{turnEnd:[{effects:[{choose:[]}]}]}},
    {events:{after:[{effects:[{movePlayer:'vault',score:9}]}]}},
    {limits:{attempts:{min:1}}}, {limits:{light:{max:1}}},
    {details:{hall:[{if:{at:'hall'},text:'Here.'}]}, events:{start:[{effects:[{location:'hall',description:'Oops.'}]}]}},
    {containers:{red:{accepts:['lamp']}},events:{start:[{effects:[{moveObject:'blue',to:'in:red'}]}]}},
    {actions:{take:{fallback:'guess'}}},
    {actions:{wish:{fallback:'standard',rules:[{text:'A secret.'}]}}},
    {events:{start:[{effects:[{object:'red',aliases:[false]}]}]}},
    {phrases:[{input:'test',action:{verb:'go',noun:'north'}}]},
    {phraseEndings:{test:['please']}}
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
    assert.equal((await interpretInput(s, 'please try this',guess)).status,'blocked')
    s.start()
    const info=publicBriefing(s.getParserContext())
    assert.equal(info.verbs.find(v=>v.name==='plugh')?.meaning,meaning)
    assert.doesNotMatch(JSON.stringify(info),/Hidden result|attempts/)
    assert.equal((await interpretInput(s, 'please try this',guess)).turnsSpent,0)
    assert.equal(s.getPlayerView().outcome,undefined)
    assert.equal((await interpretInput(s, 'say plugh',guess)).outcome,'victory')
    assert.equal((await interpretInput(s, 'please try this',guess)).status,'ended')
    assert.equal(calls,1)
  }
})

test('a failed restore leaves a question intact and cannot reveal an obscured choice or change a route',()=>{
  const s=session({lighting:{darkLocations:['hall'],sources:[{object:'lamp',active:'light'}],description:'Dark.'}})
  s.start()
  assert.equal(runCommand(s, 'x key').status,'clarify')
  const save=s.snapshot()
  assert.throws(()=>s.restore({...save,state:{...save.state,light:false}}))
  assert.throws(()=>s.restore({...save,locations:{hall:{exits:[{id:'east',destinationId:'hall'}]}}}),/exit layout/)
  assert.deepEqual(s.snapshot(),save)
  assert.equal(runCommand(s, 'red').status,'ok')
})

test('a container opened in darkness hides its concealed contents',()=>{
  const s=session({initial:{light:false,open:false},containers:{red:{open:'open'}},
    objects:[...base.objects,{id:'coin',at:'in:red',portable:true,name:'Gold coin',hidden:true}],
    lighting:{darkLocations:['hall'],sources:[{object:'lamp',active:'light'}],visibleInDark:['red'],description:'Dark.'}})
  s.start()
  assert.doesNotMatch(runCommand(s, 'open red key').text,/coin/i)
  assert.doesNotMatch(JSON.stringify(publicBriefing(s.getParserContext())),/coin/i)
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
  const r=runCommand(s, 'push')
  assert.equal(r.status,'blocked')
  assert.equal(r.turnsSpent,0)
  assert.equal(r.text,'It jams.')
  const jammed=s.snapshot()
  assert.equal(s.getPlayerView().location.description,'A stone hall. Jammed.')
  s.undo()
  assert.match(s.getPlayerView().location.description,/Unlocked/)
  s.restore(jammed)
  assert.match(runCommand(s, 'look').text,/A stone hall. Jammed/)
  assert.match(runCommand(s, 'examine red key').text,/Jammed/)
})

test('GO conditions retain the arrival room when successive locations reuse the same exit ID',()=>{
  const s=session({
    locations:[base.locations[0],{...base.locations[1],exits:[{id:'east',destinationId:'garden'}]},
      {id:'garden',name:'Garden',description:'Daylight.'}],
    lighting:{darkLocations:['vault'],sources:[{object:'lamp',active:'light'}],description:'Dark.'},
    events:{
      leave:[{if:{to:'vault',darkDestination:true},text:'Leaving hall.'}],
      enter:[{if:{to:'vault',darkDestination:true},text:'Entering vault.'},{if:{to:'garden'},text:'Entering garden.'}],
      after:[{if:{to:'vault'},text:'In vault.'}],
      turnEnd:[{if:{to:'vault',darkDestination:true},text:'Still dark.'}]
    }
  })
  s.start()
  assert.deepEqual(runCommand(s, 'east').messages.slice(0,4),['Leaving hall.','Entering vault.','In vault.','Still dark.'])
  assert.deepEqual(runCommand(s, 'east').messages,['Entering garden.','Daylight.'])
})
