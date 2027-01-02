import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { engine } from '../src/uai.ts'

const entry = 'orchard.cak.json'
const bytes = await readFile(new URL('../examples/orchard/adventure.cak.json',import.meta.url))
const source = {entry,async read(path:string) { assert.equal(path,entry); return bytes }}
const line = (text:string) => ({kind:'line',text})
const open = () => engine.createSession(source)
const copy = <T>(value:T):T => JSON.parse(JSON.stringify(value))

function scene(s:Awaited<ReturnType<typeof open>>) {
  const view = s.getPlayerView()
  assert.ok('location' in view)
  return view
}

test('Classic UAI opens portable bytes, waits at the page and presents only public state',async()=>{
  const s = await open()
  assert.equal(engine.id,'classic-adventure-kit/engine')
  assert.equal(engine.apiVersion,1)
  assert.equal(s.gameId,'orchard')
  assert.deepEqual(s.requires,[])
  assert.deepEqual(s.getPlayerView(),{screen:'ready',title:'The Orchard',input:{kind:'none'}})
  assert.throws(()=>s.submit(line('e')))
  const first = s.start()
  assert.equal(first.parts[0].type,'page')
  assert.deepEqual(first.parts[0],s.getPlayerView().page)
  assert.throws(()=>s.start())
  const page = copy(s.snapshot())
  const restored = await open()
  restored.restore(page)
  assert.deepEqual(restored.getPlayerView(),s.getPlayerView())
  const start = await restored.submit(line(''))
  assert.equal(start.createsUndoPoint,false)
  assert.equal(start.parts.at(-1)?.type,'location')
  assert.equal(scene(restored).turn,0)
  const before = restored.snapshot()
  assert.throws(()=>restored.submit({kind:'key'}))
  assert.throws(()=>restored.submit(line('open gate'),{signal:AbortSignal.abort()}))
  const view = scene(restored)
  assert.doesNotMatch(JSON.stringify(view),/gateOpen|brass-key|random|pending|focus/)
  assert.equal(view.visibleObjects?.find(o=>o.id==='gate')?.command,'examine Iron gate')
  view.visibleObjects?.pop()
  assert.notDeepEqual(view,restored.getPlayerView())
  assert.deepEqual(restored.snapshot(),before)
  assert.equal(s.getPlayerView().page?.type,'page')
})

test('Classic UAI preserves native refusal, questions, pronouns, undo decisions and location sources',async()=>{
  const s = await open()
  s.start()
  const enter = (text:string) => s.submit(line(text))
  enter('')
  assert.equal((await enter('east')).status,'blocked')
  assert.equal((await enter('open gate then east')).createsUndoPoint,false)
  assert.equal(scene(s).turn,0)
  assert.equal((await enter('ope gat')).createsUndoPoint,true)
  const command = scene(s).exits?.[0].command
  assert.equal(command,'go east')
  const arrival = (await enter(command!)).parts.at(-1)
  assert.ok(arrival?.type==='location' && arrival.source==='automatic')
  const look = await enter('look')
  const room = look.parts.at(-1)
  assert.ok(room?.type==='location' && room.source==='reply')
  assert.equal(look.createsUndoPoint,false)
  const question = await enter('examine hive')
  assert.equal(question.status,'clarify')
  assert.equal(question.createsUndoPoint,false)
  assert.deepEqual(question.parts,[])
  const saved = copy(s.snapshot())
  const fresh = await open()
  fresh.restore(saved)
  assert.deepEqual(fresh.getPlayerView(),s.getPlayerView())
  assert.match(JSON.stringify(fresh.getPlayerView().input),/Which hive\?/)
  assert.match(JSON.stringify((await fresh.submit(line('white'))).parts),/steady humming/)
  assert.match(JSON.stringify((await enter('red')).parts),/brass glints/)
  s.restore(saved)
  assert.deepEqual(copy(s.snapshot()),saved)
  s.restore(copy(fresh.snapshot()))
  assert.match(JSON.stringify((await enter('examine it')).parts),/steady humming/)
})

test('Classic UAI rejects wrong builds, editions and broken saves without losing a running position',async()=>{
  const s = await open()
  s.start()
  s.submit(line(''))
  s.submit(line('open gate'))
  const good = copy(s.snapshot())
  const conflict = {code:'UAI_INCOMPATIBLE_SAVE'}
  for (const change of [
    {engine:'alternate/engine'}, {edition:'other'}, {build:'0'.repeat(64)},
    {position:{...good.state.position,game:'elsewhere'}},
    {position:{...good.state.position,saveVersion:good.state.position.saveVersion+1}}
  ]) {
    assert.throws(()=>s.restore({...good,state:{...good.state,...change}}),conflict)
    assert.deepEqual(copy(s.snapshot()),good)
  }
  assert.throws(()=>s.restore({...good,formatVersion:99}),conflict)
  for (const bad of [
    {formatVersion:2,state:null}, {...good,state:{...good.state,build:'truncated'}},
    {...good,state:{...good.state,position:{...good.state.position,locationId:'missing'}}},
    {...good,state:{...good.state,edition:undefined}}
  ]) {
    assert.throws(()=>s.restore(bad),error=>error instanceof Error && !('code' in error))
    assert.deepEqual(copy(s.snapshot()),good)
  }
  const listing = {entry,edition:'json',id:'orchard',engine:engine.id}
  await assert.rejects(engine.createSession({...source,listing:{...listing,engine:'other'}}))
  await assert.rejects(engine.createSession({...source,listing:{...listing,edition:'  '}}))
  await assert.rejects(engine.createSession({...source,listing:{...listing,id:'other'}}))
  const listed = await engine.createSession({...source,listing})
  assert.throws(()=>listed.restore(good),conflict)
  const changed = await engine.createSession({entry,async read(){return Buffer.from(bytes.toString()+' ')}})
  assert.throws(()=>changed.restore(good),conflict)
  s.submit(line('east'))
  assert.equal(scene(s).location?.id,'orchard')
})
