import assert from 'node:assert/strict'
import { once } from 'node:events'
import { Worker } from 'node:worker_threads'
import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, rmSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'

// Use only the newly packed artifact. Keep the scratch project isolated from checkout imports.
const root=resolve('.local')
mkdirSync(root,{recursive:true})
const parent=mkdtempSync(join(root,'consumer-'))
const cwd=join(parent,'orchard')
const env={...process.env}
let registry
const npm=(args,where=cwd,input='')=>execFileSync(process.execPath,[process.env.npm_execpath,...args],{
  cwd:where,env,encoding:'utf8',input,windowsHide:true,timeout:60000,stdio:'pipe'
})
try {
  const [pack]=JSON.parse(npm(['pack','--ignore-scripts','--json','--pack-destination',parent],process.cwd()))
  const shipped=pack.files.map(f=>f.path)
  for (const path of ['dist/cli/main.js','dist/src/commands.js','dist/src/commands.d.ts','dist/src/host-interface.d.ts','README.md','docs/guides.json'])
    assert.ok(shipped.includes(path), 'Missing '+path)
  const orchardFiles=['adventure.cak.json','game.cak.ts','game.test.ts',
    ...readdirSync('examples/orchard/tests').filter(f=>f.endsWith('.json')).map(f=>'tests/'+f)]
  assert.deepEqual(shipped.filter(f=>f.startsWith('examples/') || /(^|\/)(game\.cak\.ts|adventure\.cak\.json)$/.test(f)).sort(),
    orchardFiles.map(f=>'examples/orchard/'+f).sort(), 'Ship The Orchard in both formats with all its tests')
  assert.ok(shipped.every(f=>!f.startsWith('dist/') || /^dist\/(src|cli)\//.test(f)))
  const sections=JSON.parse(readFileSync('docs/guides.json','utf8'))
  for (const [page] of sections.flatMap(section=>section.pages))
    assert.ok(shipped.includes('docs/'+page+'.md'), 'Missing guide '+page)
  assert.ok(!shipped.some(f=>f.startsWith('games/')||f.startsWith('tests/')||f.includes('.local/')||f.endsWith('.log')))
  // Install the candidate through the same command an author uses, before publication.
  const sourceKit=JSON.parse(readFileSync('package.json','utf8'))
  const archive=join(parent,pack.filename)
  registry=new Worker(new URL('./starter-registry.mjs',import.meta.url),{workerData:{manifest:sourceKit,archive}})
  const [origin]=await once(registry,'message')
  Object.assign(env,{npm_config_registry:origin,npm_config_cache:join(parent,'npm-cache'),
    npm_config_offline:'false',npm_config_fetch_retries:'0',npm_config_update_notifier:'false'})
  // Keep npm from treating the enclosing kit checkout as the requested package.
  writeFileSync(join(parent,'package.json'), '{"private":true}')
  const create=['exec','--yes','--','classic-adventure-kit','create']
  assert.match(npm([...create,'orchard'],parent),/npx cak play --ansi/)
  const project=JSON.parse(readFileSync(join(cwd,'package.json'),'utf8'))
  assert.equal(project.private,true)
  assert.equal(project.dependencies[sourceKit.name],sourceKit.version)
  const lock=JSON.parse(readFileSync(join(cwd,'package-lock.json'),'utf8')).packages['node_modules/'+sourceKit.name]
  assert.equal(lock.version,sourceKit.version)
  assert.equal(new URL(lock.resolved).origin,origin)
  const other=join(parent,'my-game')
  npm([...create,'my-game'],parent)
  assert.equal(JSON.parse(readFileSync(join(other,'adventure.cak.json'),'utf8')).id,'my-game')
  assert.match(readFileSync(join(other,'game.cak.ts'),'utf8'),/id: 'my-game'/)
  assert.equal(npm(['exec','--offline','--','cak','test','--both'],other).match(/4\/4 walkthroughs passed/g)?.length,2)
  writeFileSync(join(other,'game.cak.ts'),'private edit')
  assert.throws(()=>npm([...create,'my-game'],parent),/already exists/)
  assert.equal(readFileSync(join(other,'game.cak.ts'),'utf8'),'private edit')
  for(const path of orchardFiles) assert.deepEqual(readFileSync(join(cwd,path)),readFileSync(join('examples/orchard',path)))
  assert.ok(readFileSync(join(cwd,'AGENTS.md'),'utf8').includes('npx cak guide'))
  const kit=join(cwd,'node_modules','classic-adventure-kit')
  const commandsGuide=readFileSync(join(kit,'docs','commands.md'),'utf8')
  const openMeaning=JSON.parse(readFileSync(join(cwd,'adventure.cak.json'),'utf8')).actions.open.meaning
  assert.ok(commandsGuide.includes('> '+openMeaning), 'Explain OPEN using the shipped Orchard meaning')
  assert.ok(readFileSync(join(cwd,'game.cak.ts'),'utf8').includes(openMeaning))
  for(const page of ['json-reference','typescript-actions','puzzle-design'])
    assert.ok(readFileSync(join(kit,'docs',page+'.md'),'utf8').includes('commands.md#help-the-ai-parser-understand-your-game'))
  assert.ok(commandsGuide.includes('### Help the AI parser understand your game'))
  const manifest=JSON.parse(readFileSync(join(kit,'package.json'),'utf8'))
  const entries=JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',`
    import * as authoring from 'classic-adventure-kit'
    import * as engine from 'classic-adventure-kit/engine'
    import * as helpers from 'classic-adventure-kit/helpers'
    console.log(JSON.stringify([authoring,engine,helpers].map(api=>Object.keys(api).sort())))
  `],{cwd,encoding:'utf8',windowsHide:true}))
  assert.deepEqual(entries,[
    ['defineGame','loadRules'],
    ['aboutEngine','bindAdventure','createSession','engine'],
    ['createParser','formatPart','formatReply','panelEntry','permitsAction','publicBriefing','runCommand','runParsed']
  ])
  execFileSync(process.execPath,['--input-type=module','-e',`
    import assert from 'node:assert/strict'
    import {bindAdventure} from 'classic-adventure-kit/engine'
    import game from './game.cak.ts'
    const engine=bindAdventure(game,{id:'orchard/engine',entry:'game.cak.ts',build:'local'})
    const source={entry:'game.cak.ts',read(){ throw Error('No code from bytes') }}
    const play=()=>engine.createSession(source)
    const session=play()
    session.start()
    session.submit({kind:'line',text:''})
    session.submit({kind:'line',text:'open gate'})
    assert.equal(session.getPlayerView().turn,1)
    assert.equal(play().getPlayerView().screen,'ready')
  `],{cwd,windowsHide:true,stdio:'inherit'})
  writeFileSync(join(cwd,'imports.ts'),`
    import type { Game, Variables } from 'classic-adventure-kit'
    import { createSession, type Session, type Snapshot, type PlayerView } from 'classic-adventure-kit/engine'
    import { panelEntry, type PanelEntry } from 'classic-adventure-kit/helpers'
    // @ts-expect-error Session APIs belong to /engine.
    import { createSession as oldSession } from 'classic-adventure-kit'
    // @ts-expect-error Display helpers belong to /helpers.
    import { formatReply as oldFormatter } from 'classic-adventure-kit/engine'
    function play<S extends Variables>(game: Game<S>) {
      const session: Session<S> = createSession(game)
      const opening = session.start()
      const view: PlayerView = session.getPlayerView()
      const entry: PanelEntry = panelEntry(opening, view.location)
      const save: Snapshot<S> = session.snapshot()
      return { entry, save }
    }
  `)
  const failed=spawnSync(process.execPath,[join(kit,manifest.bin.cak),'create','incomplete'],{
    cwd:parent,env:{...env,npm_config_package_lock_only:'true'},encoding:'utf8',windowsHide:true,timeout:60000
  })
  assert.equal(failed.status,1)
  assert.match(failed.stderr,/Run npm install/)
  assert.doesNotMatch(failed.stdout,/npx cak play/)
  assert.ok(readFileSync(join(parent,'incomplete','game.cak.ts'),'utf8').includes("id: 'incomplete'"))
  assert.equal(manifest.bin.cak,'dist/cli/main.js')
  assert.equal(manifest.name,'classic-adventure-kit')
  assert.equal(manifest.publishConfig.registry,'https://registry.npmjs.org/')
  assert.equal(manifest.publishConfig.access,'public')
  assert.deepEqual(readFileSync(join(kit,'README.md')),readFileSync('README.md'))
  const readme=readFileSync(join(kit,'README.md'),'utf8')
  for (const file of ['game.cak.ts','adventure.cak.json'])
    assert.ok(readme.includes('lantern-games/the-hollow-that-answers-classic/'+file), 'Missing catalog path to '+file)
  const quickStart = readme.replaceAll('\r','').split('```sh\n')[1].split('```')[0].trim().split('\n')
  assert.deepEqual(quickStart, ['npx -y classic-adventure-kit create orchard','cd orchard','npx cak play --ansi'])
  const adventurePrompt = readme.match(/`npx -y classic-adventure-kit create ([a-z-]+)`/)
  assert.ok(adventurePrompt, 'Missing project setup command in the authoring prompt')
  const folder = adventurePrompt[1]
  assert.match(npm([...create,folder],parent),/npx cak play --ansi/)
  assert.match(npm(['exec','--offline','--','cak','play','--ansi'],join(parent,folder),'quit\n'),/The Orchard/)
  assert.deepEqual(readFileSync(join(kit,manifest.bin.cak)),readFileSync(manifest.bin.cak))
  const play = quickStart[2].split(' ').slice(1)
  assert.match(npm(['exec','--offline','--',...play],cwd,'examine gate\nquit\n'),/latch/i)
  assert.match(npm(['start'],cwd,'examine gate\nquit\n'),/latch/i)
  assert.match(npm(['run','check']),/Opened .*adventure\.cak\.json/)
  assert.match(npm(['test']),/4\/4 walkthroughs passed/)
  const guide = readFileSync(join(kit,'docs/authoring.md'),'utf8').replaceAll('\r','')
  const intro = guide.split('```sh\n')[1].split('```')[0]
  assert.deepEqual(intro.trim().split('\n'),quickStart.slice(0,2))
  const prompt = guide.match(/^Run npx -y classic-adventure-kit create .+$/m)?.[0]
  assert.ok(prompt && readme.includes(prompt))
  assert.equal(execFileSync(process.execPath,['-p',"require('classic-adventure-kit/package.json').version"],
    {cwd,encoding:'utf8',windowsHide:true}).trim(),manifest.version)
  // A new system file needs a pointer to its behavior in the shipped guides.
  const map=readFileSync(join(kit,'docs','architecture.md'),'utf8').split('### Source map')[1].split('## From one line')[0]
  for (const folder of ['src','cli']) {
    const section=map.split('Source under `'+folder+'/`')[1].split('Source under')[0]
    for (const path of readdirSync(folder,{recursive:true}).filter(p=>p.endsWith('.ts')))
      assert.ok(section.includes('`'+path.replaceAll('\\','/')+'`'), 'Missing guide for '+path)
  }
  for (const file of ['game.cak.ts','adventure.cak.json']) {
    const log=file+'.log'
    npm(['exec','--offline','--','cak','p',file,'--log',log],cwd,
      'ex gate\n/note Short command\nexamine grille\nquit\n')
    assert.match(readFileSync(join(cwd,log),'utf8'),
      /ex gate[\s\S]*unknown[\s\S]*Player note \| #1 .*Short command[\s\S]*"noun":"gate"[\s\S]*latch/i)
  }
  const run=(op,input='')=>npm(['exec','--offline','--','cak',op,'game.cak.ts'],cwd,input)
  const moves='open gate\neast\nlook under roof\ntake key\nsouth\ngive key\nnorth\nfix roof\n'
  for (const op of ['p','play']) assert.match(run(op,moves),/VICTORY/)
  for (const op of ['t','test']) assert.match(run(op),/4\/4 walkthroughs passed/)
  const jsonRun=(op,input='')=>npm(['exec','--offline','--','cak',op,'adventure.cak.json'],cwd,input)
  assert.match(jsonRun('play',moves),/VICTORY/)
  assert.match(jsonRun('test'),/4\/4 walkthroughs passed/)
  execFileSync(process.execPath,['--test','game.test.ts'],{cwd,windowsHide:true})
  // Every printed TS or JSON block must have a consumer below, including small fragments.
  const snippets=new Map()
  const descriptions=new Set()
  for (const [page] of sections.flatMap(section=>section.pages)) {
    const guide=readFileSync(join(kit,'docs',page+'.md'),'utf8').replaceAll('\r','')
    assert.equal(guide,readFileSync(join('docs',page+'.md'),'utf8').replaceAll('\r',''),page)
    const header=guide.match(/^---\n([\s\S]*?)\n---\n/)?.[1]
    const title=header?.match(/^title: (.+)$/m)?.[1]?.trim()
    const description=header?.match(/^description: (.+)$/m)?.[1]?.trim()
    assert.ok(title && title===guide.match(/^# (.+)$/m)?.[1],page+' needs a title matching its heading')
    assert.ok(description && !descriptions.has(description),page+' needs a unique guide description')
    descriptions.add(description)
    for (const [,lang,body] of guide.matchAll(/^```(ts|json|js)\n([\s\S]*?)^```$/gm)) {
      const key=page+'.'+lang
      if (!snippets.has(key)) snippets.set(key,[])
      snippets.get(key).push(body)
    }
  }
  function example(page,lang,index=0) {
    const key=page+'.'+lang
    const block=snippets.get(key)?.[index]
    assert.ok(block,'Missing example '+key+' #'+index)
    checked.add(key+'#'+index)
    return block
  }
  const checked=new Set()
  // Exercise the printed launcher from its own installed package, outside the author's folder.
  const playerHome=join(parent,'player home')
  mkdirSync(playerHome)
  for (const compiled of [false,true]) {
    const source=join(parent,compiled?'compiled':'rules')
    const player=source+' player'
    mkdirSync(source)
    mkdirSync(player)
    const game=JSON.parse(example('terminal','json'))
    let launcher=example('terminal','js')
    if (compiled) {
      game.name='@second-author/the-orchard'
      game.files=['play.mjs','dist/']
      launcher=launcher.replace('play(import.meta.url)',"play(import.meta.url, './dist/game.cak.js')")
    }
    writeFileSync(join(source,'package.json'),JSON.stringify(game))
    writeFileSync(join(source,'play.mjs'),launcher)
    writeFileSync(join(source,'.env'),'NOT_FOR_PUBLICATION=1')
    writeFileSync(join(source,'private.log'),'private')
    npm(['install','--save-exact','--no-audit','--no-fund',sourceKit.name],source)
    const file=compiled?'game.cak.ts':'adventure.cak.json'
    cpSync(join(cwd,file),join(source,file))
    if (compiled) execFileSync(process.execPath,[resolve('node_modules/typescript/bin/tsc'),'--ignoreConfig',file,
      '--target','es2023','--module','nodenext','--rewriteRelativeImportExtensions','--outDir','dist'],
      {cwd:source,env,windowsHide:true,stdio:'inherit'})
    const [packed]=JSON.parse(npm(['pack','--json','--ignore-scripts'],source))
    assert.deepEqual(packed.files.map(f=>f.path).sort(),
      [compiled?'dist/game.cak.js':'adventure.cak.json','package.json','play.mjs'].sort())
    writeFileSync(join(player,'package.json'),'{"private":true}')
    npm(['install','--ignore-scripts','--no-audit','--no-fund',join(source,packed.filename)],player)
    const before=readdirSync(player,{recursive:true})
    const play=(input,...args)=>execFileSync(process.execPath,[process.env.npm_execpath,
      'exec','--offline','--','the-orchard',...args],{cwd:player,input,encoding:'utf8',windowsHide:true,
      env:{...env,HOME:playerHome,USERPROFILE:playerHome},timeout:30000,stdio:'pipe'})
    const output=play('open gate\neast\nsave\nquit\n','--log')
    assert.match(output,/The Orchard[^]*under a pear tree[^]*Saved\./i)
    assert.doesNotMatch(output,/\x1b/)
    assert.match(play('restore\nquit\n','--plain'),/Restored\.[^]*pear tree/)
    assert.throws(()=>play('','--plain','--ansi'),/Choose either/)
    const data=join(playerHome,'.classic-adventure-kit','games',game.name)
    assert.equal(readdirSync(join(data,'playtests')).length,1)
    assert.ok(readdirSync(join(data,'saves'),{recursive:true}).some(p=>p.endsWith('slot-default.json')))
    assert.deepEqual(readdirSync(player,{recursive:true}),before)
  }
  // Apply the two object edits exactly as printed in each first tutorial.
  const jsonFile=join(cwd,'adventure.cak.json')
  const tsFile=join(cwd,'game.cak.ts')
  const orchard=JSON.parse(readFileSync(jsonFile,'utf8'))
  let source=readFileSync(tsFile,'utf8')
  assert.deepEqual(JSON.parse('{'+example('commands','json')+'}').parser,orchard.parser)
  const parserSetting=/parser:\s*\{[^}]+\},/
  assert.match(source,parserSetting)
  source=source.replace(parserSetting,example('commands','ts').trim())
  for (const [index,id] of ['gate','brass-key'].entries()) {
    const entry=JSON.parse(example('json-rules','json',index))
    assert.equal(entry.id,id)
    orchard.objects[orchard.objects.findIndex(o=>o.id===id)]=entry
    const object=new RegExp("{\\s*id:\\s*'"+id+"',[^}]+}")
    assert.match(source,object,"Find the "+id+" object in the TypeScript starter")
    source=source.replace(object,example('typescript','ts',index).trim())
  }
  writeFileSync(jsonFile,JSON.stringify(orchard))
  writeFileSync(tsFile,source)
  for (const play of [run,jsonRun]) {
    const story=play('play','examine gate\nlift latch\neast\ntake bee key\nexamine hive\nred\nlook under roof\ntake bee key\nsouth\ngive key to mrs finch\nnorth\nfix roof\n')
    assert.match(story,/arrow points up[\s\S]*Which hive\?[\s\S]*brass glints[\s\S]*I got the brass key[\s\S]*VICTORY/)
    assert.match(play('test'),/4\/4 walkthroughs passed/)
  }
  const beeKey=example('json-rules','json',2)
  assert.equal(example('typescript','json'),beeKey)
  writeFileSync(join(cwd,'tests/bee-key.json'),beeKey)
  for (const test of [run,jsonRun]) assert.match(test('test'),/5\/5 walkthroughs passed/)

  // Run the scene and the shared test exactly as printed in both chapters.
  const lesson=join(cwd,'orchard-start')
  mkdirSync(join(lesson,'tests'),{recursive:true})
  writeFileSync(join(lesson,'game.cak.ts'),example('typescript-game','ts'))
  const scene=example('json-game','json')
  assert.equal(JSON.parse(scene).title,orchard.title)
  assert.ok(example('typescript-game','ts').includes("title: '"+orchard.title+"'"))
  writeFileSync(join(lesson,'adventure.cak.json'),scene)
  const keyTest=example('json-game','json',1)
  assert.equal(keyTest,example('typescript-game','json'))
  writeFileSync(join(lesson,'tests/key.json'),keyTest)
  const results=npm(['exec','--offline','--','cak','test','orchard-start','--both'])
  assert.equal(results.match(/1\/1 walkthroughs passed/g)?.length,2)
  const tryScene=file=>npm(['exec','--offline','--','cak','p','orchard-start/'+file],cwd,
    'east\nexamine gate\nlift latch\nopen gate\neast\nwest\neast\nexamine roof\nraise lid\nlift roof\nget key\n')
  const played=tryScene('game.cak.ts')
  assert.equal(played,tryScene('adventure.cak.json'))
  assert.match(played,/can’t go[\s\S]*brass latch[\s\S]*gate swings open[\s\S]*already open[\s\S]*red ribbon sticks[\s\S]*uncover a brass key[\s\S]*already moved[\s\S]*VICTORY/)
  // The exercise invites moving the win later. Repeating the search must
  // leave the key in the player's hand, even without the pickup ending.
  const extended=JSON.parse(scene)
  delete extended.events
  writeFileSync(join(cwd,'extended.json'),JSON.stringify(extended))
  writeFileSync(join(cwd,'extended.ts'),example('typescript-game','ts').replace(
    "return g.win('You found Mrs Finch’s key.')","return"))
  for (const file of ['extended.ts','extended.json']) {
    const transcript=npm(['exec','--offline','--','cak','p',file],cwd,
      'open gate\neast\nlift roof\ntake key\nlift roof\ninventory\nquit\n')
    assert.match(transcript,/already moved[\s\S]*brass key/i)
  }
  const fogRules=JSON.parse(scene)
  fogRules.actions.examine=JSON.parse(example('json-reference','json')).examine
  writeFileSync(join(cwd,'fog.json'),JSON.stringify(fogRules))
  const fog=npm(['exec','--offline','--','cak','p','fog.json'],cwd,'x\nread latch\nquit\n')
  assert.match(fog,/Examine what\?[\s\S]*The fog hides the details\./)
  writeFileSync(join(cwd,'host.ts'),[example('hosting','ts'), example('sessions','ts'),
    "console.log(play(createSession(game), ['open gate', 'east', 'examine hive', 'white']))",
    "const saved = createSession(game)", "saved.start()", "console.log(applyLine(saved, saved.snapshot(), 'open gate').response.text)"].join('\n'))
  // Supply the surrounding world for the three documented TypeScript fragments.
  writeFileSync(join(cwd,'fragments.ts'),`
    import { defineGame } from 'classic-adventure-kit'
    import { aboutEngine, createSession } from 'classic-adventure-kit/engine'
    import { formatReply, runCommand } from 'classic-adventure-kit/helpers'
    if (aboutEngine().type !== 'classic' || aboutEngine().version !== '${manifest.version}') throw Error('Unexpected engine version')
    const location = { id:'yard', name:'Yard', description:'An empty yard.' }
    const world = { id:'trial', title:'Trial', start:'yard', locations:[location] }
    const s = createSession(defineGame({
      ...world, initial: {gateOpen:false},
      objects: [
        {id:'red', name:'Red hive', at:'yard'},
        {id:'white', name:'White hive', at:'yard'},
        {id:'tree', name:'Pear tree', at:'yard'}
      ],
      register(g) {
        ${example('typescript-actions','ts')}
        ${example('typescript-reference','ts')}
      }
    }))
    s.start()
    console.log(formatReply(runCommand(s,'get red hive').parts), formatReply(runCommand(s,'rattle the pear tree').parts))
    const box = createSession(defineGame({
      ...world,
      ${example('typescript-actions','ts',1)}
      objects: [
        {id:'chest', name:'Chest', at:'yard'},
        {id:'ruby', name:'Ruby', at:'in:chest', portable:true}
      ],
      register(g) { g.standard() }
    }))
    box.start()
    console.log(formatReply(runCommand(box,'open chest').parts), runCommand(box,'take ruby').status)
  `)
  const fragments=execFileSync(process.execPath,['fragments.ts'],{cwd,encoding:'utf8',windowsHide:true})
  assert.match(fragments,/thousand bees/)
  assert.match(fragments,/leaves flutter down/)
  assert.match(fragments,/Ruby ok/)
  writeFileSync(join(cwd,'tests','recovery.json'),example('testing','json'))
  for (const entry of ['game.cak.ts','adventure.cak.json']) {
    const one=npm(['exec','--offline','--','cak','test',entry,'tests/recovery.json'])
    assert.match(one,/1\/1 walkthroughs passed/)
  }
  assert.match(run('test'),/6\/6 walkthroughs passed/)
  const paired=npm(['exec','--offline','--','cak','t','--both'])
  assert.equal(paired.match(/6\/6 walkthroughs passed/g)?.length,2)
  const output=execFileSync(process.execPath,['host.ts'],{cwd,encoding:'utf8',windowsHide:true})
  assert.match(output,/jar of honey/)
  assert.match(output,/Which hive\?[\s\S]*steady humming/)
  assert.match(output,/latch lifts/)
  execFileSync(process.execPath,[resolve('node_modules/typescript/bin/tsc'),
    '--ignoreConfig','--noEmit','--strict','--target','es2023','--module','nodenext','--allowImportingTsExtensions',
    'imports.ts','host.ts','fragments.ts','orchard-start/game.cak.ts','game.cak.ts'],{cwd,windowsHide:true,stdio:'inherit'})
  for (const [key,blocks] of snippets)
    for (const index of blocks.keys()) assert.ok(checked.has(key+'#'+index),'Untested guide example in '+key+' #'+index)
  if (process.argv.includes('--keep-archive')) {
    cpSync(archive,resolve(pack.filename),{errorOnExist:true,force:false})
  }
  console.log('Installed '+pack.filename+' from a local registry. cak create, check, play, p, test, t and guide examples passed.')
} finally {
  await registry?.terminate()
  if (dirname(parent)===root && parent.startsWith(join(root,'consumer-'))) rmSync(parent,{recursive:true,force:true})
}
