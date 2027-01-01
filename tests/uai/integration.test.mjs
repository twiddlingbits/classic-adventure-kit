import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cp, mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createHostControls, formatReply } from 'universal-adventure-interface'
import { openGame, listEngines } from 'universal-adventure-interface/node'
import { createTerminalHost } from 'universal-adventure-interface/terminal'
import { createSession, orchard } from './orchard.ts'

const line = text=>({kind:'line',text})
const route = ['','open gate','east','examine hive','white','examine it','look',
  'lift roof','get key','south','give key','north','fix roof']

test('shared history restores questions and branches without creating a second stack',async()=>{
  const controls = createHostControls(await createSession(),{createSession})
  const send = text=>controls.submit(line(text))
  const view = ()=>controls.session.getPlayerView()
  controls.session.start()
  await controls.save('title')
  send('')
  assert.equal(controls.canUndo,false)
  send('open gate')
  send('east')
  send('examine hive')
  await controls.save('hives')
  send('white')
  send('lift roof')
  controls.undo()
  assert.equal(view().turn,2)
  assert.match(formatReply(send('examine it').parts),/steady humming/)
  assert.equal(controls.canRedo,true)
  controls.redo()
  assert.equal(view().turn,3)
  controls.undo()
  send('west')
  assert.equal(controls.canRedo,false)
  await controls.restart()
  assert.ok(view().page)
  assert.equal(controls.canUndo,false)
  await controls.load('hives')
  assert.match(view().input.prompt,/Which hive\?/)
  assert.match(formatReply(send('red').parts),/brass glints/)
  await controls.load('title')
  assert.ok(view().page)
})

test('unmodified UAI panel keeps the destination for quiet arrival and the whole LOOK',async()=>{
  const host = createTerminalHost(await createSession(),{createSession})
  host.start()
  host.input('')
  host.input('open gate')
  const arrival = host.input('east')
  assert.match(arrival.text,/Under a pear tree/)
  assert.equal(arrival.besideScene.text,'The orchard')
  assert.match(host.input('look').besideScene.text,/Under a pear tree/)
  host.close()
})

test('public terminal plays through a pipe and displays the pending question once',()=>{
  const out = execFileSync(process.execPath,['tests/uai/orchard.ts','plain'],{
    input:[...route,':undo',':redo',':quit',''].join('\n'),encoding:'utf8'
  })
  assert.equal(out.match(/Which hive\?/g)?.length,1)
  assert.match(out,/jar of honey[\s\S]*Victory![\s\S]*Move undone.[\s\S]*Move redone.[\s\S]*jar of honey[\s\S]*Victory!/)
  assert.doesNotMatch(out,/\x1b/)
})

test('each checkpoint continues in a fresh Node process without start or previous lines',async()=>{
  const live = await createSession()
  live.start()
  const worker = String.raw`
    import { readFileSync } from 'node:fs'
    import { createSession } from './tests/uai/orchard.ts'
    const {save,text}=JSON.parse(readFileSync(0,'utf8'))
    const session=await createSession()
    session.restore(save)
    const before=session.getPlayerView()
    const reply=text===undefined ? null : session.submit({kind:'line',text})
    console.log(JSON.stringify({before,reply,after:session.getPlayerView(),save:session.snapshot()}))
  `
  let save = live.snapshot()
  for (const text of [...route,undefined]) {
    const cold = JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',worker],
      {input:JSON.stringify({save,text}),encoding:'utf8'}))
    const before = live.getPlayerView()
    const reply = text===undefined ? null : live.submit(line(text))
    assert.deepEqual(cold,JSON.parse(JSON.stringify({before,reply,after:live.getPlayerView(),save:live.snapshot()})))
    save = cold.save
  }
  assert.equal(live.getPlayerView().turn,8)
  assert.equal(live.getPlayerView().outcome,'victory')
  assert.deepEqual(live.getPlayerView().input,{kind:'none'})
  assert.throws(()=>live.submit(line('look')))
  const restored = (await createSession()).restore(save)
  assert.equal(restored.outcome,'victory')
  assert.equal(restored.turnsSpent,0)
  assert.match(formatReply(restored.parts),/jar of honey/)
})

test('openGame discovers only .cak.json and accepts explicit JSON and listed editions',async t=>{
  const project = await mkdtemp(join(tmpdir(),'classic-launcher-'))
  t.after(()=>rm(project,{recursive:true,force:true}))
  const kit = join(project,'node_modules','classic-adventure-kit')
  await mkdir(kit,{recursive:true})
  await cp('package.json',join(kit,'package.json'))
  await cp('dist/src',join(kit,'dist/src'),{recursive:true})
  await writeFile(join(project,'package.json'),JSON.stringify({dependencies:{'classic-adventure-kit':'*'}}))
  const engine = 'classic-adventure-kit/engine'
  const options = {project,approvedEngines:[engine]}
  const file = join(project,'orchard.cak.json')
  const ordinary = join(project,'adventure.json')
  const listing = join(project,'listing.json')
  const bytes = await orchard.read(orchard.entry)
  await writeFile(file,bytes)
  await writeFile(ordinary,bytes)
  await writeFile(listing,JSON.stringify({id:'orchard',entry:'adventure.json',engine,edition:'json'}))
  assert.deepEqual(await listEngines(options),[{engine,extensions:['.cak.json']}])
  await assert.rejects(openGame(ordinary,options),/No engine/)
  for (const s of [await openGame(file,options),await openGame(ordinary,{...options,engine}),await openGame(listing,options)]) {
    assert.equal(s.getPlayerView().screen,'ready')
    s.start()
    for (const text of route) s.submit(line(text))
    assert.equal(s.getPlayerView().outcome,'victory')
  }
})
