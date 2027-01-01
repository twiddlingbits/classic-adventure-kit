import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { openGame, listEngines } from 'universal-adventure-interface/node'
import { createHostControls } from 'universal-adventure-interface'

test('a reviewed package pins compiled Orchard without claiming TypeScript files',async t=>{
  const project = await mkdtemp(join(tmpdir(),'classic-bound-'))
  t.after(()=>rm(project,{recursive:true,force:true,maxRetries:3}))
  const source = join(project,'author')
  await mkdir(source)
  const npm = (cwd,...args)=>execFileSync(process.execPath,[process.env.npm_execpath,...args,
    '--offline','--ignore-scripts','--no-audit','--no-fund'],{cwd,encoding:'utf8',windowsHide:true})
  function pack(dir) {
    const [archive] = JSON.parse(npm(dir,'pack','--json','--pack-destination',project))
    return join(project,archive.filename)
  }
  await writeFile(join(project,'package.json'),'{"private":true}')
  npm(project,'install',pack(process.cwd()))
  const kit = join(project,'node_modules','classic-adventure-kit')
  const engine = 'orchard-typescript/engine'
  await writeFile(join(source,'package.json'),JSON.stringify({
    name:'orchard-typescript',version:'1.0.0',type:'module',
    exports:{'./engine':'./engine.js'},files:['engine.js','dist','listing.json'],
    peerDependencies:{'classic-adventure-kit':'*'},uai:{listings:{orchard:'./listing.json'}}
  }))
  await writeFile(join(source,'listing.json'),JSON.stringify({
    id:'orchard',engine,edition:'classic',entry:'dist/game.cak.js'
  }))
  // The author builds this fixed, reviewed module before packing it.
  await cp(join(kit,'examples/orchard/game.cak.ts'),join(source,'game.cak.ts'))
  execFileSync(process.execPath,[resolve('node_modules/typescript/bin/tsc'),'--ignoreConfig',
    'game.cak.ts','--module','nodenext','--target','es2023','--outDir','dist'],{cwd:source,windowsHide:true})
  await writeFile(join(source,'engine.js'),[
    "import game from './dist/game.cak.js'",
    "import { bindAdventure } from 'classic-adventure-kit/engine'",
    "export const engine = bindAdventure(game,{id:'orchard-typescript/engine',entry:'dist/game.cak.js',build:'1.0.0'})"
  ].join('\n'))
  npm(project,'install',pack(source))
  const options = {project,approvedEngines:[engine,'classic-adventure-kit/engine']}
  assert.deepEqual(await listEngines(options),[{engine:'classic-adventure-kit/engine',extensions:['.cak.json']}])
  const open = ()=>openGame('orchard-typescript',options)
  const session = await open()
  assert.equal(session.getPlayerView().screen,'ready')
  session.start()
  const controls = createHostControls(session,{createSession:open})
  for (const text of ['','open gate','east','lift roof','get key','south','give key','north','fix roof'])
    await controls.submit({kind:'line',text})
  assert.equal(session.getPlayerView().outcome,'victory')
  await controls.restart()
  assert.ok(controls.session.getPlayerView().page)
  const unknown = join(project,'other.cak.ts')
  await writeFile(unknown,"throw Error('Unexpected execution')")
  await assert.rejects(openGame(unknown,options),/No engine/)
  await assert.rejects(openGame(unknown,{...options,engine}),/Unexpected entry/)
  await assert.rejects(openGame(unknown,{...options,engine:'classic-adventure-kit/engine'}),/Expected JSON data/)
})
