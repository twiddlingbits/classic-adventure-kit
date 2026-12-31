import { interpretInput } from './interpret.ts'
import { formatReply, formatPart, runCommand } from '../src/helpers.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defineGame, loadRules, type ActionResult, type Variables } from '../src/index.ts'
import { createSession, type Action, type Session } from '../src/runtime.ts'
import { host } from '../cli/host.ts'

const home = {id:'inside', name:'Hall', description:'Home.', visibleObjects:[], exits:[]}
const yard = {
  id:'yard', title:'Courtyard', start:'outside',
  locations:[
    {id:'outside',name:'Yard',description:'Two gates.',exits:[{id:'east',destinationId:'inside'}]},
    {id:'inside',name:'Hall',description:'Home.'}
  ],
  objects:[
    {id:'iron-gate',name:'Iron gate',aliases:['grille'],at:'outside'},
    {id:'wooden-gate',name:'Wooden gate',aliases:['grille'],at:'outside'},
    {id:'brass-key',name:'Brass key',aliases:['lock pick'],at:'carried',portable:true},
    {id:'silver-key',name:'Silver key',aliases:['lock pick'],at:'carried',portable:true},
    {id:'panel',name:'Red keypad',at:'outside'}
  ],
  initial:{'iron-gate':false,'wooden-gate':false,count:0}
}
test('phrasal verbs keep ordinary missing and ambiguous noun handling', () => {
  const s = createSession(defineGame({...yard, register(g) { g.standard() }}))
  s.start()
  assert.equal(formatReply(runCommand(s, 'pick missing up').parts), "You can’t see 'missing' here.")
  assert.equal(formatReply(runCommand(s, 'take gate with key').parts),'Try a simpler command.')
  assert.equal((s.getPlayerView().question?.choices ?? []).length,0)
  assert.equal(formatReply(runCommand(s, 'pick the gate up').parts),'Which gate?')
  assert.equal(runCommand(s, 'iron').status,'blocked')
  assert.equal(formatReply(runCommand(s, 'pick it up').parts),'Which object do you mean?')
})

test('formatReply spaces paragraphs in both formats without changing authored lines',()=>{
  const data = {...yard, opening:'North wind.\nCold rain.'}
  for (const session of [createSession(defineGame({...data,register(g){ g.standard() }})),createSession(loadRules(data))]) {
    const description = 'Two gates.\n\nYou see Iron gate, Wooden gate, Red keypad.\n\nExits: east'
    const opening = session.start()
    assert.equal(formatReply(opening.parts),data.opening+'\n\n'+description)
    assert.deepEqual(opening.parts.map(formatPart),[data.opening,description])
    const {location,visibleObjects,exits} = session.getPlayerView()
    const scene = {...location,visibleObjects,exits}
    assert.deepEqual(opening.parts,[{type:'text',text:data.opening},{type:'location',source:'automatic',location:scene}])
    const look = runCommand(session, 'look')
    assert.equal(formatReply(look.parts),description)
    assert.deepEqual(look.parts,[{type:'location',source:'reply',location:scene}])
    const move = runCommand(session, 'east')
    assert.equal(formatReply(move.parts),'Home.')
    assert.deepEqual(move.parts,[{type:'location',source:'automatic',location:home}])
    assert.deepEqual(session.reset().parts,opening.parts)
  }
})

