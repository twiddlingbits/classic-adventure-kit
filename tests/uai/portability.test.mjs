import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { engine as json } from 'classic-adventure-kit/engine'
import { createHostControls, formatReply } from 'universal-adventure-interface'
import { orchard } from './orchard.ts'
import { engine as ts, source as trusted } from './trusted.ts'

const line = text=>({kind:'line',text})
const action = (verb,noun)=>({verb,noun,target:null,preposition:null})
const plan = (...actions)=>JSON.stringify({actions,unresolved:null})
const route = ['','open gate','east','lift roof','get key','south','give key','north','fix roof']
const travel = 'open the gate and then head east'

test('item commands require a name or alias that parses to that exact item',async()=>{
  const rules = JSON.parse(await orchard.read(orchard.entry))
  const gate = rules.objects.find(o=>o.id==='gate')
  gate.name = 'Iron gate (brass, shut)'
  // The comma looks like a compound. The first alias also names another object.
  gate.aliases = ['stone fountain','grille']
  const open = async()=>{
    const session = await json.createSession({...orchard,read:()=>Buffer.from(JSON.stringify(rules))})
    session.start()
    session.submit(line(''))
    return session
  }
  const session = await open()
  const before = session.snapshot()
  const item = session.getPlayerView().visibleObjects.find(o=>o.id==='gate')
  assert.deepEqual(session.snapshot(),before)
  assert.equal(item.name,gate.name)
  assert.equal(item.command,'examine grille')
  assert.equal('aliases' in item,false)
  assert.match(formatReply(session.submit(line(item.command)).parts),/brass latch/i)
  gate.aliases = ['stone fountain']
  const ambiguous = await open()
  assert.equal(ambiguous.getPlayerView().visibleObjects.find(o=>o.id==='gate').command,undefined)
})

test('trusted export pins one module and rejects other entries and JSON checkpoints',async()=>{
  assert.throws(()=>ts.createSession({...trusted,entry:'untrusted.ts'}))
  const s = await json.createSession(orchard)
  s.start()
  const bound = ts.createSession(trusted)
  assert.throws(()=>bound.restore(s.snapshot()))
  assert.equal(bound.getPlayerView().screen,'ready')
})

