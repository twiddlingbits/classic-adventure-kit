import { tmpdir } from 'node:os'
import { runCommand } from '../src/index.ts'
import { join } from 'node:path'
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { test } from 'node:test'
import { stripVTControlCharacters as strip } from 'node:util'
import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { render, titleScreen } from '../cli/ansi.ts'
import { widthOf, wrap } from '../cli/text.ts'
import { host } from '../cli/host.ts'
import { createSession, defineGame, loadRules, panelEntry } from '../src/index.ts'
import { hollow, loadGame } from './games.ts'
import moon from '../games/paper-moon/game.ts'

test('normal prose wraps on word boundaries in both panels and the text shell',()=>{
  const s=createSession(moon)
  const lines=s.start().text
  for (const width of [39,78,90,119]) {
    const rows=wrap(lines,width)
    assert.ok(rows.every(row=>widthOf(row)<=width))
    assert.equal(rows.join(' '),lines.replaceAll('\n',' '))
    const frame=strip(render(s.getPlayerView(),[moon.opening!],{draft:'look',cursor:4,offset:0},width+1,30))
    assert.ok(frame.split('\r\n').every(row=>widthOf(row)<=width))
    assert.ok(frame.includes('You see'))
    assert.match(frame,/> look$/)
  }
})
test('LOOK prints the whole room in the stream even with the same scene above it',()=>{
  const data = {
    id:'attic',title:'Attic',initial:{},start:'top',opening:'The door shuts.',
    locations:[{id:'top',name:'Attic',description:'Bright rafters.',exits:[{id:'down',destinationId:'top'}]}],
    objects:[{id:'lamp',name:'Brass lamp',at:'top'}]
  }
  for (const shell of [host(createSession(defineGame({...data,register(g){g.standard()}})),'.local'),
    host(createSession(loadRules(data)),'.local')]) {
    const opening = shell.start()
    const expected = 'Bright rafters.\n\nYou see Brass lamp.\n\nExits: down'
    assert.equal(opening.text,data.opening+'\n\n'+expected)
    const look = shell.input('look')!
    assert.equal(look.text,expected)
    const frame = strip(render(shell.view(),[opening,'> look',look],{draft:'',cursor:0,offset:0},80,40))
    assert.equal(frame.match(/Bright rafters\./g)?.length,2)
    assert.deepEqual(frame.split('> look')[1].split('\r\n').slice(1,6).map(line=>line.trim()), expected.split('\n'))
    assert.equal(shell.view().turn,0)
  }
})

test('restoring a pending question prints it once with or without the ANSI scene panel',()=>{
  const data = {
    id:'gate',title:'Gate',start:'yard',initial:{},
    locations:[{id:'yard',name:'Yard',description:'Two gates.'}],
    objects:[{id:'red',name:'Red gate',at:'yard'},{id:'blue',name:'Blue gate',at:'yard'}]
  }
  for (const session of [createSession(defineGame({...data,register(g){g.standard()}})),createSession(loadRules(data))]) {
    session.start()
    const ask = runCommand(session, 'examine gate')
    assert.equal(ask.status,'clarify')
    const directory = mkdtempSync(join(tmpdir(),'pending-'))
    const shell = host(session,directory)
    shell.input('save')
    const entry = shell.input('restore')!
    rmSync(directory,{recursive:true,force:true})
    const view = session.getPlayerView()
    assert.equal(entry.besideScene?.withoutPrompt,'Restored.')
    assert.ok(entry.withoutPrompt?.includes('Two gates.'))
    for (const height of [9,10,11,40]) {
      const frame = strip(render(view,[entry],{draft:'',cursor:0,offset:0},80,height))
      assert.equal(frame.split(view.question!.prompt).length,2)
      assert.equal(frame.split('Two gates.').length,2)
    }
  }
})

test('the terminal and web panel keep earlier stops and literal words after a JSON round trip',()=>{
  const game = defineGame({
    id:'route',title:'A walk',start:'a',initial:{},opening:'Which gate?',
    locations:[
      {id:'a',name:'A',description:'First.',exits:[{id:'east',destinationId:'b'}]},
      {id:'b',name:'B',description:'Middle.',exits:[{id:'east',destinationId:'c'}]},
      {id:'c',name:'C',description:'Home.'}
    ],
    register(g){ g.standard(); g.on('enter',()=>g.ok('Home.')) }
  })
  const s = createSession(game)
  const plain = s.start()
  const shell = host(createSession(game),'.local')
  assert.deepEqual(shell.start(),panelEntry(plain,s.getPlayerView().location))
  const move = {verb:'go',noun:'east'}
  const route = JSON.parse(JSON.stringify(s.executeLine([move,move])))
  const view = s.getPlayerView()
  const entry = panelEntry(route,view.location)
  assert.equal(entry.besideScene?.text,'Home.\n\nMiddle.\n\nExits: east\n\nHome.')
  const draw = (height:number) => strip(render(view,[entry],{draft:'',cursor:0,offset:0},80,height))
  assert.match(draw(40),/Middle\./)
  assert.equal(draw(40).match(/Home\./g)?.length,3)
  assert.match(draw(8),/Home\./)
  const look = runCommand(s, 'look')
  assert.equal(panelEntry(look,view.location).besideScene,undefined)
  const question = {...view,question:{choices:[{id:'gate',name:'Gate'}],prompt:'Which gate?'}}
  const words = strip(render(question,['Which gate?',{text:'Which gate?',withoutPrompt:''}],
    {draft:'',cursor:0,offset:0},80,40))
  assert.equal(words.match(/Which gate\?/g)?.length,2)
})