test('actions, arrival messages and restored locations have distinct paragraphs in both formats',()=>{
  const sign = 'The sign reads:\n  MIND THE STEP'
  const ts = defineGame({...yard,register(g){
    g.standard()
    g.on('enter',()=>{ g.say(sign); return g.ok('A bell rings.') })
  }})
  const json = loadRules({...yard,events:{enter:[{text:sign},{text:'A bell rings.'}]}})
  function check<S extends Variables>(s:Session<S>) {
    s.start()
    const line = s.executeLine([{verb:'wait'},{verb:'go',noun:'east'}])
    const arrival = sign+'\n\nA bell rings.\n\nHome.'
    assert.equal(formatReply(line.results[1].parts),arrival)
    assert.deepEqual(line.parts.map(p=>p.type),['text','text','text','location'])
    assert.deepEqual(line.parts,line.results.flatMap(r=>r.parts))
    assert.equal(formatReply(line.parts),'Time passes.\n\n'+arrival)
    assert.deepEqual(line.parts.map(formatPart),['Time passes.',sign,'A bell rings.','Home.'])
    const save = s.snapshot()
    assert.deepEqual(s.undo().parts,[])
    assert.equal(s.getPlayerView().location.id,'outside')
    assert.deepEqual(s.restore(save).parts,[])
    assert.equal(s.getPlayerView().location.id,'inside')
  }
  check(createSession(ts))
  check(createSession(json))
})

test('the engine identifies identical lines by source, without deciding which to display',()=>{
  const data = {...yard,opening:'You see mist.\n\nExits: a painted gate.'}
  const ts = defineGame({...data,register(g){
    g.standard()
    g.on('enter',()=>g.ok('Home.'))
  }})
  const json = loadRules({...data,events:{enter:[{text:'Home.'}]}})
  function check<S extends Variables>(s:Session<S>){
    assert.deepEqual(s.start().parts[0],{type:'text',text:data.opening})
    const choices = runCommand(s, 'examine gate')
    assert.equal(choices.status,'clarify')
    assert.deepEqual(choices.parts,[{type:'text',text:formatReply(choices.parts)}])
    assert.deepEqual(s.restore(s.snapshot()).parts,[])
    assert.equal(s.getPlayerView().question?.prompt,formatReply(choices.parts))
    s.reset()
    const line = s.executeLine([{verb:'go',noun:'east'},{verb:'look'}])
    assert.deepEqual(line.parts,[
      {type:'text',text:'Home.'}, {type:'location',source:'automatic',location:home},
      {type:'location',source:'reply',location:home}
    ])
    assert.equal(formatReply(line.parts),'Home.\n\nHome.\n\nHome.')
  }
  check(createSession(ts))
  check(createSession(json))
})

test('existing newlines count toward the gap between messages',()=>{
  const messages = ['First.\n','Second.','\nThird.\n\n','\nFourth.','\n','\r\n\r\nLast.\r\n  Signed.']
  const s = createSession(defineGame({...yard,register(g){
    g.on('start',()=>{ for (const message of messages) g.say(message) })
  }}))
  const opening = s.start()
  assert.equal(formatReply(opening.parts),'First.\n\nSecond.\n\nThird.\n\nFourth.\n\nLast.\r\n  Signed.\n\n'+opening.parts.map(formatPart).at(-1))
  assert.deepEqual(opening.parts.map(formatPart).slice(0,-1),messages)
})

const unlock = {verb:'unlock',noun:'iron-gate',preposition:'with',target:'brass-key'}
const enter = {verb:'enter',literal:'0015',preposition:'on',target:'panel'}

test('one handler receives the same IDs for names, synonyms, pronouns and direct selections',async()=>{
  const calls:Action[]=[]
  const session = createSession(defineGame({...yard,register(g) {
    g.standard(['examine'])
    g.action('unlock|unbolt', a=>{
      calls.push(a)
      const {noun,target}=a
      if (noun!=='iron-gate' && noun!=='wooden-gate') return g.fail('Which gate?')
      const key = noun==='iron-gate' ? 'brass-key' : 'silver-key'
      if (target!==key) return g.fail('The key won’t turn.')
      g.state[noun]=true
      return g.ok('Click.')
    })
    g.action('enter', a=>{calls.push(a); return g.ok()}, {literal:true})
  }}))
  session.start()
  assert.equal(runCommand(session, 'unlock gate with key').status,'clarify')
  assert.equal(runCommand(session, 'iron').status,'clarify')
  assert.equal(calls.length,0)
  session.restore(session.snapshot())
  assert.equal(runCommand(session, 'brass').status,'ok')
  runCommand(session, 'unbolt the iron grille with the brass key')
  runCommand(session, 'unlock it with brass lock pick')
  session.execute(unlock)
  await interpretInput(session, 'please let me in', async()=>unlock)
  assert.deepEqual(calls, Array(5).fill(unlock))
  assert.equal(runCommand(session, 'unlock wooden gate using brass key').status,'blocked')
  assert.equal(runCommand(session, 'unlock wooden gate using silver key').status,'ok')
  assert.equal(session.snapshot().state['wooden-gate'],true)
  runCommand(session, 'enter 0015 on the red keypad')
  session.execute(enter)
  assert.deepEqual(calls.slice(-2),[enter,enter])
})

