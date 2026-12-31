import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import test, { type TestContext } from 'node:test'

const root = resolve(import.meta.dirname,'..')
const orchard = join(root,'examples','orchard')

function scratch(t: TestContext) {
  const parent = join(root,'.local')
  mkdirSync(parent,{recursive:true})
  const folder = mkdtempSync(join(parent,'cli-'))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  return folder
}

function run(cwd: string, args: string[], status=0, input='examine gate\nquit\n') {
  const result = spawnSync(process.execPath,[join(root,'cli','main.ts'),...args],{
    cwd, encoding:'utf8', input, timeout:15000, windowsHide:true
  })
  assert.ifError(result.error)
  assert.equal(result.status,status,['cak '+args.join(' '),result.stderr,result.stdout].join('\n'))
  return (status ? result.stderr : result.stdout).trim()
}

test('help, version and guide work outside a game folder', t=>{
  const folder = scratch(t)
  const help = run(folder,['--help'])
  for (const command of ['create','guide','check','test','play','--version'])
    assert.ok(help.includes('cak '+command))
  assert.equal(run(folder,['--version']),JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version)
  assert.equal(run(folder,['guide']),join(root,'docs','authoring.md'))
  for (const args of [['guide','extra'],['create'],['create','--json'],['create','one','two']])
    assert.match(run(folder,args,1),/cak create/)
})

test('check opens the selected editions without running walkthroughs', t=>{
  assert.equal(run(orchard,['check']),'Opened '+join(orchard,'game.ts'))
  assert.match(run(root,['check','examples/orchard','--both']),/game\.ts\r?\nOpened .*adventure\.json$/)
  const folder = scratch(t)
  assert.match(run(folder,['check'],1),/game\.ts or adventure\.json/)
  copyFileSync(join(orchard,'adventure.json'),join(folder,'adventure.json'))
  assert.equal(run(folder,['check']),'Opened '+join(folder,'adventure.json'))
  assert.match(run(folder,['check','--typescript'],1),/game\.ts/)
  writeFileSync(join(folder,'game.ts'),`
    import orchard from '../../examples/orchard/game.ts'
    export default {...orchard, register(g) {
      g.on('start',()=>{ throw Error('Opening failed') })
    }}
  `)
  assert.match(run(folder,['check'],1),/Opening failed/)
  assert.match(run(folder,['check','--json']),/adventure\.json$/)
})

test('play and test accept a current folder, another folder or an explicit game and walkthrough', ()=>{
  assert.match(run(orchard,['play']),/latch/i)
  assert.match(run(root,['p','examples/orchard','--typescript','--plain']),/latch/i)
  assert.match(run(orchard,['test']),/4\/4 walkthroughs passed/)
  assert.match(run(orchard,['t','adventure.json','tests/brass-key.json']),/1\/1 walkthroughs passed/)
  const both = run(orchard,['test','--both','.','tests/brass-key.json'])
  assert.equal(both.match(/1\/1 walkthroughs passed/g)?.length,2)
})

test('plain Orchard prints changed rooms, including free events, without repeating lists',()=>{
  const input = 'examine fountain\nopen gate\neast\ntake pear\ndrop pear\nlook\nwest\nquit\n'
  for (const format of ['--typescript','--json']) {
    const output = run(orchard,['play',format,'--plain'],0,input)
    const [,bird,gate,east,take,drop,look,west] = output.split('> ')
    assert.match(bird,/flies toward the hives[\s\S]*\n\n.*iron gate.*east/i)
    assert.match(gate,/gate swings open\.\n\n.*stands open.*east/i)
    assert.doesNotMatch(bird+gate,/You see|Exits:/)
    assert.equal((east.match(/Under a pear tree/g) ?? []).length,1)
    assert.equal(look,east)
    assert.doesNotMatch(take+drop,/pear tree|You see|Exits:/)
    assert.equal((west.match(/stands open/g) ?? []).length,1)
    assert.match(west,/You see[\s\S]*Exits: East/)
  }
})

test('invalid options and JSON-only commands never import the TypeScript game', t=>{
  const folder = scratch(t)
  writeFileSync(join(folder,'game.ts'),"throw Error('Unexpected import')")
  assert.match(run(folder,['test','game.ts','missing.json'],1),/walkthrough.*missing\.json/)
  for (const args of [
    ['check','--both'], ['play','--both'], ['play','game.ts','--json'],
    ['play','--plain','--ansi'], ['play','--log','wrong.txt'], ['play','--saves','--json'],
    ['test','game.ts','--typo'], ['test','game.ts','one','two'], ['check','--typescript','--json']
  ]) assert.doesNotMatch(run(folder,args,1),/Unexpected import/)
  copyFileSync(join(orchard,'adventure.json'),join(folder,'adventure.json'))
  assert.match(run(folder,['play','--json','--ansi']),/latch/i)
  assert.match(run(folder,['test','--json','.',join(orchard,'tests')]),/4\/4 walkthroughs passed/)
})
