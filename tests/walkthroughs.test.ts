import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { loadGame, walkthroughGames } from './games.ts'
import { walkthrough } from '../cli/walkthrough.ts'

for (const [dir,formats] of walkthroughGames) for (const file of formats) {
  test(dir+' '+file+' runs every adjacent walkthrough', async()=>{
    const game=await loadGame(dir,file)
    const files=readdirSync(dir+'/tests').filter(f=>f.endsWith('.json'))
    assert.ok(files.length)
    for (const file of files) {
      const data=JSON.parse(readFileSync(dir+'/tests/'+file,'utf8'))
      try { walkthrough(game,data) } catch (error) { assert.fail(file+' '+String(error)) }
    }
  })
}