test('title preserves safe colors and skips artwork when it cannot fit',()=>{
  const view=createSession(moon).getPlayerView()
  view.titleArt='  \x1b[31m★\x1b[0m\x1b[5J'
  const main=titleScreen(view,80,24)
  assert.match(main,/\x1b\[31m★/)
  assert.doesNotMatch(main,/\x1b\[5J/)
  assert.doesNotMatch(titleScreen(view,40,4),/★/)
})
if (hollow) test('both Hollow editions show the same ANSI title once or fall back to text',async()=>{
  const rules=await loadGame(hollow,'adventure.json')
  const view=createSession(await loadGame(hollow,'game.ts')).getPlayerView()
  assert.equal(view.titleArt,createSession(rules).getPlayerView().titleArt)
  const large=strip(titleScreen(view,80,24))
  assert.match(large,/▟█▙/)
  assert.match(large,/H O L L O W/)
  assert.ok(!large.includes(view.title))
  assert.ok(large.split('\n').length<=24)
  for (const small of [titleScreen(view,40,24),titleScreen(view,80,18)]) {
    assert.ok(strip(small).includes(view.title))
    assert.doesNotMatch(strip(small),/▟█▙/)
  }
})
test('a terminal restores a pending reply, resizes, scrolls and edits before answering',t=>{
  mkdirSync('.local',{recursive:true})
  const saves=mkdtempSync('.local/ansi-layout-')
  t.after(()=>rmSync(saves,{recursive:true,force:true}))
  const code=String.raw`
    import {PassThrough} from 'node:stream'
    import {host} from './cli/host.ts'
    import {openPlaytestLog} from './cli/playtest.ts'
    import {playAnsi} from './cli/ansi.ts'
    import {createSession} from './src/index.ts'
    import game from './examples/orchard/game.ts'
    import assert from 'node:assert/strict'
    const input=new PassThrough()
    input.isRaw=false
    input.setRawMode=raw=>{input.isRaw=raw}
    Object.defineProperty(process,'stdin',{value:input})
    Object.assign(process.stdout,{columns:80,rows:24})
    const s=createSession(game,{traceActions:true})
    const record=openPlaytestLog(process.argv[1]+'/ansi.log',s,'ansi')
    const shell=host(s,process.argv[1],record)
    playAnsi(shell)
    const type=text=>{for(const key of text) input.write(key)}
    type('\ropen gate\reast\rmove roof\rexamine hive\rsave\rrestart\rrestore\r/note More detail here.\rwhte')
    Object.assign(process.stdout,{columns:40,rows:12})
    process.stdout.emit('resize')
    for(const key of ['\x1bOQ','\x1b[5~','\x1b[6~','\x1b[D','\x1b[D']) input.write(key)
    type('i\r')
    assert.equal(s.getPlayerView().turn,3)
    assert.equal(s.snapshot().focus,'white')
    type('take key\rsouth\rgive key\rnorth\rfix roof\r')
    assert.equal(s.getPlayerView().outcome,'victory')
    type('/note Liked the ending.\rquit\r')
    assert.equal(input.isRaw,false)
  `
  const r=spawnSync(process.execPath,['--input-type=module','-e',code,saves],
    {encoding:'utf8',windowsHide:true,timeout:10000})
  assert.equal(r.status,0,r.stderr)
  assert.match(r.stdout,/steady humming/)
  assert.match(r.stdout,/VICTORY/)
  const log=readFileSync(join(saves,'ansi.log'),'utf8')
  assert.match(log,/typescript \| ansi/)
  assert.match(log,/Description: An iron gate/)
  assert.match(log,/Player note \| #7 .*More detail here\./)
  assert.match(log,/Player note \| #13 .*Liked the ending\./)
  assert.match(log,/> white\n  \[ok \+0\].*"noun":"white"/)
  assert.doesNotMatch(log,/whte|\x1b/)
  assert.match(log,/Outcome: victory[\s\S]*> quit/)
})

test('an ending during the opening shows the result and score on both start and restart',()=>{
  const game = host(createSession({...moon, register(g) {
    g.on('start',()=>{
      g.data.score = 5
      return g.win('The audience cheers.')
    })
  }}),'.local')
  assert.match(game.start().text,/The audience cheers\.\nVICTORY\nScore 5/)
  assert.match(game.input('restart')!.text,/VICTORY\nScore 5/)
})
