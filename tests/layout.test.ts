import { tmpdir } from 'node:os'
import { formatReply, runCommand } from '../src/helpers.ts'
import { join } from 'node:path'
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { test } from 'node:test'
import { stripVTControlCharacters as strip } from 'node:util'
import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { render, scene, titleScreen } from '../cli/ansi.ts'
import { widthOf, wrap } from '../cli/text.ts'
import { host } from '../cli/host.ts'
import { defineGame, loadRules } from '../src/index.ts'
import { createSession } from '../src/runtime.ts'
import { panelEntry } from '../src/helpers.ts'
import { hollow, loadGame } from './games.ts'
import moon from '../games/paper-moon/game.cak.ts'

test('normal prose wraps on word boundaries in both panels and the text shell',()=>{
  const s=createSession(moon)
  const lines=formatReply(s.start().parts)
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
test('ANSI moves whole object and exit names to a new line, including names with commas',()=>{
  const view={
    screen:'play' as const,title:'Hall',turn:0,
    visibleObjects:[{name:'Polished brass'},{name:'Helmeted skeleton'}],
    inventory:[{name:'Copper lamp'},{name:'Rope, tightly coiled'}],
    exits:[{label:'West to the road'},{label:'East through the gate'}],
    carriedContents:[{name:'A miniature clock with very long brass hands'}]
  }
  assert.ok(scene(view).includes('You see     Polished brass, Helmeted skeleton'))
  for (const columns of [25,39,40,41]) {
    const frame=strip(render(view,[],{draft:'',cursor:0,offset:0},columns,40))
    assert.match(frame,/Polished brass,\r\n *Helmeted skeleton/)
    assert.match(frame,/Copper lamp,\r\n *Rope, tightly coiled/)
    assert.match(frame,/West to the road,\r\n *East through the gate/)
    assert.ok(frame.includes('A miniature clock'))
    assert.ok(frame.split('\r\n').every(line=>widthOf(line)<columns))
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
test('only the Classic terminal adds its credit to the ANSI title, when space permits',async()=>{
  for (const file of ['game.cak.ts','adventure.cak.json']) {
    const shell=host(createSession(await loadGame('examples/orchard',file)),'.local')
    const credit='Made with Classic Adventure Kit'
    const view=shell.view()
    const title=(w:number,h:number)=>strip(titleScreen(view,w,h,undefined,shell.titleCredit))
    for (const [w,h] of [[80,24],[40,16]]) {
      const page=title(w,h)
      assert.match(page,/The Orchard[\s\S]+Made with Classic Adventure Kit\s+Press Enter to begin\./)
      assert.equal(page.split(credit).length,2)
    }
    for (const small of [title(30,16),title(40,5)]) {
      assert.ok(!small.includes(credit))
      assert.ok(small.includes('Press Enter to begin.'))
    }
    assert.ok(!JSON.stringify(view).includes(credit))
    assert.ok(!shell.start().text.includes(credit))
    assert.equal(shell.titleCredit,credit)
  }
})
if (hollow) test('both Hollow editions show the same ANSI title once or fall back to text',async()=>{
  const rules=await loadGame(hollow,'adventure.cak.json')
  const view=createSession(await loadGame(hollow,'game.cak.ts')).getPlayerView()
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
    import { createSession } from './src/runtime.ts'
    import game from './examples/orchard/game.cak.ts'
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
  assert.equal(r.stdout.match(/Made with Classic Adventure Kit/g)?.length,1)
  assert.match(r.stdout,/VICTORY/)
  const log=readFileSync(join(saves,'ansi.log'),'utf8')
  assert.doesNotMatch(log,/Made with Classic Adventure Kit/)
  assert.match(log,/typescript \| ansi/)
  assert.match(log,/Description: Water trickles into a stone fountain/)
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

test('plain play keeps piped commands in order during async startup and omits terminal codes',()=>{
  const code=String.raw`
    import {playPlain} from './cli/plain.ts'
    import assert from 'node:assert/strict'
    import {setTimeout as pause} from 'node:timers/promises'
    const calls=[]
    let busy=false
    const game={
      title:'Adventure\x1b[2J',
      async start(){ await pause(10); return {text:'Ready'} },
      async input(line){
        assert.ok(!busy)
        busy=true
        await pause(5)
        calls.push(line)
        busy=false
        if(line==='quit') return null
        return {text:'\x1b]0;unsafe\x07'+line+'\x1b[5J'}
      },
      picture(){ throw Error('No picture in a pipe') },
      onPresented(mode){ calls.push(mode) },
      close(){ calls.push('closed') }
    }
    await playPlain(game)
    assert.deepEqual(calls,['plain','one','plain','two','plain','quit','closed'])
  `
  const r=spawnSync(process.execPath,['--input-type=module','-e',code],{
    encoding:'utf8',windowsHide:true,timeout:10000,input:'one\n\ntwo\nquit\n'
  })
  assert.equal(r.status,0,r.stderr)
  assert.match(r.stdout,/Adventure\nReady\n> one\n> > two\n> /)
  assert.doesNotMatch(r.stdout,/\x1b|Working|unsafe/)
})

test('async ANSI play waits, sanitizes errors, draws once per turn and restores on interrupt',()=>{
  const code=String.raw`
    import {PassThrough} from 'node:stream'
    import {setImmediate as tick} from 'node:timers/promises'
    import assert from 'node:assert/strict'
    import {playAnsi} from './cli/ansi.ts'
    const input=new PassThrough()
    input.isRaw=false
    input.setRawMode=raw=>{input.isRaw=raw}
    Object.defineProperty(process,'stdin',{value:input})
    Object.assign(process.stdout,{columns:80,rows:30})
    const original=process.stdout.listenerCount('resize')
    let open=false, pending, closed=0
    const calls=[]
    const finished=playAnsi({
      title:'Test',
      view:()=>open ? {
        title:'Test',screen:'play',location:{name:'Pier',description:'Still water.'},
        objective:'Find the boat',optionalObjectives:['Keep dry']
      } : {title:'Test',screen:'title'},
      async start(){ calls.push('start'); await tick(); open=true; return {text:'Ready.'} },
      async input(line){
        calls.push(line)
        if(line==='bad') throw Error('Try again.\x1b[3J')
        if(line==='last') return new Promise(resolve=>{pending=resolve})
        return {text:'Answered.'}
      },
      picture:()=>['\x1b[36mPICTURE\x1b[0m\x1b[5J'],
      onPresented:mode=>calls.push(mode),
      close:()=>closed++
    })
    input.write('z\r\r')
    await tick()
    input.write('bad\r')
    await tick()
    input.write('ok\r')
    await tick()
    input.write('\x1bOQ')
    process.stdout.emit('resize')
    input.write('last\rignored\r')
    input.write('\x03')
    await finished
    pending({text:'TOO LATE'})
    await tick()
    assert.equal(input.isRaw,false)
    assert.equal(input.listenerCount('keypress'),0)
    assert.equal(process.stdout.listenerCount('resize'),original)
    assert.deepEqual(calls,['start','ansi','bad','ok','ansi','last'])
    assert.equal(closed,1)
  `
  const r=spawnSync(process.execPath,['--input-type=module','-e',code],{
    encoding:'utf8',windowsHide:true,timeout:10000
  })
  assert.equal(r.status,0,r.stderr)
  assert.match(r.stdout,/Press Enter[\s\S]*Working…[\s\S]*Ready\./)
  assert.match(r.stdout,/PICTURE[\s\S]*Keep dry[\s\S]*Try again\.[\s\S]*Answered\./)
  assert.doesNotMatch(r.stdout,/TOO LATE|\x1b\[[35]J/)
  assert.ok(r.stdout.endsWith('\x1b[?1049l'))
})

test('quiet arrivals keep their own destination in ANSI history, even after moving back',()=>{
  const game = {
    id:'route',title:'Trail',initial:{},start:'a',
    locations:[{id:'a',name:'A',description:'Outside.',exits:[{id:'east',destinationId:'b'}]},
               {id:'b',name:'B',description:'Inside.',exits:[{id:'west',destinationId:'a'}]}]
  }
  for (const session of [createSession(defineGame({...game,register(g){ g.standard() }})),createSession(loadRules(game))]) {
    const shell=host(session,'.local')
    assert.equal(shell.start().besideScene?.text,'')
    const entry=shell.input('e')!
    assert.equal(entry.text,'Inside.\n\nExits: west')
    assert.equal(entry.besideScene?.text,'B')
    const log=['> e',entry]
    const draw=(height:number)=>strip(render(shell.view(),log,{draft:'',cursor:0,offset:0},80,height))
    assert.match(draw(30),/> e\s+B\s+>/)
    assert.match(draw(8),/> e\s+Inside\.\s+Exits: west\s+>/)
    log.push('> look',shell.input('look')!,'> w',shell.input('w')!)
    const history = draw(30)
    assert.match(history,/> e\s+B\s+> look\s+Inside\.\s+Exits: west\s+> w\s+A\s+> $/)
    assert.match(draw(8),/> w\s+Outside\./)
    assert.equal(draw(30),history)
  }
})

test('an arrival captures scripted changes and plain play prints later changes once',()=>{
  const data = {
    id:'dock',title:'Tides',start:'road',initial:{},
    locations:[{id:'road',name:'Road',description:'Dry.',exits:[{id:'east',destinationId:'pier'}]},
      {id:'pier',name:'Pier',description:'Low tide.'}],
    objects:[{id:'boat',name:'Boat',at:'nowhere'}]
  }
  const ts=defineGame({...data,register(g){
    g.standard()
    g.on('enter',()=>{g.location.description='Rising tide.'})
    g.on('turnEnd',({verb})=>{
      if (verb==='go') g.place('boat','pier')
      if (verb==='wait') {
        g.location.description='High tide.'
        g.place('boat','nowhere')
      }
    })
  }})
  const json=loadRules({...data,events:{
    enter:[{effects:[{location:'pier',description:'Rising tide.'}]}],
    turnEnd:[
      {if:{verb:'go'},effects:[{moveObject:'boat',to:'pier'}]},
      {if:{verb:'wait'},effects:[{location:'pier',description:'High tide.'},{moveObject:'boat',to:'nowhere'}]}
    ]
  }})
  for (const fresh of [()=>createSession(ts),()=>createSession(json)]) {
    const tty=host(fresh(),'.local',undefined,'plain')
    tty.start()
    assert.equal(tty.input('east')!.text,'** Pier **\n\nRising tide.\n\nYou see Boat.')
    assert.equal(tty.input('wait')!.text,'Time passes.\n\n** Pier **\n\nHigh tide.')
    assert.equal(tty.input('wait')!.text,'Time passes.')
    assert.equal(tty.input('look')!.text,'** Pier **\n\nHigh tide.')
    const shell=host(fresh(),'.local')
    shell.start()
    const arrival=shell.input('east')!
    const log=['> east',arrival]
    const draw=()=>strip(render(shell.view(),log,{draft:'',cursor:0,offset:0},80,30))
    assert.equal(arrival.text,'Rising tide.\n\nYou see Boat.')
    assert.match(draw(),/Rising tide\.[\s\S]*Boat/)
    const wait=shell.input('wait')!
    assert.equal(wait.text,'Time passes.')
    log.push('> wait',wait)
    const frame=draw()
    assert.match(frame,/High tide\.[\s\S]*> east\s+Pier\s+> wait\s+Time passes\./)
    assert.doesNotMatch(frame,/Rising tide|Boat/)
    assert.equal(arrival.text,'Rising tide.\n\nYou see Boat.')
    assert.equal(shell.input('look')!.text,'High tide.')
  }
})

test('plain play keeps a timed LOOK, adds the updated room, and never repeats undo or restore',t=>{
  const data = {
    id:'tide',title:'Tide',initial:{},start:'pier',
    locations:[{id:'pier',name:'Pier',description:'Low tide.'}]
  }
  const ts=defineGame({...data,register(g){
    g.standard(['look'],{turns:1})
    g.on('turnEnd',()=>{g.location.description='High tide.'})
  }})
  const json=loadRules({...data,actions:{look:{turns:1}},
    events:{turnEnd:[{effects:[{location:'pier',description:'High tide.'}]}]}})
  const directory=mkdtempSync(join(tmpdir(),'tide-'))
  t.after(()=>rmSync(directory,{recursive:true,force:true}))
  for (const session of [createSession(ts),createSession(json)]) {
    const tty=host(session,directory,undefined,'plain')
    const low = '** Pier **\n\nLow tide.'
    const high = '** Pier **\n\nHigh tide.'
    assert.equal(tty.start().text,low)
    tty.input('save')
    assert.equal(tty.input('look')!.text,low+'\n\n'+high)
    assert.equal(tty.view().turn,1)
    assert.equal(tty.input('undo')!.text,'Undone.\n\n'+low)
    tty.input('look')
    assert.equal(tty.input('look')!.text,high)
    assert.equal(tty.input('restore')!.text,'Restored.\n\n'+low)
  }
})

test('plain play preserves custom LOOK and ignores object-only and exit-only changes',()=>{
  const data = {
    id:'cell',title:'Cell',initial:{},start:'cell',
    locations:[{id:'cell',name:'Cell',description:'Cold stone.',exits:[{id:'east',destinationId:'cell',hidden:true}]}],
    objects:[{id:'coin',name:'Coin',at:'cell',portable:true}]
  }
  const ts=defineGame({...data,register(g){
    g.standard(['take','drop','wait'])
    g.action('look',()=>g.ok('A chalk mark.'))
    g.on('after',({verb})=>{if (verb==='wait') g.exit('east').hidden=false})
  }})
  const json=loadRules({...data,actions:{look:{rules:[{text:'A chalk mark.'}]}},
    events:{after:[{if:{verb:'wait'},effects:[{location:'cell',exit:'east',hidden:false}]}]}})
  for (const session of [createSession(ts),createSession(json)]) {
    const tty=host(session,'.local',undefined,'plain')
    tty.start()
    assert.equal(tty.input('look')!.text,'A chalk mark.')
    assert.equal(tty.input('take coin')!.text,'I got the coin.')
    assert.equal(tty.input('drop coin')!.text,'Dropped.')
    assert.equal(tty.input('wait')!.text,'Time passes.')
    assert.equal(tty.view().exits[0].id,'east')
  }
})

test('plain play omits only the final automatic lists and brings them back on undo',()=>{
  const game=defineGame({
    id:'tide',title:'Tide',initial:{},start:'pier',
    locations:[{id:'pier',name:'Pier',description:'Low tide.',exits:[{id:'east',destinationId:'pier'}]}],
    objects:[{id:'boat',name:'Boat',at:'pier'}],
    register(g) {
      g.standard(['go'])
      g.on('after',()=>{g.data.score=3; return g.lose('The tide has turned.')})
    }
  })
  const tty=host(createSession(game),'.local',undefined,'plain')
  const opening=tty.start().text
  assert.match(opening,/You see Boat\.\n\nExits: East/i)
  const last=tty.input('east')!.text
  assert.match(last,/\*\* Pier \*\*\n\nLow tide\.\n\nThe tide has turned\.\nDEFEAT\nScore 3\nUNDO/)
  assert.doesNotMatch(last,/You see|Exits:/)
  assert.equal(tty.view().visibleObjects[0].id,'boat')
  assert.equal(tty.view().exits[0].id,'east')
  assert.equal(tty.input('undo')!.text,'Undone.\n\n'+opening)
})

test('an ending on arrival keeps its words and score beside the panel and after undo',()=>{
  const game=defineGame({
    id:'path',title:'Path',initial:{},start:'a',
    locations:[{id:'a',name:'A',description:'Outside.',exits:[{id:'east',destinationId:'b'}]},
               {id:'b',name:'B',description:'Inside.'}],
    register(g) {
      g.standard()
      g.on('after',()=>{g.data.score=3; return g.win('You made it.')})
    }
  })
  const shell=host(createSession(game),'.local')
  shell.start()
  const last=shell.input('e')!
  const log=['> e',last]
  const draw=()=>strip(render(shell.view(),log,{draft:'',cursor:0,offset:0},80,30))
  assert.match(last.text,/Inside\.\s+You made it\.\s+VICTORY\s+Score 3/)
  assert.equal(draw().match(/Inside\./g)?.length,1)
  log.push('> undo',shell.input('undo')!)
  assert.match(draw(),/> e\s+You made it\.\s+VICTORY\s+Score 3[\s\S]*> undo\s+Undone\./)
  assert.doesNotMatch(draw(),/Inside\./)
})

test('a new description, image, or ending never expands an older automatic description',()=>{
  const saved = {id:'hut',name:'Hut',description:'The hut is dark.',illustration:{kind:'image',ref:'old'}}
  const entry = {text:saved.description,besideScene:{text:'',location:saved}}
  const question = {prompt:'Which door?'}
  const draw=(id:string,description:string,screen:'play'|'end'='play')=>{
    const location = {...saved,id,description,illustration:{kind:'image',ref:'new'}}
    return strip(render({title:'Home',screen,location,question:screen==='play' ? question : undefined},
      [entry,'> open door',{text:question.prompt,withoutPrompt:''}],{draft:'',cursor:0,offset:0},80,30))
  }
  const frame=draw('hut',saved.description)
  assert.equal(frame.split(saved.description).length,2)
  assert.equal(frame.split(question.prompt).length,2)
  assert.equal(draw('other-hut',saved.description).split(saved.description).length,2)
  assert.doesNotMatch(draw('hut','Daylight.'),/The hut is dark\./)
  assert.doesNotMatch(draw('hut','Daylight.','end'),/The hut is dark\./)
})

test('ANSI titles reserve a row before Enter and size pictures around the host credit',()=>{
  const view = {screen:'title' as const,title:'The Ferry'}
  const picture = (_width:number,height:number)=>Array(height).fill('WATER')
  for (const credit of [undefined,'Made with a test host']) {
    const rows = strip(titleScreen(view,80,24,picture,credit)).split('\r\n')
    assert.equal(rows.length,24)
    assert.equal(rows.at(-1)?.trim(),'Press Enter to begin.')
    assert.equal(rows.at(-2),'')
    assert.equal(rows.at(-3)?.trim(),credit ?? 'WATER')
    assert.ok(rows.some(line=>line.trim()==='WATER'))
    assert.equal(rows.filter(line=>line.includes('Made with')).length,credit ? 1 : 0)
  }
  for (const width of [12,24,45]) for (const height of [1,2,3,4,5,6,8]) {
    const small={...view,title:'In which a long title has to share a small window with the start prompt'}
    const rows=strip(titleScreen(small,width,height,picture,'Made with a test host')).split('\r\n')
    assert.ok(rows.length<=height)
    assert.ok(rows.every(line=>widthOf(line)<width))
    assert.match(rows.at(-1)!,/Enter/)
    if (height>=3) assert.equal(rows.at(-2),'')
  }
})

test('ANSI edits, command recall and a pending turn repaint only the command row after a resize',()=>{
  const code=String.raw`
    import {PassThrough} from 'node:stream'
    import {stripVTControlCharacters as strip} from 'node:util'
    import {setImmediate as tick} from 'node:timers/promises'
    import assert from 'node:assert/strict'
    import {playAnsi} from './cli/ansi.ts'
    const input=new PassThrough()
    input.isRaw=false
    input.setRawMode=raw=>{input.isRaw=raw}
    Object.defineProperty(process,'stdin',{value:input})
    const output=process.stdout
    const writes=[]
    Object.assign(output,{columns:120,rows:40,write(text){writes.push(text);return true}})
    let open=false, pictures=0, reply
    const finished=playAnsi({
      title:'Crossing',
      titleCredit:'Made with a test host', openingMessage:'Getting ready…',
      view:()=>open? {title:'Crossing',screen:'play',location:{name:'Pier',description:'Still water.'}} :
                      {title:'Crossing',screen:'title'},
      async start(){ await tick(); open=true; return {text:'Ready.'} },
      input(line,onOpening){
        if (line==='again') onOpening()
        else assert.equal(line,'wait')
        return new Promise(resolve=>{reply=resolve})
      },
      picture(width,height){ pictures++; return Array(height).fill('WATER') }
    })
    input.write('\r')
    assert.equal(strip(writes.at(-1)),'\r\n'.repeat(19)+' '.repeat(53)+'Getting ready…')
    await tick()
    assert.match(writes.at(-1),/WATER[\s\S]*Still water\./)
    const row=()=>writes.at(-1).match(/\x1b\[(\d+);\d+H$/)[1]
    const first=row()
    let count=pictures
    function edit(key,column) {
      const before=writes.length
      input.write(key)
      assert.equal(writes.length,before+1)
      const patch=writes.at(-1)
      assert.doesNotMatch(patch,/WATER|\x1b\[2J|Still water|[\r\n]/)
      assert.ok(patch.startsWith('\x1b['+current+';1H\x1b[2K'))
      assert.ok(patch.endsWith('\x1b['+current+';'+column+'H'))
      assert.equal(pictures,count)
    }
    let current=first
    edit('w',6)
    edit('a',7)
    edit('t',8)
    edit('\x1b[D',7)
    Object.assign(output,{columns:50,rows:20})
    output.emit('resize')
    assert.equal(pictures,count+1)
    assert.match(strip(writes.at(-1)),/WATER[\s\S]*> wat$/)
    current=row()
    assert.notEqual(first,current)
    count=pictures
    edit('i',6)
    assert.equal(strip(writes.at(-1)),'> wait')
    edit('\x1b[F',7)
    edit('\x7f',6)
    assert.equal(strip(writes.at(-1)),'> wai')
    edit('t',7)
    edit('\r',9)
    assert.equal(strip(writes.at(-1)),'Working…')
    reply({text:'A minute passes.'})
    await tick()
    assert.equal(pictures,count+1)
    assert.match(strip(writes.at(-1)),/WATER[\s\S]*> wait[\s\S]*A minute passes\./)
    current=row()
    count=pictures
    edit('\x1b[A',7)
    assert.equal(strip(writes.at(-1)),'> wait')
    edit('\x1b[B',3)
    assert.equal(strip(writes.at(-1)),'> ')
    input.write('again\r')
    assert.equal(strip(writes.at(-1)),'\r\n'.repeat(9)+' '.repeat(18)+'Getting ready…')
    Object.assign(output,{columns:120,rows:40})
    output.emit('resize')
    assert.equal(strip(writes.at(-1)),'\r\n'.repeat(19)+' '.repeat(53)+'Getting ready…')
    reply({text:'A fresh opening.'})
    await tick()
    assert.match(strip(writes.at(-1)),/WATER[\s\S]*A fresh opening\./)
    input.write('wait\r')
    assert.equal(strip(writes.at(-1)),'  Working…')
    reply({text:'A minute passes.'})
    await tick()
    input.write('\x03')
    await finished
  `
  const result=spawnSync(process.execPath,['--input-type=module','-e',code],{
    encoding:'utf8',windowsHide:true,timeout:10000
  })
  assert.equal(result.status,0,result.stderr)
})
