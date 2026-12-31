import { interpretInput } from './interpret.ts'
import { formatReply, createParser, permitsAction, publicBriefing, runCommand, runParsed } from '../src/helpers.ts'
import {Parser} from '../src/parser.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import { defineGame, loadRules, type Game } from '../src/index.ts'
import { createSession } from '../src/runtime.ts'

const scene = {
  id:'delivery',title:'Delivery',start:'porch',initial:{},
  locations:[{id:'porch',name:'Porch',description:'Outside.',exits:[{id:'east',destinationId:'hall'}]},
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
    const move=runCommand(typed, 'east')
    const pickup=runCommand(typed, 'pick parcel up')
    const classic=planned.executeLine(collect)
    assert.deepEqual(classic.results,[...move.results,...pickup.results])
    assert.deepEqual(planned.snapshot(),typed.snapshot())
    const disabled = ()=>{ throw Error('Structured actions must not parse words') }
    for (const name of ['parse','resolve','verb','single'] as const)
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
    assert.equal(formatReply(runCommand(s, 'pick it up').parts),'Which object do you mean?')
    runCommand(s, 'east')
    runCommand(s, 'examine parcel')
    const here=s.snapshot()
    let received=false
    await interpretInput(s, 'please help',async (_,info)=>{
      received=true
      assert.ok(!Object.hasOwn(info,'focus'))
      return null
    })
    assert.ok(received)
    for (const noun of ['it','them']) {
      const guess=await interpretInput(s, 'please fetch it',async()=>({verb:'take',noun}))
      assert.equal(guess.turnsSpent,0)
      assert.deepEqual(s.snapshot(),here)
    }
    assert.deepEqual(runCommand(s, 'pick IT up').action,{verb:'take',noun:'parcel'})
    assert.equal(runCommand(s, 'put it down').status,'ok')
    s.restore(here)
    assert.equal(runCommand(s, 'pick it up').status,'ok')
    s.reset()
    assert.equal(formatReply(runCommand(s, 'pick it up').parts),'Which object do you mean?')
  }
})

test('game definitions cannot supply parser callbacks or sequence tables',()=>{
  const game=defineGame({...scene,register(g){
    assert.equal('phrase' in g,false)
    g.standard()
  }})
  const s=createSession(game)
  s.start()
  assert.equal(runCommand(s, 'east when the bell rings').turnsSpent,0)
  assert.equal(runCommand(s, 'east, time with bell').turnsSpent,0)
  assert.equal(s.getPlayerView().location.id,'porch')
  assert.throws(()=>loadRules({...scene,phrases:[{input:'collect',action:collect}]}),/phrases/)
  assert.throws(()=>loadRules({...scene,phraseEndings:{}}),/phraseEndings/)
})

test('compound requests never dispatch a prefix, even before a second verb or a spell',async()=>{
  for (const game of [...games,defineGame({...scene,parser:{threeLetters:true},register(g) {
    g.standard()
    g.action('xyzzy',()=>g.win(),{magic:true})
  }})]) {
    const s=createSession(game,{traceActions:true})
    s.start()
    const before=s.snapshot()
    for (const line of ['east, waiting for the bell','east, taking cover under the arch','east, wai',
      'look and xyzzy','look, say xyzzy','go east and then west','go east; get parcel',
      'get and open the parcel. go east.', 'open the chest then get the ruby','wait twice',
      'east. get parcel.', 'wait then look','take parcel and wait']) {
      const result=runCommand(s, line)
      assert.equal(result.compound,true,line)
      assert.equal(result.status,'unknown',line)
      assert.match(formatReply(result.parts),/Please rephrase/)
      assert.equal(result.turnsSpent,0)
      assert.equal(result.action,undefined)
      assert.equal(result.createsUndoPoint,false)
      assert.deepEqual(s.snapshot(),before)
    }
    assert.equal(s.undo().status,'blocked')
    assert.equal(runCommand(s, 'east.').status,'ok')
    if (s.getParserContext().verbs.some(v=>v.magic)) assert.equal(runCommand(s, 'say xyzzy').outcome,'victory')
  }
})

test('two object commands keep their target, and extra instructions are never dropped',()=>{
  const s=createSession(defineGame({...scene,objects:[
    {id:'bat',name:'Bat',at:'porch'},{id:'ball',name:'Ball',at:'porch'}
  ],register(g){g.action('swing',()=>g.ok())}}),{traceActions:true})
  s.start()
  const extra=runCommand(s, 'swing the bat at the ball with gusto')
  assert.match(formatReply(extra.parts),/simpler sentence structure/)
  assert.equal(extra.action,undefined)
  assert.equal(extra.turnsSpent,0)
  assert.deepEqual(runCommand(s, 'swing the bat at the ball').action,
    {verb:'swing',noun:'bat',preposition:'at',target:'ball'})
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
  assert.deepEqual(runCommand(s, 'switch the panel on').action,{verb:'switch-on',noun:'panel'})
  assert.deepEqual(runCommand(s, 'use brush to scrub the panel').action,
    {verb:'scrub',noun:'panel',preposition:'with',target:'brush'})
  assert.equal(runCommand(s, 'use a missing tool to scrub the panel').turnsSpent,0)
  assert.deepEqual(runCommand(s, 'give the panel a push').action,{verb:'push',noun:'panel'})
  assert.deepEqual(runCommand(s, 'try jumping again').action,{verb:'jump'})
  assert.equal(runCommand(s, 'give the panel a twist').turnsSpent,0)
})

