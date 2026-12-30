import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { loadRules } from '../src/index.ts'
import { walkthrough } from '../cli/walkthrough.ts'

const folders = ['examples/aviary','examples/orchard',...readdirSync('games').map(id=>'games/'+id)]
for (const dir of folders) for(const file of dir==='examples/aviary' ? ['game.ts'] : ['game.ts','adventure.json']) {
  test(dir+' '+file+' runs every adjacent walkthrough', async()=>{
    const game=file==='game.ts' ? (await import('../'+dir+'/game.ts')).default : loadRules(JSON.parse(readFileSync(dir+'/'+file,'utf8')))
    const files=readdirSync(dir+'/tests').filter(f=>f.endsWith('.json'))
    assert.ok(files.length)
    for (const file of files) {
      const data=JSON.parse(readFileSync(dir+'/tests/'+file,'utf8'))
      try { walkthrough(game,data) } catch (error) { assert.fail(file+' '+String(error)) }
    }
  })
}
