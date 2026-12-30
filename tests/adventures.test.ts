import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createSession, loadRules } from '../src/index.ts'

// A typed solution is an integration check. Keep puzzle branches in the JSON files.
const solutions:Record<string,string> = {
  'cat-cinema':'read poster|up|enter 0015|press button',
  'kite-line':'slide bolt|get kite|south',
  'last-proof':'west|get roller|east|align guide|ink block|print',
  'mouse-matinee':'up|play long short short|play short short long|down|east',
  'night-ferry':'get pear|offer snack|pear|east|ring bell',
  'one-heartbeat':'take sword|up|up|wait|jump|strike eye',
  'paper-moon':'paste moon|wait|wait|raise moon|open curtain',
  'salt-on-the-horn':'west|get weight|east|north|put weight in cradle|sound lever',
  'telling-the-bees':'get key|south|take basket|get balm|x straw hive|gap|lure swarm|take swarm|unbolt gate|west|put bees in straw hive|knock|knock|knock|tell the bees',
  'the-hollow-that-answers':'take lamp|light lamp|east|shout|east|wait|east|tap short short long|get sunstone|pull lever|up|sign register',
  'the-last-tram':'sit|get token|east|pay|ring bell|ring bell|board tram',
  'toll-bridge':'get meat|feed dog|north|take potion|drink potion|throw boulder at troll|north'
}
for (const id of readdirSync('games')) for(const file of ['game.ts','adventure.json']) {
  const dir='games/'+id
  test(id+' '+file+' rejects nonsense without changing the game', async()=>{
    const game=file==='game.ts' ? (await import('../'+dir+'/game.ts')).default : loadRules(JSON.parse(readFileSync(dir+'/'+file,'utf8')))
    const session=createSession(game,{seed:42})
    session.start()
    let seed=147
    for (const known of [null,solutions[id].split('|')[0]]) {
      if (known) session.submit(known)
      const before=session.snapshot()
      for (let i=0;i<12;i++) {
        seed=(Math.imul(seed,1664525)+1013904223)>>>0
        const command='qzx'+seed.toString(36)+' '+['moon','123!?','@', 'wrong door'][i%4]+(i%2?' then wait':'')
        const reply=session.submit(command)
        assert.equal(reply.status,'unknown',command)
        assert.equal(reply.results.length,1)
        assert.equal(reply.turnsSpent,0)
        assert.deepEqual(session.snapshot(),before)
      }
    }
  })
  testRoute(dir,file,id,solutions[id])
  if (id==='salt-on-the-horn') {
    testRoute(dir,file,id+' (reopen hatch)',
      'north|down|get reed|up|put reed in chamber|close hatch|open hatch|take spare reed|put reed in chamber|close hatch|sound lever',
      /Inside: Brass reed[\s\S]*?I got the brass reed\./)
  }
}

function testRoute(dir:string, file:string, label:string, solution:string, requiredReply?:RegExp) {
  test(label+' '+file+' survives a change of replica between every command', async()=>{
    const game=file==='game.ts' ? (await import('../'+dir+'/game.ts')).default : loadRules(JSON.parse(readFileSync(dir+'/'+file,'utf8')))
    const local=createSession(game,{seed:11})
    local.start()
    let stored=JSON.stringify(local.snapshot())
    const replies:string[]=[]
    for (const command of solution.split('|')) {
      const replica=createSession(game,{seed:99,undoLimit:0})
      replica.restore(JSON.parse(stored))
      assert.deepEqual(replica.inspectWorld(),local.inspectWorld(),command)
      const result=replica.submit(command)
      assert.deepEqual(result,local.submit(command),command)
      replies.push(result.text)
      assert.deepEqual(replica.getPlayerView(),local.getPlayerView(),command)
      stored=JSON.stringify(replica.snapshot())
      assert.deepEqual(JSON.parse(stored),JSON.parse(JSON.stringify(local.snapshot())),command)
    }
    if (requiredReply) assert.match(replies.join('\n'),requiredReply)
    assert.equal(local.getPlayerView().outcome,'victory')
  })
  test(label+' '+file+' is winnable through the plain shell',()=>{
    const input=solution.split('|').join('\n')+'\n'
    const child=spawnSync(process.execPath,['dist/cli/main.js','p',dir+'/'+file],{input,encoding:'utf8',timeout:15000,windowsHide:true})
    assert.equal(child.status,0,child.stderr)
    if (requiredReply) assert.match(child.stdout,requiredReply)
    assert.match(child.stdout,/VICTORY/,child.stdout)
    assert.doesNotMatch(child.stdout,/I don’t understand|DEFEAT|\x1b/)
  })
}