test('parsing is read-only and hosts can execute the same resolved IDs',()=>{
  const parser = createParser()
  for (const game of games) {
    const s = createSession(game)
    s.start()
    const before = s.snapshot()
    const context = s.getParserContext()
    const parsed = parser.parse('go east',context)
    assert.deepEqual(parsed,{kind:'actions',actions:[collect[0]]})
    assert.deepEqual(s.snapshot(),before)
    assert.deepEqual(s.getParserContext(),context)
    if (parsed.kind!=='actions') assert.fail()
    const arrival = s.executeLine(parsed.actions)
    const look = parser.parse('look',s.getParserContext())
    if (look.kind!=='actions') assert.fail()
    const reply = s.execute(look.actions[0])
    assert.equal(formatReply(reply.parts),formatReply(arrival.parts))
    const snapshot = {id:'hall',name:'Hall',description:'Inside.',
      exits:[],visibleObjects:[{id:'parcel',name:'Parcel'}]}
    assert.deepEqual(arrival.parts,[{type:'location',source:'automatic',location:snapshot}])
    assert.deepEqual(reply.parts,[{type:'location',source:'reply',location:snapshot}])
    assert.equal(s.getPlayerView().turn,1)

    const here = s.getParserContext()
    assert.equal(publicBriefing(here).verbs.find(v=>v.name==='look')?.args,'none')
    const invalid = {verb:'look',noun:'parcel'}
    assert.equal(permitsAction('look parcel',invalid,here),false)
    assert.equal(s.execute(invalid).status,'blocked')
    assert.equal(s.getPlayerView().turn,1)
    assert.deepEqual(parser.parse('look parcel',here),{kind:'actions',actions:[{verb:'examine',noun:'parcel'}]})
    const take = parser.parse('pick parcel up',here)
    assert.deepEqual(take,{kind:'actions',actions:[collect[1]]})
    assert.equal(runParsed(s,take).turnsSpent,1)
    assert.deepEqual(s.getPlayerView().visibleObjects,[])
    assert.deepEqual(reply.parts[0],{type:'location',source:'reply',location:snapshot})
    assert.equal(s.execute({verb:'drop',noun:'it'}).turnsSpent,0)
    assert.equal(s.execute({verb:'drop',noun:'parcel'}).turnsSpent,1)
    assert.equal(parser.parse('undo',s.getParserContext()).kind,'unrecognized')
    assert.equal(parser.parse('restore',s.getParserContext()).kind,'unrecognized')
  }
})

test('blank quoted literals never produce invalid actions or consume a turn',()=>{
  const s = createSession(defineGame({...scene,register(g){
    g.action('say',a=>g.ok(a.literal!),{literal:true})
  }}))
  s.start()
  const before = s.snapshot()
  for (const command of ['say ""','say "  "','say "" with thing']) {
    assert.equal(createParser().parse(command,s.getParserContext()).kind,'unrecognized')
    assert.equal(runCommand(s,command).turnsSpent,0)
  }
  assert.deepEqual(s.snapshot(),before)
})

test('a host can use its own input language without invoking any Classic parser',t=>{
  for (const method of ['parse','resolve','verb','single'] as const)
    t.mock.method(Parser.prototype,method,()=>{ throw Error('Built-in parser called') })
  for (const game of games) {
    const session = createSession(game,{seed:22})
    assert.equal(session.getPlayerView().screen,'title')
    const opening = session.start()
    assert.equal('text' in opening || 'messages' in opening,false)
    assert.equal('verbs' in session,false)
    // This host accepts a route number and the name of an item to collect there.
    function parse(text: string) {
      const [index,item] = text.split('/')
      return [{verb:'go',noun:session.getPlayerView().exits[Number(index)-1].id},
              {verb:'take',noun:item}]
    }
    const result = session.executeLine(parse('1/parcel'))
    assert.equal(result.status,'ok')
    assert.equal('text' in result || 'messages' in result,false)
    assert.deepEqual(result.parts.map(p=>p.type),['location','text'])
    assert.match(formatReply(result.parts),/^Inside\.[\s\S]*I got the parcel\./)
    assert.equal(session.getPlayerView().inventory[0].id,'parcel')
    session.undo()
    assert.equal(session.getPlayerView().location.id,'porch')
  }
})
