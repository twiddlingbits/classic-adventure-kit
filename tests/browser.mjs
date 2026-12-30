// A hermetic browser check. No website, running service, keys or player accounts.
import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import assert from 'node:assert/strict'
const browser=await chromium.launch(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'})
try {
  const page=await browser.newPage()
  await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    if (url.origin!=='http://localhost') return route.abort()
    if (url.pathname==='/') return route.fulfill({contentType:'text/html',
      body:'<script type="importmap">{"imports":{"classic-adventure-kit":"/src/index.js"}}</script>'})
    const file=url.pathname.slice(1)
    if (file==='adventure.json') return route.fulfill({contentType:'application/json',
      body:readFileSync('examples/orchard/adventure.json')})
    if (file==='orchard.js') return route.fulfill({contentType:'text/javascript',
      body:stripTypeScriptTypes(readFileSync('examples/orchard/game.ts','utf8'))})
    if (!/^src\/(?:[a-z-]+\/)*[a-z-]+\.js$/.test(file)) return route.abort()
    return route.fulfill({contentType:'text/javascript',body:readFileSync('dist/'+file)})
  })
  await page.goto('http://localhost/')
  for(const json of [true,false]) {
    const result=await page.evaluate(async(json)=>{
      const {createSession,loadRules}=await import('classic-adventure-kit')
      const game=json? loadRules(await (await fetch('/adventure.json')).json()) : (await import('/orchard.js')).default
      const s=createSession(game)
      s.start()
      for(const command of ['open gate','e','lift roof']) s.submit(command)
      const first=s.submit('examine hive')
      localStorage.setItem('save',JSON.stringify(s.snapshot()))
      const other=createSession(game)
      other.restore(JSON.parse(localStorage.getItem('save')))
      const answer=other.submit('white').text
      for(const command of ['take key','south','give key','north']) other.submit(command)
      return [first.status,answer,other.submit('fix roof').outcome,other.undo().status,other.getPlayerView().turn]
    },json)
    assert.deepEqual(result,['clarify','Two leather straps hold the white lid snug. A steady humming comes from inside.','victory','ok',7])
  }
  console.log('Chrome ran both Orchard editions offline, including save, restore, clarification, win and undo.')
} finally {await browser.close()}
