import { formatReply, runCommand } from '../src/helpers.ts'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import test, { type TestContext } from 'node:test'
import { host } from '../cli/host.ts'
import { playtestRecorder } from '../cli/playtest.ts'
import { defineGame, loadRules } from '../src/index.ts'
import { createSession } from '../src/runtime.ts'
import aviary from '../examples/aviary/game.cak.ts'

function scratch(t:TestContext) {
  mkdirSync('.local',{recursive:true})
  const dir=mkdtempSync(resolve('.local','playtest-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  return dir
}
function play(home:string,game:string,args:string[],input:string) {
  const r=spawnSync(process.execPath,['cli/main.ts','p',game,...args],{
    encoding:'utf8',input,timeout:15000,windowsHide:true,
    env:{...process.env,HOME:home,USERPROFILE:home}
  })
  assert.ifError(r.error)
  return r
}

test('log is opt-in, survives EOF, preserves output and never replaces a previous log',t=>{
  const dir=scratch(t)
  const game='examples/aviary/game.cak.ts'
  const input='exaine gate\nexamine gate\niron\nopen it with brass key\nundo\nrestart\n'
  const plain=play(dir,game,[],input)
  assert.equal(plain.status,0,plain.stderr)
  assert.equal(plain.stderr,'')
  assert.deepEqual(readdirSync(dir),[])
  const logged=play(dir,game,['--log','--plain','--saves',dir],input)
  assert.equal(logged.status,0,logged.stderr)
  assert.equal(logged.stdout,plain.stdout)
  const folder=join(dir,'.classic-adventure-kit','playtests')
  const files=readdirSync(folder)
  assert.equal(files.length,1)
  const file=join(folder,files[0])
  assert.equal(logged.stderr,'Logging to: '+file+'\n\n')
  const text=readFileSync(file,'utf8')
  assert.match(text,/aviary \| typescript \| plain/)
  assert.match(text,/> exaine gate\n  \[unknown \+0\]/)
  assert.match(text,/Choices: Iron gate \[iron-gate\], Wooden gate/)
  assert.match(text,/> iron\n  \[ok \+0\].*"noun":"iron-gate"/)
  assert.match(text,/open it with brass key\n  \[ok \+1\].*"target":"brass-key"/)
  assert.match(text,/#5 .*Turn 0.*\n> undo/)
  assert.match(text,/#6 .*Turn 0.*\n> restart/)
  assert.doesNotMatch(text,/edged in silver|saveVersion|random|meaning|aliases|\x1b/)
  const unsafe=play(dir,game,['--log',join(dir,'walkthrough.json')],'quit\n')
  assert.equal(unsafe.status,1)
  assert.match(unsafe.stderr,/\.log file/)
  assert.deepEqual(readdirSync(dir),['.classic-adventure-kit'])
  const retry=play(dir,game,['--log',file],'quit\n')
  assert.equal(retry.status,1)
  assert.equal(readFileSync(file,'utf8'),text)
})

test('JSON logs show the actual shell, controls, interruptions and recovery without exception details',t=>{
  const dir=scratch(t)
  const file=join(dir,'a playtest.log')
  const game='examples/orchard/adventure.cak.json'
  const input='help\n/note Helpful\nload missing\nsave trial\ntake fountain\nopen gate\neast\nmove roof\nget key\nload trial\nopen gate\neast\nlift roof\ntake key\nsouth\ngive key\nnorth\nfix roof\nquit\n'
  const r=play(dir,game,['--saves',dir,'--log',file,'--ansi'],input)
  assert.equal(r.status,1) // missing slot
  const text=readFileSync(file,'utf8')
  assert.match(text,/json-rules \| plain/)
  assert.match(text,/> help\n  \[control\]/)
  assert.match(text,/Player note \| #1 .*Helpful/)
  assert.match(r.stdout,/Note recorded\./)
  assert.match(text,/> load missing\n  \[error\]/)
  assert.doesNotMatch(text,/ENOENT|slot-missing|stack/)
  assert.ok(!text.includes(dir))
  assert.match(text,/> save trial[\s\S]*Saved\./)
  assert.match(text,/> take fountain\n  \[blocked \+0\].*"verb":"take"\S*\n  \| The fountain/)
  assert.match(text,/#9 .*Turn 0.*\n> load trial/)
  assert.match(text,/Carrying: Brass key/)
  assert.match(text,/Outcome: victory[\s\S]*> quit/)
})

test('the recorder writes immediately, strips terminal controls and cannot interrupt a move',t=>{
  let text=''
  const original=createSession(aviary)
  original.start()
  assert.equal(runCommand(original, 'look').results[0].action,undefined)
  const s=createSession(aviary,{traceActions:true})
  const warn=t.mock.method(console,'error',()=>{})
  const shell=host(s,'.local',playtestRecorder(chunk=>{
    if(chunk.includes('> take')) throw Error('disk full')
    text+=chunk
  }))
  shell.start()
  assert.match(text,/Description: Moonlight/)
  shell.input('x grille')
  assert.match(text,/Brass filings/)
  shell.input('oops\x1b[31m')
  assert.doesNotMatch(text,/\x1b/)
  assert.equal(shell.input('take brass key')!.text,'I got the brass key.')
  assert.equal(shell.view().turn,1)
  assert.equal(shell.input('take silver key')!.text,'I got the silver key.')
  assert.equal(shell.view().turn,2)
  assert.equal(shell.input('/note disk full')!.text,'Could not record the note.')
  assert.equal(warn.mock.callCount(),1)
  assert.doesNotMatch(text,/I got the (?:brass|silver) key\./)
})

test('missing names only suggest public, eligible objects in both formats',()=>{
  const base={ id:'locks',title:'Locks',locations:[{id:'hall',name:'Hall',description:'A hall.'}],
    start:'hall',initial:{},objects:[
      {id:'hidden',name:'Ruby key',at:'hall',hidden:true},
      {id:'unseen',name:'Old key',at:'nowhere'},
      {id:'brass',name:'Brass key',at:'hall'},
      {id:'silver',name:'Silver key',at:'carried',portable:true}
    ]}
  const ts=defineGame({...base,register(g){
    g.standard()
    g.action('use',()=>g.ok(),{inventoryOnly:true})
  }})
  const json=loadRules({...base,actions:{use:{inventoryOnly:true,rules:[{text:'OK'}]}}})
  for(const s of [createSession(ts),createSession(json)]) {
    s.start()
    const reply=runCommand(s, 'x green key')
    assert.match(formatReply(reply.parts),/green key.*brass key.*silver key/)
    assert.doesNotMatch(formatReply(reply.parts),/ruby|old/i)
    assert.equal(reply.results.length,1)
    assert.equal(reply.turnsSpent,0)
    assert.equal(formatReply(runCommand(s, 'x brasskey').parts),"You can’t see 'brasskey' here. Try 'brass key'.")
    assert.equal(formatReply(runCommand(s, 'use gold key').parts),"You aren’t carrying 'gold key'. Try 'silver key'.")
    assert.equal(formatReply(runCommand(s, 'exaine silver key').parts),"I don’t understand 'exaine'")
    assert.equal(s.getPlayerView().turn,0)
  }
})

test('direct actions and old saves keep private references out of replies and logs in both formats',()=>{
  const base={ id:'latch',title:'Latch',start:'hall',initial:{},
    locations:[{id:'hall',name:'Hall',description:'A hall.'}],
    objects:[{id:'gold',name:'Gold lock',at:'hall'}, {id:'iron',name:'Iron lock',at:'hall'},
      {id:'secret-key',name:'Secret key',at:'nowhere'}]}
  const hidden={verb:'take',noun:'secret-key'}
  const ambiguous={verb:'turn',noun:'lock',target:'secret-key'}
  const ts=defineGame({...base,register(g){
    g.standard()
    g.action('turn',()=>g.ok())
  }})
  const json=loadRules({...base,actions:{turn:{rules:[{text:'OK'}]}}})
  for (const s of [createSession(ts,{traceActions:true}),createSession(json,{traceActions:true})]) {
    let log=''
    const h=host(s,'.local',playtestRecorder(chunk=>{ log+=chunk }))
    h.start()
    assert.equal(formatReply(s.execute(hidden).parts),'You can’t see that here.')
    assert.equal(formatReply(s.execute(ambiguous).parts),'You can’t see that here.')
    // Set up an unfinished request outside this playtest's transcript.
    assert.match(formatReply(runCommand(s, 'turn lock with secret-key').parts),/Which/)
    const current=s.snapshot()
    current.pending!.targetSource="phrase"
    s.restore(current)
    assert.equal(h.input('gold')!.text,'You can’t see that here.')
    delete current.pending!.targetSource
    Object.assign(current.pending!,{typedTarget:true})
    s.restore(current)
    assert.equal(h.input('iron')!.text,'You can’t see that here.')
    assert.doesNotMatch(log,/secret/i)
    assert.match(h.input('turn lock with red key')!.text,/Which lock/)
    s.restore(s.snapshot())
    assert.match(h.input('iron')!.text,/red key/)
    assert.equal(h.view().question,undefined)
    assert.equal(s.snapshot().pending,undefined)
    h.input('turn lock')
    assert.ok(h.view().question)
    h.input('take pencil')
    assert.equal(h.view().question,undefined)
    assert.equal(h.view().turn,0)
  }
})

test('two-word mode never suggests an unplayable multiword name',()=>{
  const s=createSession({...aviary,parser:{twoWords:true}})
  s.start()
  assert.equal(formatReply(runCommand(s, 'x brasskey').parts),"You can’t see 'brasskey' here.")
  assert.match(formatReply(runCommand(s, 'x brass').parts),/Nothing special/)
})

test('literal action traces cannot insert terminal controls or fake log rows',()=>{
  let text=''
  const s=createSession(defineGame({...aviary,register(g){
    g.action('say',a=>g.ok(a.literal),{literal:true})
  }}),{traceActions:true})
  const h=host(s,'.local',playtestRecorder(chunk=>{text+=chunk}))
  h.start()
  h.input('say "abc\u009b31mred\u2028new\u2029row"')
  assert.match(text,/literal/)
  assert.doesNotMatch(text,/[\u009b\u2028\u2029]/)
  assert.match(text,/\n  \| new\n  \| row/)
})

test('notes stay with the opening or preceding command without taking over the game',()=>{
  let text=''
  const s=createSession(aviary,{traceActions:true})
  const h=host(s,'.local',playtestRecorder(chunk=>{ text+=chunk }))
  h.start()
  assert.match(h.input('/note')!.text,/followed by your comment/)
  assert.equal(h.input(' /NOTE I want a longer opening. ')!.text,'Note recorded.')
  assert.match(text,/Player note \| Opening \| .* \| I want a longer opening\./)
  assert.equal(h.input('x gate')!.text,'Which gate?')
  const pending=s.snapshot()
  assert.equal(h.input('/note I expected a choice then a hint.')!.text,'Note recorded.')
  assert.equal(h.input('/note undo then restart')!.text,'Note recorded.')
  assert.deepEqual(s.snapshot(),pending)
  assert.match(h.input('iron')!.text,/Brass filings/)
  h.input('open iron gate with brass key')
  h.input('open wooden gate with silver key')
  assert.equal(h.view().outcome,'victory')
  assert.equal(h.input('/note Good ending.\u2028#99 \x1b[31mred')!.text,'Note recorded.')
  assert.match(text,/Player note \| #4 .*Good ending\. #99 red\n$/)
  assert.match(h.input('undo')!.text,/Undone/)
  assert.equal(h.view().turn,1)
  assert.equal(h.view().outcome,undefined)
  h.input('restart')
  assert.equal(h.view().turn,0)
  assert.equal(text.match(/Player note \| #1 /g)?.length,2)
  assert.match(text,/#2 .*\n> iron/)
  assert.match(text,/#6 .*\n> restart/)
  assert.doesNotMatch(text,/^> \/note|[\u2028\x1b]/mi)
})

test('notes require opt-in and log remains an ordinary game verb',()=>{
  const s=createSession(defineGame({...aviary,register(g){
    g.action('log',()=>g.ok('Logged a sighting.'))
  }}))
  const h=host(s,'.local')
  h.start()
  assert.match(h.input('/note My comment')!.text,/Logging is off.*--log/)
  assert.equal(h.view().turn,0)
  assert.equal(h.input('log')!.text,'Logged a sighting.')
  assert.equal(h.view().turn,1)
})
