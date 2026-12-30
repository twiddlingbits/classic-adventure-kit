import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, rmSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'

// Use only the newly packed artifact. Keep the scratch project isolated from checkout imports.
const root=resolve('.local')
mkdirSync(root,{recursive:true})
const cwd=mkdtempSync(join(root,'consumer-'))
const npm=(args,where=cwd,input='')=>execFileSync(process.execPath,[process.env.npm_execpath,...args],{
  cwd:where,encoding:'utf8',input,windowsHide:true,timeout:60000
})
try {
  const [pack]=JSON.parse(npm(['pack','--ignore-scripts','--json','--pack-destination',cwd],process.cwd()))
  const shipped=pack.files.map(f=>f.path)
  for (const path of ['dist/cli/main.js','dist/src/host-interface.d.ts','README.md','docs/guides.json'])
    assert.ok(shipped.includes(path), 'Missing '+path)
  const orchardFiles=['adventure.json','game.ts','game.test.ts',
    ...readdirSync('examples/orchard/tests').filter(f=>f.endsWith('.json')).map(f=>'tests/'+f)]
  assert.deepEqual(shipped.filter(f=>f.startsWith('examples/') || /(^|\/)(game\.ts|adventure\.json)$/.test(f)).sort(),
    orchardFiles.map(f=>'examples/orchard/'+f).sort(), 'Ship The Orchard in both formats with all its tests')
  assert.ok(shipped.every(f=>!f.startsWith('dist/') || /^dist\/(src|cli)\//.test(f)))
  const sections=JSON.parse(readFileSync('docs/guides.json','utf8'))
  for (const [page] of sections.flatMap(section=>section.pages))
    assert.ok(shipped.includes('docs/'+page+'.md'), 'Missing guide '+page)
  assert.ok(!shipped.some(f=>f.startsWith('games/')||f.startsWith('tests/')||f.includes('.local/')||f.endsWith('.log')))
  writeFileSync(join(cwd,'package.json'),JSON.stringify({private:true,type:'module',scripts:{cak:'cak'}}))
  npm(['install','--offline','--ignore-scripts','--no-audit','--no-fund','./'+pack.filename])
  const kit=join(cwd,'node_modules','classic-adventure-kit')
  const manifest=JSON.parse(readFileSync(join(kit,'package.json'),'utf8'))
  assert.equal(manifest.bin.cak,'dist/cli/main.js')
  assert.equal(manifest.name,'classic-adventure-kit')
  assert.equal(manifest.publishConfig.registry,'https://registry.npmjs.org/')
  assert.equal(manifest.publishConfig.access,'public')
  assert.deepEqual(readFileSync(join(kit,'README.md')),readFileSync('README.md'))
  const readme=readFileSync(join(kit,'README.md'),'utf8')
  for (const file of ['game.ts','adventure.json'])
    assert.ok(readme.includes('https://github.com/twiddlingbits/take-a-lantern-catalog/blob/main/the-hollow-that-answers-classic/'+file), 'Missing catalog link to '+file)
  const quickStart = readme.replaceAll('\r','').split('```sh\n')[1].split('```')[0].trim().split('\n')
  assert.deepEqual(quickStart, ['npm install classic-adventure-kit',
    'npx cak play node_modules/classic-adventure-kit/examples/orchard/adventure.json --ansi'])
  const play = quickStart[1].split(' ').slice(1)
  assert.match(npm(['exec','--offline','--',...play],cwd,'examine gate\nquit\n'),/latch/i)
  const intro = readFileSync(join(kit,'docs/authoring.md'),'utf8').replaceAll('\r','').split('```sh\n')[1].split('```')[0]
  assert.doesNotMatch(intro,/cak play/)
  for (const guide of ['authoring','terminal','testing','playtesting']) {
    const blocks=readFileSync(join(kit,'docs',guide+'.md'),'utf8').matchAll(/```sh\r?\n([\s\S]*?)```/g)
    for (const [,block] of blocks)
      assert.ok(!block.includes('orchard/game.ts') || !block.includes('orchard/adventure.json'),guide)
  }
  assert.match(intro,/npm install classic-adventure-kit\n/)
  assert.equal(execFileSync(process.execPath,['-p',"require('classic-adventure-kit/package.json').version"],
    {cwd,encoding:'utf8',windowsHide:true}).trim(),manifest.version)
  // A new system file needs a pointer to its behavior in the shipped guides.
  const map=readFileSync(join(kit,'docs','architecture.md'),'utf8').split('### Source map')[1].split('## From one line')[0]
  for (const folder of ['src','cli']) {
    const section=map.split('Source under `'+folder+'/`')[1].split('Source under')[0]
    for (const path of readdirSync(folder,{recursive:true}).filter(p=>p.endsWith('.ts')))
      assert.ok(section.includes('`'+path.replaceAll('\\','/')+'`'), 'Missing guide for '+path)
  }
  const copy = intro.match(/^node -e "([^"]+)"$/m)
  assert.ok(copy)
  execFileSync(process.execPath,['-e',copy[1]],{cwd,windowsHide:true})
  for (const file of ['game.ts','adventure.json']) {
    const log=file+'.log'
    npm(['run','--silent','cak','--','p','orchard/'+file,'--log',log],cwd,
      'ex gate\n/note Short command\nexamine grille\nquit\n')
    assert.match(readFileSync(join(cwd,log),'utf8'),
      /ex gate[\s\S]*unknown[\s\S]*Player note \| #1 .*Short command[\s\S]*"noun":"gate"[\s\S]*latch/i)
  }
  const run=(op,input='')=>npm(['run','--silent','cak','--',op,'orchard/game.ts'],cwd,input)
  const moves='open gate\neast\nlook under roof\ntake key\nsouth\ngive key\nnorth\nfix roof\n'
  for (const op of ['p','play']) assert.match(run(op,moves),/VICTORY/)
  for (const op of ['t','test']) assert.match(run(op),/4\/4 walkthroughs passed/)
  const jsonRun=(op,input='')=>npm(['run','--silent','cak','--',op,'orchard/adventure.json'],cwd,input)
  assert.match(jsonRun('play',moves),/VICTORY/)
  assert.match(jsonRun('test'),/4\/4 walkthroughs passed/)
  execFileSync(process.execPath,['--test','orchard/game.test.ts'],{cwd,windowsHide:true})
  // Every printed TS or JSON block must have a consumer below, including small fragments.
  const snippets=new Map()
  for (const [page] of sections.flatMap(section=>section.pages)) {
    const guide=readFileSync(join(kit,'docs',page+'.md'),'utf8').replaceAll('\r','')
    for (const [,lang,body] of guide.matchAll(/^```(ts|json)\n([\s\S]*?)^```$/gm)) {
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
  // Apply the two object edits exactly as printed in each first tutorial.
  const jsonFile=join(cwd,'orchard/adventure.json')
  const tsFile=join(cwd,'orchard/game.ts')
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
  writeFileSync(join(cwd,'orchard/tests/bee-key.json'),beeKey)
  for (const test of [run,jsonRun]) assert.match(test('test'),/5\/5 walkthroughs passed/)

  // Run the scene and the shared test exactly as printed in both chapters.
  const lesson=join(cwd,'orchard-start')
  mkdirSync(join(lesson,'tests'),{recursive:true})
  writeFileSync(join(lesson,'game.ts'),example('typescript-game','ts'))
  const scene=example('json-game','json')
  assert.equal(JSON.parse(scene).title,orchard.title)
  assert.ok(example('typescript-game','ts').includes("title: '"+orchard.title+"'"))
  writeFileSync(join(lesson,'adventure.json'),scene)
  const keyTest=example('json-game','json',1)
  assert.equal(keyTest,example('typescript-game','json'))
  writeFileSync(join(lesson,'tests/key.json'),keyTest)
  const results=npm(['run','--silent','cak','--','test','orchard-start','--both'])
  assert.equal(results.match(/1\/1 walkthroughs passed/g)?.length,2)
  const tryScene=file=>npm(['run','--silent','cak','--','p','orchard-start/'+file],cwd,
    'east\nexamine gate\nlift latch\nopen gate\neast\nwest\neast\nexamine roof\nraise lid\nlift roof\nget key\n')
  const played=tryScene('game.ts')
  assert.equal(played,tryScene('adventure.json'))
  assert.match(played,/can’t go[\s\S]*brass latch[\s\S]*gate swings open[\s\S]*already open[\s\S]*red ribbon sticks[\s\S]*uncover a brass key[\s\S]*already moved[\s\S]*VICTORY/)
  // The exercise invites moving the win later. Repeating the search must
  // leave the key in the player's hand, even without the pickup ending.
  const extended=JSON.parse(scene)
  delete extended.events
  writeFileSync(join(cwd,'extended.json'),JSON.stringify(extended))
  writeFileSync(join(cwd,'extended.ts'),example('typescript-game','ts').replace(
    "return g.win('You found Mrs Finch’s key.')","return"))
  for (const file of ['extended.ts','extended.json']) {
    const transcript=npm(['run','--silent','cak','--','p',file],cwd,
      'open gate\neast\nlift roof\ntake key\nlift roof\ninventory\nquit\n')
    assert.match(transcript,/already moved[\s\S]*brass key/i)
  }
  const fogRules=JSON.parse(scene)
  fogRules.actions.examine=JSON.parse(example('json-reference','json')).examine
  writeFileSync(join(cwd,'fog.json'),JSON.stringify(fogRules))
  const fog=npm(['run','--silent','cak','--','p','fog.json'],cwd,'x\nread latch\nquit\n')
  assert.match(fog,/Examine what\?[\s\S]*The fog hides the details\./)
  writeFileSync(join(cwd,'host.ts'),[example('hosting','ts'), example('sessions','ts'),
    "const saved = createSession(game)", "saved.start()", "console.log(applyLine(saved, saved.snapshot(), 'open gate').response.text)"].join('\n'))
  // Supply the surrounding world for the three documented TypeScript fragments.
  writeFileSync(join(cwd,'fragments.ts'),`
    import { defineGame, createSession } from 'classic-adventure-kit'
    const room = { id:'yard', name:'Yard', description:'An empty yard.' }
    const world = { id:'trial', title:'Trial', start:'yard', rooms:[room] }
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
    console.log(s.submit('get red hive').text, s.submit('rattle the pear tree').text)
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
    console.log(box.submit('open chest').text, box.submit('take ruby').status)
  `)
  const fragments=execFileSync(process.execPath,['fragments.ts'],{cwd,encoding:'utf8',windowsHide:true})
  assert.match(fragments,/thousand bees/)
  assert.match(fragments,/leaves flutter down/)
  assert.match(fragments,/Ruby ok/)
  writeFileSync(join(cwd,'orchard','tests','recovery.json'),example('testing','json'))
  for (const entry of ['orchard/game.ts','orchard/adventure.json']) {
    const one=npm(['run','--silent','cak','--','test',entry,'orchard/tests/recovery.json'])
    assert.match(one,/1\/1 walkthroughs passed/)
  }
  assert.match(run('test'),/6\/6 walkthroughs passed/)
  const paired=npm(['run','--silent','cak','--','t','orchard','--both'])
  assert.equal(paired.match(/6\/6 walkthroughs passed/g)?.length,2)
  const output=execFileSync(process.execPath,['host.ts'],{cwd,encoding:'utf8',windowsHide:true})
  assert.match(output,/jar of honey/)
  assert.match(output,/latch lifts/)
  execFileSync(process.execPath,[resolve('node_modules/typescript/bin/tsc'),
    '--ignoreConfig','--noEmit','--strict','--target','es2023','--module','nodenext','--allowImportingTsExtensions',
    'host.ts','fragments.ts','orchard-start/game.ts','orchard/game.ts'],{cwd,windowsHide:true,stdio:'inherit'})
  for (const [key,blocks] of snippets)
    for (const index of blocks.keys()) assert.ok(checked.has(key+'#'+index),'Untested guide example in '+key+' #'+index)
  if (process.argv.includes('--keep-archive')) {
    cpSync(join(cwd,pack.filename),resolve(pack.filename),{errorOnExist:true,force:false})
  }
  console.log('Installed '+pack.filename+' offline. cak play, p, test, t and both the guide and example tests passed.')
} finally {
  if (dirname(cwd)===root && cwd.startsWith(join(root,'consumer-'))) rmSync(cwd,{recursive:true,force:true})
}
