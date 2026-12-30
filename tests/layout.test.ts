import { join } from 'node:path'
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { test } from 'node:test'
import { stripVTControlCharacters as strip } from 'node:util'
import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { render, titleScreen } from '../cli/ansi.ts'
import { widthOf, wrap } from '../cli/text.ts'
import { host } from '../cli/host.ts'
import { createSession, loadRules } from '../src/index.ts'
import hollow from '../games/the-hollow-that-answers/game.ts'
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
test('title preserves safe colors and skips artwork when it cannot fit',()=>{
  const view=createSession(moon).getPlayerView()
  view.titleArt='  \x1b[31m★\x1b[0m\x1b[5J'
  const main=titleScreen(view,80,24)
  assert.match(main,/\x1b\[31m★/)
  assert.doesNotMatch(main,/\x1b\[5J/)
  assert.doesNotMatch(titleScreen(view,40,4),/★/)
})
test('both Hollow editions show the same ANSI title once or fall back to text',()=>{
  const rules=loadRules(JSON.parse(readFileSync('games/the-hollow-that-answers/adventure.json','utf8')))
  const view=createSession(hollow).getPlayerView()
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
    type('\ropen gate then east then move roof then examine hive\rsave\rrestart\rrestore\r/note More detail here.\rwhte')
    Object.assign(process.stdout,{columns:40,rows:12})
    process.stdout.emit('resize')
    for(const key of ['\x1bOQ','\x1b[5~','\x1b[6~','\x1b[D','\x1b[D']) input.write(key)
    type('i\r')
    assert.equal(s.getPlayerView().turn,3)
    assert.equal(s.snapshot().focus,'white')
    type('take key then south then give key then north then fix roof\r')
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
  assert.match(log,/Room: An iron gate/)
  assert.match(log,/Player note \| #4 .*More detail here\./)
  assert.match(log,/Player note \| #6 .*Liked the ending\./)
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
  assert.match(game.start(true),/The audience cheers\.\nVICTORY\nScore 5/)
  assert.match(game.input('restart')!,/VICTORY\nScore 5/)
})