for (const [name,engine,source] of [['JSON',json,orchard],['TypeScript',ts,trusted]]) {
  const open = callLanguageModel=>engine.createSession(source,{callLanguageModel})
  test(name+' plays locally, keeps game refusals final, and restarts via a fresh factory',async()=>{
    let calls = 0
    const createSession = ()=>open(async()=>{calls++;return plan()})
    const controls = createHostControls(await createSession(),{createSession})
    controls.session.start()
    controls.submit(line(''))
    assert.equal(controls.submit(line('take gate')).status,'blocked')
    for (const text of route.slice(1)) await controls.submit(line(text))
    assert.equal(controls.session.getPlayerView().outcome,'victory')
    controls.undo()
    assert.match(formatReply(controls.redo().parts),/jar of honey/)
    await controls.restart()
    assert.ok(controls.session.getPlayerView().page)
    assert.equal(controls.canUndo,false)
    assert.equal(calls,0)
  })

  test(name+' offers numbered clarification lines in parser order across restore',async()=>{
    const s = await open()
    s.start()
    assert.equal('choices' in s.getPlayerView().input,false)
    for (const command of ['','open gate','east']) s.submit(line(command))
    const question = s.submit(line('examine hive'))
    assert.equal(question.status,'clarify')
    assert.equal(question.turnsSpent,0)
    assert.deepEqual(question.parts,[])
    const input = s.getPlayerView().input
    assert.deepEqual(input,{kind:'line',prompt:'Which hive?',choices:[
      {label:'White hive',text:'1'},{label:'Red hive',text:'2'}
    ]})
    const save = JSON.parse(JSON.stringify(s.snapshot()))
    for (const [index,description] of [/steady humming/,/brass glints/].entries()) {
      const resumed = await open()
      resumed.restore(save)
      const pending = resumed.getPlayerView().input
      assert.deepEqual(pending,input)
      const answer = resumed.submit(line(pending.choices[index].text))
      assert.match(formatReply(answer.parts),description)
      assert.equal('choices' in resumed.getPlayerView().input,false)
    }
  })

  test(name+' requests one whole plan, checkpoints its travel history and restores a choice',async()=>{
    const requests = []
    const call = async request=>{
      requests.push(request)
      return requests.length===1 ? plan(action('open','gate'),action('go','east'))
        : JSON.stringify({choice:'white',actions:[],unresolved:null})
    }
    const s = await open(call)
    s.start()
    const controls = createHostControls(s)
    controls.submit(line(''))
    const result = await controls.submit(line(travel))
    assert.equal(requests.length,1)
    const {input,response} = requests[0]
    assert.equal(JSON.parse(input).command,travel)
    assert.equal(response.name,'propose')
    assert.equal(response.schema.properties.actions.maxItems,7)
    assert.doesNotMatch(input,/gateOpen|brass-key|pending|focus|random|saveVersion/)
    assert.doesNotMatch(JSON.stringify(result),/"action":/)
    assert.equal(result.turnsSpent,2)
    assert.equal(result.results.length,2)
    assert.equal(result.createsUndoPoint,true)
    controls.undo()
    assert.equal(s.getPlayerView().turn,0)
    assert.deepEqual(s.snapshot().state.recent,[])
    controls.redo()
    assert.equal(s.getPlayerView().turn,2)
    controls.submit(line('examine hive'))
    const other = await open(call)
    other.restore(JSON.parse(JSON.stringify(s.snapshot())))
    const answer = await other.submit(line('the pale looking one please'))
    assert.match(formatReply(answer.parts),/steady humming/)
    assert.equal(requests.length,2)
    const question = requests[1]
    assert.deepEqual(question.response.schema.properties.choice.enum,['white','red',null])
    assert.equal(question.response.schema.properties.actions.maxItems,1)
    assert.equal(JSON.parse(question.input).recent[0].steps.length,2)
    assert.doesNotMatch(question.input,/pending|focus|gateOpen/)
    assert.match(formatReply(other.submit(line('examine it')).parts),/steady humming/)
    assert.equal(requests.length,2)
  })

  test(name+' declines malformed or incomplete plans before execution and never invents feedback',async()=>{
    const replies = [
      'bad JSON', plan(action('open','gate'),action(':quit',null)),
      plan(...Array(8).fill(action('open','gate'))),
      plan({...action('open','gate'),extra:'not allowed'}),
      JSON.stringify({actions:[],unresolved:'hidden treasure'}),
      JSON.stringify({actions:[],unresolved:'head east'}),
      new Error('provider unavailable')
    ]
    let calls=0
    const s = await open(async()=>{
      const response = replies[calls++]
      if (response instanceof Error) throw response
      return response
    })
    s.start()
    s.submit(line(''))
    for (const raw of replies) {
      const result = await s.submit(line(travel))
      assert.equal(result.createsUndoPoint,false)
      assert.equal(s.getPlayerView().turn,0)
      assert.equal(formatReply(result.parts),String(raw).includes('head east')
        ? "I don't know how to “head east”." : "I don't understand. Please rephrase.")
    }
    assert.equal(calls,replies.length)
  })

  test(name+' preserves valid interruption and ignores delayed cancelled proposals',async()=>{
    let resolve
    const s = await open(()=>new Promise(r=>{resolve=r}))
    s.start()
    s.submit(line(''))
    const before = s.snapshot()
    const stop = new AbortController()
    const waiting = s.submit(line(travel),{signal:stop.signal})
    assert.throws(()=>s.submit(line('open gate')))
    assert.throws(()=>s.restore(before))
    stop.abort()
    resolve(plan(action('open','gate')))
    await assert.rejects(waiting,{name:'AbortError'})
    assert.deepEqual(s.snapshot(),before)
    const other = await open(async()=>plan(action('take','gate'),action('open','gate')))
    other.restore(before)
    const result = await other.submit(line('take the gate then open it'))
    assert.equal(result.status,'blocked')
    assert.equal(result.results.length,1)
    assert.equal(other.getPlayerView().turn,0)
  })

  test(name+' terminal resumes a question and a victory without another opening',async()=>{
    const s = await open()
    s.start()
    for (const text of ['','open gate','east','examine hive']) s.submit(line(text))
    function resume() {
      const script = `
        import {runTerminal} from 'universal-adventure-interface/terminal'
        import {createSession} from './tests/uai/orchard.ts'
        import {engine,source} from './tests/uai/trusted.ts'
        const session = process.argv[1]==='JSON' ? await createSession() : await engine.createSession(source)
        await runTerminal(session,{mode:'plain',resume:JSON.parse(process.argv[2])})
      `
      return execFileSync(process.execPath,['--input-type=module','-e',script,name,JSON.stringify(s.snapshot())],
        {input:':quit\n',encoding:'utf8'})
    }
    const pending = resume()
    assert.equal(pending.match(/Which hive\?/g)?.length,1)
    assert.doesNotMatch(pending,/Thunder rolls/)
    for (const text of ['white',...route.slice(3)]) s.submit(line(text))
    const ending = resume()
    assert.equal(ending.match(/jar of honey/g)?.length,1)
    assert.match(ending,/Victory!/)
  })
}