test('a TypeScript game opts into verbs and their aliases, independently of objects and exits',()=>{
  const s = createSession(defineGame({...yard,containers:{panel:{}},register(g) {
    g.action('wait',a=>g.ok(a.noun))
    g.action('look',a=>g.ok(a.noun))
    g.action('secret',()=>g.win(),{magic:true})
  }}))
  s.start()
  assert.equal(runCommand(s, 'east').status,'unknown')
  assert.equal(runCommand(s, 'put key in panel').status,'unknown')
  assert.equal(formatReply(runCommand(s, 'wait brass key').parts),'brass-key')
  assert.equal(formatReply(runCommand(s, 'look wooden gate').parts),'wooden-gate')
  assert.doesNotMatch(host(s,'.').input('help')!.text, /SECRET|GO|PUT|TAKE/)
  assert.throws(()=>createSession(defineGame({...yard,register(g) {
    g.standard(['take'])
    g.action('take',()=>g.ok())
  }})), /Duplicate/)
  const magic = createSession(defineGame({...yard,register(g){
    g.standard(['look'])
    g.action('xyzzy|examine',()=>g.win(),{magic:true})
  }}))
  magic.start()
  assert.equal(runCommand(magic, 'look gate').status,'blocked')
  assert.equal(runCommand(magic, 'xyzzy').outcome,'victory')
})

test('multi-turn results resolve once and stop on a clock warning in both formats',()=>{
  const ts=defineGame({...yard,register(g){
    g.action('rest',()=>g.ok('Rest.',{turns:5}))
    g.action('push',()=>g.fail('Stuck.',{turns:1}))
    g.on('after',()=>{g.state.count++})
    g.on('turnEnd',()=>{
      g.state.count++
      if (g.state.count===3) return g.attention('Wake up!')
    })
  }})
  const json=loadRules({...yard,actions:{
    rest:{turns:9,rules:[{text:'Rest.',turns:5}]},
    push:{turns:0,blockers:[{if:{at:'outside'},text:'Stuck.',turns:1}],rules:[{text:'Clear.'}]}
  }, events:{
    after:[{effects:[{add:{count:1}}]}],
    turnEnd:[{effects:[{add:{count:1}}]},{if:{state:{count:3}},result:'attention',text:'Wake up!'}]
  }})
  for (const s of [createSession(ts),createSession(json)]) {
    s.start()
    const r=s.executeLine([{verb:'rest'},{verb:'push'}])
    assert.equal(r.status,'attention')
    assert.equal(r.turnsSpent,2)
    assert.equal(formatReply(r.parts),'Rest.\n\nWake up!')
    assert.equal(s.snapshot().state.count,3)
    s.undo()
    assert.equal(s.snapshot().turn,0)
    assert.equal(runCommand(s, 'push').turnsSpent,1)
    assert.equal(s.snapshot().state.count,1)
  }
})

