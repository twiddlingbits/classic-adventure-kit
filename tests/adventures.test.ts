import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createSession } from '../src/index.ts'
import { walkthrough } from '../cli/walkthrough.ts'

// A typed solution is an integration check. Keep puzzle branches in the JSON files.
const solutions:Record<string,string> = {
  'cat-cinema':'read poster|up|enter 0015|press button',
  'kite-line':'slide bolt|get kite|south',
  'last-proof':'west|get roller|east|align guide|ink block|print',
  'mouse-matinee':'up|play long short short|play short short long|down|east',
  'night-ferry':'get pear|offer snack|east|ring bell',
  'one-heartbeat':'take sword|up|up|wait|jump|strike eye',
  'paper-moon':'paste moon|wait|wait|raise moon|open curtain',
  'salt-on-the-horn':'west|get weight|east|north|put weight in cradle|sound lever',
  'telling-the-bees':'get key|south|take basket|get balm|x straw hive|gap|lure swarm|take swarm|unbolt gate|west|put bees in straw hive|knock then knock then knock|tell the bees',
  'the-customs-shed':'open chest and take jewel|west',
  'the-hollow-that-answers':'take lamp|light lamp|east|shout|east|wait|east|tap short short long|get sunstone|pull lever|up|sign register',
  'the-last-tram':'sit|get token|east|pay|ring bell twice|board tram',
  'toll-bridge':'get meat|feed dog|north|take potion|drink potion|throw boulder at troll|north'
}
for (const id of readdirSync('games')) {
  const dir='games/'+id
  test(id+' runs every adjacent walkthrough', async()=>{
    const {default:game}=await import('../'+dir+'/game.ts')
    const files=readdirSync(dir+'/tests').filter(f=>f.endsWith('.json'))
    assert.ok(files.length)
    for (const file of files) {
      const data=JSON.parse(readFileSync(dir+'/tests/'+file,'utf8'))
      try { walkthrough(game,data) } catch (error) { assert.fail(file+' '+String(error)) }
    }
  })
  test(id+' survives a change of replica between every command', async()=>{
    const {default:game}=await import('../'+dir+'/game.ts')
    const local=createSession(game,{seed:11})
    local.start()
    let stored=JSON.stringify(local.snapshot())
    for (const command of solutions[id].split('|')) {
      const replica=createSession(game,{seed:99,undoLimit:0})
      replica.restore(JSON.parse(stored))
      assert.deepEqual(replica.inspectWorld(),local.inspectWorld(),command)
      assert.deepEqual(replica.submit(command),local.submit(command),command)
      assert.deepEqual(replica.getPlayerView(),local.getPlayerView(),command)
      stored=JSON.stringify(replica.snapshot())
      assert.deepEqual(JSON.parse(stored),JSON.parse(JSON.stringify(local.snapshot())),command)
    }
    assert.equal(local.getPlayerView().outcome,'victory')
  })
  test(id+' is winnable through the plain shell',()=>{
    const input=solutions[id].split('|').join('\n')+'\n'
    const child=spawnSync(process.execPath,['dist/cli/main.js','p',dir+'/game.ts'],{input,encoding:'utf8',timeout:15000,windowsHide:true})
    assert.equal(child.status,0,child.stderr)
    assert.match(child.stdout,/VICTORY/,child.stdout)
    assert.doesNotMatch(child.stdout,/I don’t understand|DEFEAT|\x1b/)
  })
}