test('a quoted answer must match exactly, and no literal or magic word travels in recent steps',async()=>{
  const fixture = {id:'test',title:'Test',start:'hall',initial:{},
    locations:[{id:'hall',name:'Hall',description:'A dial.'}],
    actions:{enter:{literal:true,rules:[{if:{literal:'007'},text:'Right.'}]},
      xyzzy:{magic:true,rules:[{text:'Secret.'}]}}}
  const requests = []
  const s = await json.createSession({entry:'test.json',async read(){return Buffer.from(JSON.stringify(fixture))}},
    {callLanguageModel:async request=>{
      requests.push(request)
      return plan({...action('enter',null),literal:requests.length===1?'7':'007'})
    }})
  s.start()
  const input = line('please dial "007"')
  assert.match(formatReply((await s.submit(input)).parts),/rephrase/)
  assert.equal(s.getPlayerView().turn,0)
  assert.match(formatReply((await s.submit(input)).parts),/Right/)
  await s.submit(line('look and then wait'))
  const {input:query,response} = requests.at(-1)
  assert.doesNotMatch(query,/007|xyzzy|Secret/)
  assert.equal(response.schema.properties.actions.maxItems,7)
  assert.ok(!('literal' in response.schema.properties.actions.items.properties))
})

test('the travel map follows the restored branch and keeps only ten public observations',async()=>{
  const requests = []
  const s = await json.createSession(orchard,{callLanguageModel:async request=>{
    requests.push(JSON.parse(request.input))
    return plan()
  }})
  s.start()
  for (const text of ['','open gate','east']) s.submit(line(text))
  const saved = JSON.parse(JSON.stringify(s.snapshot()))
  await s.submit(line('south'))
  s.restore(saved)
  const before = s.snapshot()
  assert.throws(()=>s.restore({...saved,state:{...saved.state,recent:[{}]}}))
  assert.deepEqual(s.snapshot(),before)
  await s.submit(line('please go back to the courtyard'))
  const locations = requests[0].locations
  assert.deepEqual(locations.map(l=>l.id),['orchard','courtyard'])
  assert.equal(locations[0].exits.find(e=>e.id==='west').destinationId,'courtyard')
  for (let i=0;i<11;i++) s.submit(line('look'))
  await s.submit(line('please go back to the courtyard'))
  assert.equal(requests[1].recent.length,10)
  assert.equal(requests[1].locations,undefined)
})