test('movement hooks can refuse a fall, interrupt a long action or supply the only ending',()=>{
  const ts=defineGame({...yard,register(g){
    g.action('slip',()=>g.fail('Slip.',{turns:1}))
    g.action('jump',a=>{g.move('inside',a);return g.lose('Wrong ending.',{turns:0})})
    g.action('rest',()=>g.ok('Rest.',{turns:3}))
    g.on('after',()=>g.attention('Alarm!'))
    g.on('turnEnd',a=>{if(a.verb==='slip') g.move('inside',a)})
    g.on('leave',a=>{if(a.verb==='slip') return g.fail('Shut.')})
    g.on('enter',()=>g.win('Safe!'))
    g.on('end',()=>g.say('End.'))
  }})
  const json=loadRules({...yard,actions:{
    slip:{rules:[{result:'blocked',text:'Slip.',turns:1}]},
    jump:{rules:[{effects:[{movePlayer:'inside'}],result:'defeat',text:'Wrong ending.',turns:0}]},
    rest:{rules:[{text:'Rest.',turns:3}]}
  },events:{
    after:[{result:'attention',text:'Alarm!'}],
    turnEnd:[{if:{verb:'slip'},effects:[{movePlayer:'inside'},{set:{count:5}}],text:'Wrong description.'}],
    leave:[{if:{verb:'slip'},result:'blocked',text:'Shut.'}],
    enter:[{result:'victory',text:'Safe!'}],end:[{text:'End.'}]
  }})
  for (const s of [createSession(ts),createSession(json)]) {
    s.start()
    assert.equal(runCommand(s, 'rest').turnsSpent,1)
    assert.equal(formatReply(runCommand(s, 'slip').parts),'Slip.\n\nShut.')
    assert.equal(s.snapshot().locationId,'outside')
    assert.equal(s.snapshot().state.count,0)
    const jump=runCommand(s, 'jump')
    assert.equal(jump.outcome,'victory')
    assert.equal(jump.turnsSpent,0)
    assert.equal(formatReply(jump.parts),'Safe!\n\nEnd.')
  }
})

test('malformed replies roll back the line and clock hooks cannot schedule more time',()=>{
  for (const invalid of [null,undefined,{},['ok'],{status:'clarify'},{status:'ended'},
    {status:'ok',text:1},{status:'ok',outcome:'quit'},{status:'blocked',turns:-1},
    {status:'ok',turns:1.5},{status:'ok',turns:10001}]) {
    const s=createSession(defineGame({...yard,register(g) {
      g.standard()
      g.action('bad',()=>{g.state.count++; return invalid as ActionResult})
      g.on('turnEnd',()=>g.ok('',{turns:1}))
    }}))
    s.start()
    const save=s.snapshot()
    assert.throws(()=>s.executeLine([{verb:'examine',noun:'panel'},{verb:'bad'}]),/result|turns/)
    assert.throws(()=>runCommand(s, 'wait'),/Events cannot/)
    assert.deepEqual(s.snapshot(),save)
  }
  for (const turns of [-1,0.1,10001,'0',false]) assert.throws(()=>loadRules({...yard,actions:{look:{turns}}}),/turns/)
  assert.throws(()=>loadRules({...yard,events:{after:[{turns:1,text:'No.'}]}}),/turns/)
})


test('inventoryOnly restricts both a pronoun and an explicit object in either format',()=>{
  const ts=defineGame({...yard,register(g) {
    g.standard()
    g.action('polish',()=>g.ok('Shiny.'),{inventoryOnly:true})
  }})
  const json=loadRules({...yard,actions:{polish:{inventoryOnly:true,rules:[{text:'Shiny.'}]}}})
  for (const s of [createSession(ts),createSession(json)]) {
    s.start()
    runCommand(s, 'drop brass key')
    assert.equal(runCommand(s, 'polish brass key').status,'blocked')
    assert.equal(runCommand(s, 'polish it').status,'blocked')
    assert.equal(formatReply(runCommand(s, 'take it').parts),'I got the brass key.')
    assert.equal(formatReply(runCommand(s, 'polish it').parts),'Shiny.')
  }
})

