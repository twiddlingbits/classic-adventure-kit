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
  assert.equal(run(orchard,['check']),'Opened '+join(orchard,'adventure.cak.json'))
  assert.match(run(root,['check','examples/orchard','--both']),/game\.cak\.ts\r?\nOpened .*adventure\.cak\.json$/)
  const folder = scratch(t)
  assert.match(run(folder,['check'],1),/adventure\.cak\.json.*--typescript.*game\.cak\.ts/)
  copyFileSync(join(orchard,'adventure.cak.json'),join(folder,'adventure.cak.json'))
  assert.equal(run(folder,['check']),'Opened '+join(folder,'adventure.cak.json'))
  assert.match(run(folder,['check','--typescript'],1),/game\.cak\.ts/)
  writeFileSync(join(folder,'game.cak.ts'),`
    import orchard from '../../examples/orchard/game.cak.ts'
    export default {...orchard, register(g) {
      g.on('start',()=>{ throw Error('Opening failed') })
    }}
  `)
  assert.match(run(folder,['check','--typescript'],1),/Opening failed/)
  assert.match(run(folder,['check','--json']),/adventure\.cak\.json$/)
})

test('play and test accept a current folder, another folder or an explicit game and walkthrough', ()=>{
  assert.match(run(orchard,['play']),/latch/i)
  assert.match(run(root,['p','examples/orchard','--typescript','--plain']),/latch/i)
  assert.match(run(orchard,['test']),/4\/4 walkthroughs passed/)
  assert.match(run(orchard,['t','adventure.cak.json','tests/brass-key.json']),/1\/1 walkthroughs passed/)
  const both = run(orchard,['test','--both','.','tests/brass-key.json'])
  assert.equal(both.match(/1\/1 walkthroughs passed/g)?.length,2)
})

test('plain play credits the kit once above the title, even after a restart',()=>{
  const credit = 'Made with Classic Adventure Kit'
  for (const format of ['--typescript','--json']) {
    const output = run(orchard,['play',format,'--plain'],0,'restart\nlook\nquit\n')
    assert.ok(output.startsWith(credit+'\n\nThe Orchard\n'))
    assert.equal(output.split(credit).length,2)
    assert.equal(output.match(/Thunder rolls over the orchard/g)?.length,2)
  }
})

test('plain Orchard shows the whole room on changes, including free events, but skips list-only changes',()=>{
  const input = 'examine fountain\nopen gate\neast\ntake pear\ndrop pear\nlook\nwest\ninventory\nquit\n'
  for (const format of ['--typescript','--json']) {
    const output = run(orchard,['play',format,'--plain'],0,input)
    const [opening,bird,gate,east,take,drop,look,west] = output.split('> ')
    const courtyard = '** The courtyard **\n\n'
    assert.ok(opening.includes('before it rains?”\n\n'+courtyard+'Water trickles'))
    assert.ok(bird.includes('from its beak.\n\n'+courtyard))
    assert.match(bird,/You see Iron gate, Stone fountain, Ripples\./)
    assert.doesNotMatch(opening+bird,/Exits:/)
    assert.equal(gate,'The latch lifts. The gate swings open.\n\n'+west)
    assert.ok(east.startsWith('** The orchard **\n\nUnder a pear tree'))
    assert.equal(east.split('** The orchard **').length,2)
    assert.match(east,/Exits: West through the gate, South to the shed/)
    assert.equal(look,east)
    assert.doesNotMatch(take+drop,/\*\*|pear tree|You see|Exits:/)
    assert.equal((west.match(/stands open/g) ?? []).length,1)
    assert.match(west,/You see Iron gate \(open\), Stone fountain, Ripples\.\n\nExits: East through the gate/)
  }
})

test('explicit named game files work without guessing an executable from a folder', t=>{
  const folder = scratch(t)
  for (const [source,target] of [['game.cak.ts','orchard.cak.ts'],['adventure.cak.json','orchard.cak.json']]) {
    copyFileSync(join(orchard,source),join(folder,target))
    assert.equal(run(folder,['check',target]),'Opened '+join(folder,target))
    assert.match(run(folder,['play',target]),/latch/i)
  }
  assert.match(run(folder,['check'],1),/adventure\.cak\.json/)
})

test('after the key handoff the plain shell shows the open shed and the north exit once',()=>{
  const input = 'open gate\ne\nopen lid\nfallen\nget key\ns\ngive key\nlook\nn\nfix roof\nquit\n'
  for (const format of ['--typescript','--json']) {
    const replies = run(orchard,['play',format,'--plain'],0,input).split('> ')
    assert.equal(replies[3].trim(),'Which lid?')
    assert.match(replies[6],/You see Mrs Finch, Tool shed\.\n\nExits: North to the hives\n$/)
    const path = '** The south path **\n\nThe tool shed stands open. The path leads north to the hives.'+
      '\n\nYou see Tool shed (open), Garden rack.\n\nExits: North to the hives\n'
    assert.ok(replies[7].endsWith('red hive!”\n\n'+path))
    assert.equal(replies[8],path)
    assert.match(replies[10],/jar of honey\.\n\n\*\* The orchard \*\*\n\nRain drums on both hive roofs\. The bees are safe\.\nVICTORY/)
    assert.doesNotMatch(replies[10],/You see|Exits:/)
  }
})

test('invalid options and JSON-only commands never import the TypeScript game', t=>{
  const folder = scratch(t)
  writeFileSync(join(folder,'game.cak.ts'),"throw Error('Unexpected import')")
  for (const op of ['check','play','test']) assert.match(run(folder,[op],1),/Use --typescript/)
  assert.match(run(folder,['test','game.cak.ts','missing.json'],1),/walkthrough.*missing\.json/)
  for (const args of [
    ['check','--both'], ['play','--both'], ['play','game.cak.ts','--json'],
    ['play','--plain','--ansi'], ['play','--log','wrong.txt'], ['play','--saves','--json'],
    ['test','game.cak.ts','--typo'], ['test','game.cak.ts','one','two'], ['check','--typescript','--json']
  ]) assert.doesNotMatch(run(folder,args,1),/Unexpected import/)
  copyFileSync(join(orchard,'adventure.cak.json'),join(folder,'adventure.cak.json'))
  assert.match(run(folder,['play']),/latch/i)
  assert.match(run(folder,['play','--json','--ansi']),/latch/i)
  assert.match(run(folder,['test','--json','.',join(orchard,'tests')]),/4\/4 walkthroughs passed/)
})
