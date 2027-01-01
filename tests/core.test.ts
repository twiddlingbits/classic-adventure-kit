import { interpretInput } from './interpret.ts'
import { formatReply, runCommand, publicBriefing } from '../src/helpers.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defineGame, type World } from '../src/index.ts'
import { createSession } from '../src/runtime.ts'
import orchard from '../examples/orchard/game.cak.ts'

function fixture(register:(g:World<{ticks:number}>)=>void, parser={}) {
  const s=createSession(defineGame({
    id:'trial',title:'Trial',start:'hall',initial:{ticks:0},parser,
    locations:[{id:'hall',name:'Hall',description:'A door.',exits:[{id:'north',destinationId:'court'}]},
      {id:'court',name:'Court',description:'Garden.'}],
    objects:[
      {id:'lamp',name:'red lamp',at:'hall',portable:true},
      {id:'light',name:'green lamp',at:'hall',portable:true},
      {id:'gloves',name:'soft gloves',at:'hall',portable:true},
      {id:'bow',name:'hidden bow',at:'nowhere',portable:true},
      {id:'sign',name:'wood sign',at:'hall',description:'Walk.',distant:true}
    ],register(g){ g.standard(); register(g) }
  }),{seed:123})
  s.start()
  return s
}

test('ordered hooks, one counted turn per action and no events on an initial stale target',()=>{
  const events:string[]=[]
  const s=fixture(g=>{
    for (const e of ['start','leave','enter','after','turnEnd'] as const)
      g.on(e,()=>{ events.push(e+'/'+g.turn+'/'+g.locationId) })
  })
  assert.equal(s.execute({verb:'take',noun:'bow'}).status,'blocked')
  assert.equal(s.execute({verb:'go',noun:'north'}).status,'ok')
  assert.deepEqual(events,['start/0/hall','leave/0/hall','enter/0/court','after/0/court','turnEnd/1/court'])
  s.reset()
  assert.equal(events.filter(e=>e.startsWith('start')).length,2)
})

test('an early end suppresses later events and commands, undo covers the whole line',()=>{
  const s=fixture(g=>{
    g.on('after',()=>g.lose('Fall.'))
    g.on('after',()=>assert.fail())
    g.on('turnEnd',()=>assert.fail())
    g.on('end',()=>g.ok('End.'))
  })
  const line=s.executeLine([{verb:'wait'},{verb:'wait'}])
  assert.equal(line.turnsSpent,1)
  assert.equal(line.results.length,1)
  assert.equal(formatReply(line.parts),'Time passes.\n\nFall.\n\nEnd.')
  s.undo()
  assert.equal(s.getPlayerView().turn,0)
  assert.equal(s.getPlayerView().outcome,undefined)
})

test('a vanished object can’t be taken, a timed refusal ticks and attention halts repeated WAIT',()=>{
  const s=fixture(g=>{
    g.action('vanish',()=>{
      g.place('lamp','nowhere')
      return g.ok('Gone.')
    })
    g.action('climb',()=>g.fail('No grip.',{turns:1}))
    g.on('turnEnd',()=>{ if (++g.state.ticks===4) return g.attention('A bell sounds.') })
  })
  assert.equal(runCommand(s, 'vanish').turnsSpent,1)
  assert.equal(s.execute({verb:'take',noun:'lamp'}).status,'blocked')
  assert.equal(s.snapshot().objects.lamp.at,'nowhere')
  assert.equal(s.execute({verb:'inventory'}).turnsSpent,0)
  assert.equal(s.execute({verb:'climb'}).turnsSpent,1)
  assert.equal(s.executeLine([{verb:'wait'},{verb:'wait'}]).status,'attention')
  assert.equal(s.getPlayerView().turn,4)
})

test('same checks for text, direct selection and host interpreter',async()=>{
  for (const noun of ['brass-key','fountain']) {
    const s=createSession(orchard)
    s.start()
    const action={verb:'take',noun}
    const get=()=>interpretInput(s, 'could you please fetch this',async()=>action)
    assert.equal(s.execute(action).status,'blocked')
    assert.equal(runCommand(s, 'take '+noun).status,'blocked')
    // An interpreter must not propose an object the player cannot see.
    assert.equal((await get()).status,noun==='brass-key'?'unknown':'blocked')
    s.execute({verb:'open',noun:'gate'})
    if (noun==='brass-key') { runCommand(s, 'east'); runCommand(s, 'lift roof') }
    assert.equal((await get()).status,noun==='fountain'?'blocked':'ok')
  }
})

test('look, stale selections, pending view reads and independent games',()=>{
  const a=createSession(orchard), b=createSession(orchard)
  assert.equal(a.getPlayerView().screen,'title')
  a.start()
  b.start()
  const first=b.snapshot()
  for (const command of ['open gate','east','exa hive']) runCommand(a, command)
  const saved=a.snapshot()
  for(let i=0;i<10;i++) {
    const view=a.getPlayerView()
    view.location.id='fake'
    view.question!.choices.pop()
    assert.equal((a.getPlayerView().question?.choices ?? []).length,2)
  }
  assert.deepEqual(a.snapshot(),saved)
  assert.equal(a.execute({verb:'take',noun:'brass-key'}).turnsSpent,0)
  a.reset()
  assert.deepEqual(b.snapshot(),first)
})