test('a direct ID takes precedence over other exits’ aliases and a pronoun',()=>{
  const game=defineGame({...yard,objects:[...yard.objects,{id:'it',name:'Odd bird',at:'outside',portable:true}],
    locations:[{...yard.locations[0],exits:[{id:'red',aliases:['blue'],destinationId:'outside'},{id:'blue',destinationId:'inside'}]},yard.locations[1]],
    register(g){g.standard()}
  })
  const s=createSession(game)
  s.start()
  runCommand(s, 'x grille')
  s.execute({verb:'take',noun:'it'})
  assert.equal(s.inspectWorld().objects.it.at,'carried')
  s.execute({verb:'go',noun:'blue'})
  assert.equal(s.snapshot().locationId,'inside')
})

test('old flags, old hooks and extra action fields fail visibly',()=>{
  for (const key of ['check','free','timedRefusal']) {
    assert.throws(()=>createSession(defineGame({...yard,register(g){
      g.action('open',()=>g.ok(),{[key]:true})
    }})), /Unknown verb option/)
    assert.throws(()=>loadRules({...yard,actions:{look:{[key]:true}}}))
  }
  assert.throws(()=>createSession(defineGame({...yard,register(g){
    g.on('before' as never,()=>{})
  }})), /Unknown event/)
  const s=createSession(loadRules(yard))
  s.start()
  assert.equal(s.execute({verb:'wait',preposition:'in'}).turnsSpent,0)
  assert.equal(s.execute({verb:'take',noun:'key',nounAdjective:'red'} as Action).status,'unknown')
})


test('an exit alias cannot split a noun list if GO is disabled',()=>{
  const s=createSession(defineGame({...yard,
    locations:[{...yard.locations[0],exits:[{id:'key',destinationId:'outside'}]}],
    register(g){g.standard(['drop'])}
  }))
  s.start()
  assert.equal(runCommand(s, 'drop brass key and key').status,'unknown')
  assert.equal(s.snapshot().turn,0)
  assert.equal(s.getPlayerView().inventory.length,2)
})

test('a restore cannot inject unsupported fields into a pending action',()=>{
  const s=createSession(loadRules(yard))
  s.start()
  assert.equal(runCommand(s, 'examine gate').status,'clarify')
  const bad=s.snapshot()
  Object.assign(bad.pending!.action,{nounAdjective:'iron'})
  assert.throws(()=>s.restore(bad),/Invalid pending/)
  assert.equal(runCommand(s, 'iron').status,'ok')
})

test('RIDE THE RED DRAGON looks up a declared ID even when it differs from the name',()=>{
  for (const id of ['red-dragon','ember']) {
    const s=createSession(defineGame({...yard,objects:[
      {id,name:'Red dragon',at:'outside'},{id:'blue-dragon',name:'Blue dragon',at:'outside'}
    ],register(g) {
      g.action('ride', ({noun})=>g.ok(noun))
    }}))
    s.start()
    assert.equal(runCommand(s, 'ride dragon').status,'clarify')
    assert.equal(formatReply(runCommand(s, 'red').parts),id)
    assert.equal(formatReply(runCommand(s, 'ride the red dragon').parts),id)
    assert.equal(formatReply(runCommand(s, 'ride it').parts),id)
  }
})

test('literal punctuation, command boundaries and signal tokens stay distinct',()=>{
  const s=createSession(defineGame({...yard,register(g) {
    g.action('write',a=>g.ok(a.literal+' / '+(a.target??'-')),{literal:true})
    g.standard(['wait'])
  }}))
  s.start()
  assert.equal(formatReply(runCommand(s, 'write "Hello." on the panel.').parts),'Hello. / panel')
  assert.equal(runCommand(s, 'write 0015 . wait').status,'unknown')
  assert.equal(formatReply(runCommand(s, 'write 0015').parts),'0015 / -')
  assert.equal(runCommand(s, 'write .-. then wait').status,'unknown')
  assert.equal(formatReply(runCommand(s, 'write .-.').parts),'.-. / -')
  assert.equal(formatReply(runCommand(s, 'write . . -').parts),'. . - / -')
  assert.equal(formatReply(runCommand(s, 'write - .. .').parts),'- .. . / -')
  assert.equal(runCommand(s, 'write . . - then wait').status,'unknown')
  assert.equal(runCommand(s, 'write . . - . wait').status,'unknown')
  assert.equal(runCommand(s, 'wait . . -').status,'unknown')
  assert.equal(formatReply(runCommand(s, 'write ..- on the panel.').parts),'..- / panel')
  assert.match(formatReply(runCommand(s, 'write "unfinished').parts),/quotation/)
})

