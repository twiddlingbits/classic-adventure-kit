import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { crc32, deflateSync } from 'node:zlib'
import { render, titleScreen } from '../cli/ansi.ts'
import type { TerminalBitmap } from '../cli/terminal.ts'
import { pictureRows } from '../cli/text.ts'

// A single red pixel with enough ancillary data to require several Kitty chunks.
function chunk(kind:string,data:Buffer) {
  const body=Buffer.concat([Buffer.from(kind),data])
  const packet=Buffer.alloc(data.length+12)
  packet.writeUInt32BE(data.length)
  body.copy(packet,4)
  packet.writeUInt32BE(crc32(body),body.length+4)
  return packet
}
const png=Buffer.concat([
  Buffer.from('89504e470d0a1a0a','hex'),
  chunk('IHDR',Buffer.from('00000001000000010802000000','hex')),
  chunk('tEXt',Buffer.from('Comment\0'+'x'.repeat(7000))),
  chunk('IDAT',deflateSync(Buffer.from([0,255,0,0]))),
  chunk('IEND',Buffer.alloc(0))
]).toString('base64')
const sixel='"1;1;12;12#0;2;100;0;0#1;2;0;0;100#0!12~$#1?@-#1!12~'
const bitmap=(protocol:TerminalBitmap['protocol']):TerminalBitmap=>({
  columns:12,rows:4,protocol,data:protocol==='sixel'?sixel:png
})
const view={screen:'play' as const,title:'Pier',location:{name:'Pier',description:'Still water.'}}
const editor={draft:'look',cursor:4,offset:0}

test('native graphics use bounded cells, leave empty rows and restore both ANSI cursors',()=>{
  for (const protocol of ['sixel','kitty','iterm'] as const) {
    const image=()=>bitmap(protocol)
    const encoded=pictureRows(image,80,24,true).bitmap!.sequence
    if (protocol==='sixel') assert.equal(encoded,'\x1bP0;1;0q'+sixel+'\x1b\\')
    if (protocol==='iterm') assert.equal(encoded,'\x1b]1337;File=inline=1;width=12;height=4:'+png+'\x07')
    if (protocol==='kitty') {
      const chunks=encoded.split('\x1b\\').slice(0,-1)
      assert.equal(chunks.length,3)
      assert.ok(chunks[0].startsWith('\x1b_Ga=T,f=100,q=2,C=1,c=12,r=4,i='+process.pid+',m=1;'))
      assert.ok(chunks[1].startsWith('\x1b_Gm=1;'))
      assert.ok(chunks[2].startsWith('\x1b_Gm=0;'))
      assert.equal(chunks.map(c=>c.split(';')[1]).join(''),png)
      assert.ok(chunks.every(c=>c.split(';')[1].length<=4096))
    }
    const title=titleScreen({...view,screen:'title'},80,24,image,'Credit')
    assert.ok(title.includes('Credit\r\n\r\n'))
    assert.ok(title.endsWith('\x1b[11;35H'+encoded+'\x1b[18;51H'))
    const frame=render(view,['Ready.'],editor,80,24,image)
    const [before,after]=frame.split(encoded)
    assert.ok(before.endsWith('\x1b[4;34H'))
    assert.ok(before.split('\r\n').slice(2,8).every(row=>!row.trim()))
    assert.match(before,/Still water\.[\s\S]*Ready\.[\s\S]*look/)
    assert.equal(after,'\x1b['+before.split('\r\n').length+';9H')
    assert.equal(render(view,[],editor,80,8,image),render(view,[],editor,80,8))
  }
})

test('oversized, malformed and control-bearing picture payloads are ignored',()=>{
  const image=bitmap('sixel')
  for (const change of [
    {columns:81},{columns:0},{columns:1.5},{rows:25},{rows:-1},{rows:Infinity},
    {data:sixel+'\x1b\\\x1b[2J'},{data:sixel+'\u009c'},{data:'junk'}, {data:'"1;1;2;6!9999~'},
    {data:'"1;1;2;6#0;2;150;10;0~'}, {data:'"1;1;2;6#0~-~'}, {data:'"1;1;2561;6~'},
    {data:png,protocol:'unknown'}, {data:png+'\x07',protocol:'iterm'},
    {data:'A'.repeat(80),protocol:'iterm'}, {data:png.slice(0,-24),protocol:'kitty'},
    {data:png.slice(0,48)+'\x1b\\\x1b7'+png.slice(52),protocol:'kitty'}
  ]) {
    const invalid=()=>({...image,...change}) as TerminalBitmap
    assert.deepEqual(pictureRows(invalid,80,24).lines,[])
    assert.equal(titleScreen(view,80,24,invalid),titleScreen(view,80,24))
  }
  const art=pictureRows(()=>['\x1b[36mBlue\x1b[2J'],80,24)
  assert.deepEqual(art.lines,['\x1b[36mBlue\x1b[0m'])
  assert.deepEqual(pictureRows(()=>['x\ny'],80,24).lines,[])
})

test('ANSI clears only its Kitty image and plain TTY scrolls before drawing, including after a probe paused input',()=>{
  const code=String.raw`
    import assert from 'node:assert/strict'
    import {PassThrough} from 'node:stream'
    import {setImmediate as tick} from 'node:timers/promises'
    import {playAnsi} from './cli/ansi.ts'
    import {playPlain} from './cli/plain.ts'
    const output=[]
    Object.assign(process.stdout,{columns:80,rows:24,isTTY:true,write(bytes){output.push(bytes);return true}})
    const input=new PassThrough()
    input.isRaw=false
    input.setRawMode=value=>{input.isRaw=value}
    Object.defineProperty(process,'stdin',{value:input,configurable:true})
    const game={
      title:'Pier', view(){return {title:'Pier',screen:'play',location:{name:'Pier',description:'Water.'}}},
      start(){return {text:'Start.'}},input(){return null},
      picture(){return {protocol:'kitty',columns:12,rows:4,data:process.argv[1]}}
    }
    input.pause()
    input.write('\r')
    const done=playAnsi(game)
    await tick()
    assert.ok(output.at(-1).includes('Start.'))
    const remove='\x1b_Ga=d,d=I,i='+process.pid+',q=2;\x1b\\'
    assert.ok(output.at(-1).startsWith(remove))
    input.write('x')
    assert.ok(!output.at(-1).includes('\x1b_G'))
    process.stdout.emit('resize')
    assert.ok(output.at(-1).startsWith(remove))
    input.write('\x03')
    await done
    assert.ok(output.at(-2).startsWith(remove))
    assert.equal(input.isRaw,false)

    const pipe=new PassThrough()
    Object.defineProperty(process,'stdin',{value:pipe})
    pipe.end('quit\n')
    game.picture=()=>({protocol:'sixel',columns:12,rows:4,data:process.argv[2]})
    output.length=0
    await playPlain(game)
    const transcript=output.join('')
    assert.ok(transcript.includes('\r\n'.repeat(4)+'\x1b7\x1b[4A\x1b[35G\x1bP0;1;0q'+process.argv[2]+'\x1b\\\x1b8Start.'))
  `
  const child=spawnSync(process.execPath,['--input-type=module','-e',code,png,sixel],
    {encoding:'utf8',windowsHide:true,timeout:10000})
  assert.equal(child.status,0,child.stderr)
})