test('parser resolves adjectives, pronouns, prepositions and quoted literals',()=>{
  const s=fixture(g=>{
    g.action('put',a=>g.ok(a.noun+' '+a.preposition+' '+a.target))
    g.action('say',a=>g.ok(a.literal!),{literal:true})
  })
  assert.equal(runCommand(s, 'take red lamp and gloves').turnsSpent,0)
  assert.equal(runCommand(s, 'get gloves').turnsSpent,1)
  assert.equal(runCommand(s, 'drop them').turnsSpent,1)
  assert.equal(formatReply(runCommand(s, 'take red lamp').parts),'I got the red lamp.')
  assert.equal(formatReply(runCommand(s, 'put it on the green lamp').parts),'lamp on light')
  assert.equal(formatReply(s.execute({verb:'put',noun:'light',target:'lamp',preposition:'in'}).parts),'light in lamp')
  assert.equal(formatReply(runCommand(s, 'say "Wait THEN run, now."').parts),'Wait THEN run, now.')
  assert.equal(runCommand(s, 'take sign').status,'blocked')
  assert.equal(formatReply(runCommand(s, 'look sign').parts),'Walk.')
})

test('retro vocabulary conflicts and clarifications',()=>{
  const s=fixture(g=>g.action('enter',a=>g.ok(a.literal!),{literal:true}),{threeLetters:true,twoWords:true})
  assert.equal(runCommand(s, 'get red lamp').status,'unknown')
  assert.equal(runCommand(s, 'GET LAM').status,'clarify')
  assert.equal(runCommand(s, 'gre').status,'ok')
  assert.equal(runCommand(s, 'dro it').status,'ok')
  assert.equal(formatReply(runCommand(s, 'ENT 0015').parts),'0015')
  assert.throws(()=>fixture(g=>g.action('taken',()=>g.ok()),{threeLetters:true}),/conflicting/)
})

test('local recognition, private vocabulary, explicit spells and untrusted proposals',async()=>{
  const s=fixture(g=>{
    for (const word of ['plugh','xyzzy']) g.action(word,()=>{g.state.ticks++;return g.ok()},{magic:true})
    g.action('enter',a=>g.ok(a.literal!),{literal:true})
  })
  let called=0
  const suggest=async()=>{called++;return {verb:'plugh'}}
  for(const command of ['take sign','get lamp','plugh','say XYZZY']) await interpretInput(s, command,suggest)
  assert.equal(called,0)
  assert.equal(s.snapshot().state.ticks,2)
  assert.doesNotMatch(JSON.stringify(s.getPlayerView()),/plugh|xyzzy|bow/i)
  const info=JSON.stringify(publicBriefing(s.getParserContext()))
  assert.match(info,/xyzzy/)
  assert.doesNotMatch(info,/hidden bow|ticks|Garden/)
  for (const text of ['plugh?','pluhg','What does plugh mean?', 'don’t say plugh','say the magic word'])
    assert.equal((await interpretInput(s, text,suggest)).turnsSpent,0)
  for (const a of [{verb:'enter',literal:'0015'}, {verb:'take',noun:'bow'}, {verb:'save'}, {verb:'wait',extra:true}])
    assert.equal((await interpretInput(s, 'try 15',async()=>a)).turnsSpent,0)
  assert.equal(s.snapshot().state.ticks,2)
})

test('a single-action interpreter cannot run part of a compound or repeat a previous move',async()=>{
  const s=fixture(()=>{})
  const before=s.snapshot()
  let calls=0
  const line=await interpretInput(s, 'north then please pause then unknown then wait',async()=>{
    calls++
    return {verb:'wait'}
  })
  assert.equal(calls,0)
  assert.equal(line.compound,true)
  assert.equal(line.status,'unknown')
  assert.deepEqual(s.snapshot(),before)
  runCommand(s, 'north')
  const result=await interpretInput(s, 'please pause',async (_,info)=>{
    assert.equal(info.location.id,'court')
    calls++
    throw Error('offline')
  })
  assert.equal(calls,1)
  assert.equal(result.status,'unknown')
  assert.equal(s.snapshot().turn,1)
  s.undo()
  assert.equal(s.snapshot().turn,0)
})

test('restore and rollback preserve placements, author data and deterministic random sequence',()=>{
  const s=fixture(g=>{
    g.action('discover',()=>{g.place('bow',g.locationId);g.state.ticks++;return g.ok(String(g.random(1000)))})
    g.action('bad',()=>{g.state.ticks=0.5;return g.ok()})
    g.unknown=w=>'No '+w
  })
  s.execute({verb:'take',noun:'lamp'})
  const save=s.snapshot()
  assert.equal(formatReply(runCommand(s, 'typo').parts),'No typo')
  const expected=s.execute({verb:'discover'})
  s.execute({verb:'drop',noun:'lamp'})
  s.restore(JSON.parse(JSON.stringify(save)))
  assert.deepEqual(s.snapshot(),save)
  assert.deepEqual(s.execute({verb:'discover'}),expected)
  const before=s.snapshot()
  assert.throws(()=>s.execute({verb:'bad'}))
  for (const bad of [{version:4},{game:'other'},{state:{ticks:false}},{state:{typo:1}},{turn:-1}])
    assert.throws(()=>s.restore({...save,...bad} as typeof save))
  assert.deepEqual(s.snapshot(),before)
})

test('empty, duplicate and invalid worlds fail before play',()=>{
  const base={id:'test',title:'T',start:'r',initial:{},register(){}}
  const r={id:'r',name:'Room',description:'A room.'}
  for(const locations of [[],[r,r],[{...r,exits:[{id:'south',destinationId:'missing'}]}]])
    assert.throws(()=>createSession({...base,locations}))
  assert.throws(()=>createSession({...base,locations:[r],objects:[{id:'lamp',name:'Lamp',at:'void'}]}))
})