test('two objects, optional help and a stopped line reach the shell without exposing secrets',()=>{
  const help='Try WAVE or RAISE.'
  const s=createSession(defineGame({...yard,help,register(g) {
    g.action('password',()=>g.win(),{magic:true})
    g.action('raise',a=>g.ok([a.noun,a.preposition,a.target].join(' ')))
    g.standard(['take','wait'])
  }}))
  const terminal=host(s,'.')
  terminal.start()
  assert.match(terminal.input('help')!.text,/Try WAVE or RAISE/)
  assert.doesNotMatch(terminal.input('help')!.text,/PASSWORD/i)
  for(const pair of ['behind','up to','down','against','by','toward'])
    assert.equal(formatReply(runCommand(s, 'raise the brass key '+pair+' the iron gate').parts),'brass-key '+pair+' iron-gate')
  assert.match(formatReply(runCommand(s, 'take all').parts),/one item/)
  assert.match(formatReply(runCommand(s, 'take panel and key').parts),/Please rephrase/)
  assert.match(terminal.input('take panel then wait twice')!.text,/Please rephrase/)
  assert.doesNotMatch(terminal.input('wait then wait')!.text,/Skipped/)
  assert.equal(s.executeLine([{verb:'take',noun:'panel'},{verb:'wait'}]).skipped,1)
  const game=loadRules({...yard,help,objects:[{id:'all',name:'All',at:'outside',portable:true},
    {id:'poster',name:'Poster behind door',at:'outside',portable:true}]})
  const other=host(createSession(game),'.')
  other.start()
  assert.match(other.input('help')!.text,/Try WAVE or RAISE/)
  assert.equal(other.input('take all')!.text,'I got the all.')
  assert.equal(other.input('take the poster behind door')!.text,'I got the poster behind door.')
  assert.throws(()=>loadRules({...yard,help:3}),/game.help/)
})

test('LOOK AROUND describes the location and MY can name carried objects without hiding authored names',()=>{
  const typed = defineGame({...yard,register(g) {g.standard()}})
  for (const s of [createSession(typed),createSession(loadRules(yard))]) {
    s.start()
    assert.equal(formatReply(runCommand(s, 'look around').parts),formatReply(runCommand(s, 'look').parts))
    assert.equal(runCommand(s, 'drop my key').status,'clarify')
    assert.equal(runCommand(s, 'my silver key').status,'ok')
    assert.equal(runCommand(s, 'drop my key').status,'ok')
    assert.equal(runCommand(s, 'take my silver key').status,'blocked')
  }
  const s=createSession(defineGame({...yard,objects:[
    {id:'book',name:'Diary',at:'carried',portable:true},
    {id:'title',name:'My Diary',at:'outside'},
    {id:'box',name:'Box',at:'outside'}
  ],register(g) {g.action('use', a=>g.ok(a.noun+' '+a.target))}}))
  s.start()
  assert.equal(formatReply(runCommand(s, 'use box with my diary').parts),'box title')
  assert.equal(runCommand(s, 'use box with diary').status,'clarify')
})

test('optional illustration references leave useful text in plain replies',()=>{
  const part: import('../src/runtime.ts').ReplyPart = {
    type:'illustration', illustration:{kind:'image',ref:'sign'}, text:'The sign says NORTH.'
  }
  assert.equal(formatReply([part]),'The sign says NORTH.')
})
