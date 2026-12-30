import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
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
  for (const path of ['dist/cli/main.js','dist/src/host-interface.d.ts','README.md',
    'examples/orchard/adventure.json','docs/json-rules.md','docs/authoring.md','docs/puzzle-design.md','docs/testing.md','docs/architecture.md'])
    assert.ok(shipped.includes(path), 'Missing '+path)
  assert.ok(!shipped.some(f=>f.startsWith('games/')||f.startsWith('tests/')||f.includes('.local/')))
  writeFileSync(join(cwd,'package.json'),JSON.stringify({private:true,type:'module',scripts:{cak:'cak'}}))
  npm(['install','--offline','--ignore-scripts','--no-audit','--no-fund','./'+pack.filename])
  const kit=join(cwd,'node_modules','classic-adventure-kit')
  const manifest=JSON.parse(readFileSync(join(kit,'package.json'),'utf8'))
  assert.equal(manifest.bin.cak,'dist/cli/main.js')
  cpSync(join(kit,'examples','orchard'),join(cwd,'orchard'),{recursive:true})
  const run=(op,input='')=>npm(['run','--silent','cak','--',op,'orchard/game.ts'],cwd,input)
  const moves='open gate\ntake key\neast\nsouth\n'
  for (const op of ['p','play']) assert.match(run(op,moves),/VICTORY/)
  for (const op of ['t','test']) assert.match(run(op),/3\/3 walkthroughs passed/)
  const jsonRun=(op,input='')=>npm(['run','--silent','cak','--',op,'orchard/adventure.json'],cwd,input)
  assert.match(jsonRun('play',moves),/VICTORY/)
  assert.match(jsonRun('test'),/3\/3 walkthroughs passed/)
  execFileSync(process.execPath,['--test','orchard/game.test.ts'],{cwd,windowsHide:true})
  function example(page,lang) {
    const guide=readFileSync(join(kit,'docs',page+'.md'),'utf8').replaceAll('\r','')
    return guide.split('```'+lang+'\n')[1].split('```')[0]
  }
  writeFileSync(join(cwd,'adventure.json'),example('json-rules','json'))
  const delivery=npm(['run','--silent','cak','--','p','adventure.json'],cwd,'take parcel\nexamine latch\nlift latch\ntake parcel\n')
  assert.match(delivery,/latch holds the hatch shut/)
  assert.match(delivery,/VICTORY/)
  writeFileSync(join(cwd,'game.ts'),example('authoring','ts'))
  writeFileSync(join(cwd,'host.ts'),example('architecture','ts'))
  writeFileSync(join(cwd,'orchard','tests','recovery.json'),example('testing','json'))
  for (const entry of ['orchard/game.ts','orchard/adventure.json']) {
    const one=npm(['run','--silent','cak','--','test',entry,'orchard/tests/recovery.json'])
    assert.match(one,/1\/1 walkthroughs passed/)
  }
  assert.match(run('test'),/4\/4 walkthroughs passed/)
  const paired=npm(['run','--silent','cak','--','t','orchard','--both'])
  assert.equal(paired.match(/4\/4 walkthroughs passed/g)?.length,2)
  const output=execFileSync(process.execPath,['host.ts'],{cwd,encoding:'utf8',windowsHide:true})
  assert.match(output,/jar of honey/)
  execFileSync(process.execPath,[resolve('node_modules/typescript/bin/tsc'),
    '--ignoreConfig','--noEmit','--strict','--target','es2023','--module','nodenext','--allowImportingTsExtensions',
    'host.ts','game.ts','orchard/game.ts'],{cwd,windowsHide:true,stdio:'inherit'})
  const parcel=npm(['run','--silent','cak','--','p','game.ts'],cwd,'open door\nget parcel\nnorth\n')
  assert.match(parcel,/VICTORY/)
  console.log('Installed '+pack.filename+' offline. cak play, p, test, t and both the guide and example tests passed.')
} finally {
  if (dirname(cwd)===root && cwd.startsWith(join(root,'consumer-'))) rmSync(cwd,{recursive:true,force:true})
}
