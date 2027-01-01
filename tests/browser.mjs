// A hermetic browser check. No website, running service, keys or player accounts.
import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import assert from 'node:assert/strict'
const browser=await chromium.launch(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'})
try {
  const page=await browser.newPage()
  const manifest=JSON.parse(readFileSync('package.json','utf8'))
  const imports=Object.fromEntries(['.','./engine','./helpers'].map(key=>
    [manifest.name+key.slice(1),manifest.exports[key].import.slice('./dist'.length)]))
  const requested=new Set()
  await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    if (url.origin!=='http://localhost') return route.abort()
    if (url.pathname==='/') return route.fulfill({contentType:'text/html',
      body:'<script type="importmap">'+JSON.stringify({imports})+'</script>'})
    const file=url.pathname.slice(1)
    requested.add(file)
    if (file==='adventure.cak.json') return route.fulfill({contentType:'application/json',
      body:readFileSync('examples/orchard/adventure.cak.json')})
    if (file==='orchard.js') return route.fulfill({contentType:'text/javascript',
      body:stripTypeScriptTypes(readFileSync('examples/orchard/game.cak.ts','utf8'))})
    if (!/^src\/(?:[a-z-]+\/)*[a-z-]+\.js$/.test(file)) return route.abort()
    return route.fulfill({contentType:'text/javascript',body:readFileSync('dist/'+file)})
  })
  await page.goto('http://localhost/')
  // A presentation-only page can load the helpers without fetching the game engine.
  const preview=await page.evaluate(async()=>{
    const {formatReply}=await import('classic-adventure-kit/helpers')
    return formatReply([{type:'text',text:'Ready.'}])
  })
  assert.equal(preview,'Ready.')
  for(const file of requested) if(file.endsWith('.js'))
    assert.match(file,/^src\/(helpers|commands|parser|action|vocabulary|reply|format|presentation)\.js$/)
  const pending = await page.evaluate(async()=>{
    const {engine}=await import('classic-adventure-kit/engine')
    const source={entry:'adventure.cak.json',read:async path=>new Uint8Array(await (await fetch(path)).arrayBuffer())}
    const session=await engine.createSession(source)
    session.start()
    for(const text of ['','open gate','east','examine hive']) session.submit({kind:'line',text})
    return JSON.stringify(session.snapshot())
  })
  await page.reload()
  const answer=await page.evaluate(async save=>{
    const {engine}=await import('classic-adventure-kit/engine')
    const session=await engine.createSession({entry:'adventure.cak.json',
      read:async path=>new Uint8Array(await (await fetch(path)).arrayBuffer())})
    session.restore(JSON.parse(save))
    return [session.getPlayerView().input.prompt,session.submit({kind:'line',text:'white'}).parts]
  },pending)
  assert.match(answer[0],/Which hive\?/)
  assert.match(answer[1][0].text,/steady humming/)
  for(const json of [true,false]) {
    const result=await page.evaluate(async(json)=>{
      const {loadRules}=await import('classic-adventure-kit')
      const {aboutEngine,createSession}=await import('classic-adventure-kit/engine')
      const {createParser,formatReply,panelEntry,runCommand}=await import('classic-adventure-kit/helpers')
      const game=json? loadRules(await (await fetch('/adventure.cak.json')).json()) : (await import('/orchard.js')).default
      const s=createSession(game)
      const opening=s.start()
      runCommand(s,'open gate')
      const arrival=runCommand(s,'e')
      const orchard=s.getPlayerView()
      const look=runCommand(s,'look')
      runCommand(s,'lift roof')
      const first=runCommand(s,'examine hive')
      localStorage.setItem('save',JSON.stringify(s.snapshot()))
      const other=createSession(game)
      const restored=other.restore(JSON.parse(localStorage.getItem('save')))
      const {question}=other.getPlayerView()
      const parsed=createParser().parse('white',other.getParserContext())
      if (parsed.kind!=='actions') throw Error('Expected a resolved hive')
      const answer=other.executeLine(parsed.actions)
      for(const command of ['take key','south','give key','north']) runCommand(other,command)
      const finish=runCommand(other,'fix roof')
      const undo=other.undo()
      return {
        engine:aboutEngine(), opening:opening.parts.at(-1), arrival:arrival.parts.at(-1), orchard,
        beside:panelEntry(arrival,orchard.location).besideScene?.text,
        look:look.parts.at(-1), story:panelEntry(look,orchard.location).text,
        first:first.status, question, actions:parsed.actions, answer:formatReply(answer.parts),
        restore:[restored.status,formatReply(restored.parts)], finish:finish.outcome,
        undo:[undo.status,formatReply(undo.parts),other.getPlayerView().turn]
      }
    },json)
    assert.deepEqual(result.engine,{type:'classic',version:JSON.parse(readFileSync('package.json','utf8')).version})
    assert.equal(result.opening.source,'automatic')
    assert.equal(result.orchard.location.id,'orchard')
    const {location,visibleObjects,exits}=result.orchard
    const snapshot={...location,visibleObjects,exits}
    assert.deepEqual(result.arrival,{type:'location',source:'automatic',location:snapshot})
    assert.equal(result.beside,'')
    assert.deepEqual(result.look,{type:'location',source:'reply',location:snapshot})
    assert.ok(result.story.includes(location.description))
    assert.equal(result.first,'clarify')
    assert.deepEqual(result.restore,['ok',''])
    assert.match(result.question.prompt,/Which hive\?/)
    assert.deepEqual(result.question.choices.map(c=>c.id).sort(),['red','white'])
    assert.deepEqual(result.actions,[{verb:'examine',noun:'white'}])
    assert.match(result.answer,/Two leather straps.*wooden lid.*steady humming/)
    assert.equal(result.finish,'victory')
    assert.deepEqual(result.undo,['ok','',7])
  }
  console.log('Chrome ran both Orchard editions offline, including arrival, LOOK, save, restore, clarification, win and undo.')
} finally {await browser.close()}
