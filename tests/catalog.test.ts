import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { stageCatalog } from './catalog.ts'

function fixture() {
  mkdirSync('.local',{recursive:true})
  const root = mkdtempSync('.local/check-catalog-')
  return {
    root,
    list: (classic: string[]) => writeFileSync(root+'/package.json',JSON.stringify({uai:{
      listings:Object.fromEntries(classic.map(name=>[name,'./'+name+'/listing.json']))
    }})),
    dispose: () => rmSync(root,{recursive:true,force:true,maxRetries:3})
  }
}

function listing(root:string, id:string, entry='adventure.cak.json') {
  writeFileSync(root+'/'+id+'-classic/listing.json',JSON.stringify({
    id,edition:'classic',engine:'classic-adventure-kit/engine',entry
  }))
}

test('reviewed sources can include a TypeScript edition with a local helper beside listed JSON', t => {
  const {root,list,dispose} = fixture()
  t.after(dispose)
  list(['orchard-classic','cat-cinema-classic'])
  mkdirSync(root+'/orchard-classic/tests',{recursive:true})
  listing(root,'orchard')
  copyFileSync('examples/orchard/adventure.cak.json', root+'/orchard-classic/adventure.cak.json')
  writeFileSync(root+'/orchard-classic/game.cak.ts',"export {default} from './my-game.ts'")
  copyFileSync('examples/orchard/game.cak.ts', root+'/orchard-classic/my-game.ts')
  copyFileSync('examples/orchard/tests/brass-key.json', root+'/orchard-classic/tests/brass-key.json')
  mkdirSync(root+'/cat-cinema-classic/tests',{recursive:true})
  listing(root,'cat-cinema')
  copyFileSync('games/cat-cinema/adventure.cak.json',root+'/cat-cinema-classic/adventure.cak.json')
  copyFileSync('games/cat-cinema/tests/direct.json',root+'/cat-cinema-classic/tests/direct.json')
  // Neither unlisted games nor the catalog's own installed kit should be loaded.
  mkdirSync(root+'/unreviewed-classic')
  mkdirSync(root+'/node_modules/classic-adventure-kit',{recursive:true})
  writeFileSync(root+'/node_modules/classic-adventure-kit/index.js',"throw Error('Wrong kit')")
  const run = (...flags:string[]) => spawnSync(process.execPath,['tests/catalog.ts',...flags],{
    env:{...process.env,AI_ADVENTURE_CATALOG:root}, encoding:'utf8', windowsHide:true, timeout:60000
  })
  const result = run()
  assert.equal(result.status,0,result.stderr+result.stdout)
  assert.match(result.stdout,/game\.cak\.ts/)
  assert.match(result.stdout,/orchard-classic.*brass-key\.json/)
  assert.match(result.stdout,/cat-cinema-classic.*direct\.json/)
  list(['cat-cinema-classic'])
  assert.match(run('--all').stderr,/Full regressions require both catalog editions/)
  writeFileSync(root+'/cat-cinema-classic/tests/direct.json','{}')
  const failed = run()
  assert.notEqual(failed.status,0)
  assert.match(failed.stderr,/FAIL .*direct\.json/)
})

test('a malformed or incomplete Classic manifest cannot silently skip tests', t => {
  const {root,list,dispose} = fixture()
  t.after(dispose)
  const stage = () => stageCatalog(root,root+'/stage')
  assert.throws(stage,/AI_ADVENTURE_CATALOG/)
  for (const invalid of [[],['invalid-classic/escape'],['../escape-classic'],['a-thinking']]) {
    list(invalid)
    assert.throws(stage,/Classic/)
  }
  list(['a-classic'])
  mkdirSync(root+'/a-classic/tests',{recursive:true})
  assert.throws(stage,/Missing Classic listing/)
  listing(root,'a','game.cak.ts')
  writeFileSync(root+'/a-classic/game.cak.ts','')
  assert.throws(stage,/Invalid Classic edition/)
  listing(root,'a')
  writeFileSync(root+'/a-classic/adventure.cak.json','{}')
  assert.throws(stage,/no walkthroughs/)
})
