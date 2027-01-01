import assert from 'node:assert/strict'
import { installOrchard } from './packed-orchard.mjs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { GameSelectionRequired, openGame, listEngines } from 'universal-adventure-interface/node'
import { createHostControls } from 'universal-adventure-interface'
import { runServer } from 'universal-adventure-interface/server'
import { playOverHttp } from './server.mjs'
import { playFromPicker } from './picker.mjs'

test('packed Orchard uses the same host for JSON and reviewed TypeScript',async t=>{
  const project = await mkdtemp(join(tmpdir(),'classic-bound-'))
  t.after(()=>rm(project,{recursive:true,force:true,maxRetries:3}))
  const {engine,json,factories} = await installOrchard(project)
  const options = {project,approvedEngines:[json,engine]}
  assert.deepEqual(await listEngines(options),[{engine:json,extensions:['.cak.json']}])
  // Listing the choices requires no approval to execute either engine.
  await assert.rejects(openGame('orchard-demo',{project,approvedEngines:[]}),error=>{
    assert.ok(error instanceof GameSelectionRequired)
    assert.deepEqual(error.games,['rules','code'])
    assert.deepEqual(error.listings.map(l=>[l.title,l.edition,l.engine]),[
      ['The Orchard','json',json],['The Orchard','typescript',engine]
    ])
    return true
  })
  await assert.rejects(openGame('orchard-demo',{project,game:'code',approvedEngines:[json]}),/Unapproved engine/)
  const unknown = join(project,'other.cak.ts')
  await writeFile(unknown,"throw Error('Unexpected execution')")
  await assert.rejects(openGame(unknown,options),/No engine/)
  await assert.rejects(openGame(unknown,{...options,engine}),/Unexpected entry/)
  await assert.rejects(openGame(unknown,{...options,engine:json}),/Expected JSON data/)

  for (const [edition,createSession] of Object.entries(factories)) {
    await t.test(edition+' opens independent sessions and restarts at the title',async()=>{
      const session = await createSession()
      const other = await createSession()
      assert.equal(session.getPlayerView().screen,'ready')
      session.start()
      const controls = createHostControls(session,{createSession})
      for (const text of ['','open gate','east','lift roof','get key','south','give key','north','fix roof'])
        await controls.submit({kind:'line',text})
      assert.equal(session.getPlayerView().outcome,'victory')
      assert.equal(other.getPlayerView().screen,'ready')
      const wrong = await (edition==='json' ? factories.typescript() : factories.json())
      assert.throws(()=>wrong.restore(session.snapshot()))
      assert.equal(wrong.getPlayerView().screen,'ready')
      await controls.restart()
      assert.ok(controls.session.getPlayerView().page)
    })
    await t.test(edition+' recovers a question, history and victory through the shared server',async t=>{
      const server = await runServer({createSession})
      t.after(()=>server.close())
      await playOverHttp(server.url)
    })
  }
  await t.test('the shared browser picker starts only the selected edition',t=>playFromPicker(t,factories))
})
