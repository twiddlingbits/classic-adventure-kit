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
  assert.ok(shipped.includes('dist/cli/main.js'))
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
  for (const op of ['t','test']) assert.match(run(op),/1\/1 walkthroughs passed/)
  execFileSync(process.execPath,['--test','orchard/game.test.ts'],{cwd,windowsHide:true})
  console.log('Installed '+pack.filename+' offline. cak play, p, test, t and example TypeScript tests passed.')
} finally {
  if (dirname(cwd)===root && cwd.startsWith(join(root,'consumer-'))) rmSync(cwd,{recursive:true,force:true})
}
