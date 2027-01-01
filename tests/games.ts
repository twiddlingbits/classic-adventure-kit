import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { type Game, type Variables, loadRules } from '../src/index.ts'

// Only the catalog runner supplies a stage. Never load a sibling's code in npm test.
const stage = process.env.CAK_TEST_STAGE ?? ''
export const hollowId = 'the-hollow-that-answers'
export const hollow = stage && stage+'/'+hollowId+'-classic'
export const ports = new Map(readdirSync('games').map(id => [id, 'games/'+id]))
if (ports.has(hollowId)) throw Error('Hollow belongs in Lantern Games')

const both = ['game.cak.ts','adventure.cak.json']
export const walkthroughGames = new Map([
  ['examples/aviary',['game.cak.ts']], ['examples/orchard',both]
])
for (const dir of ports.values()) walkthroughGames.set(dir,both)
if (stage) {
  ports.set(hollowId,hollow)
  for (const name of readdirSync(stage).filter(name => name.endsWith('-classic'))) {
    const dir = stage+'/'+name
    walkthroughGames.set(dir,editions(dir))
  }
}

export function editions(dir: string) {
  return both.filter(file => existsSync(dir+'/'+file))
}

export async function loadGame(dir: string, file: string): Promise<Game<Variables>> {
  return file === 'game.cak.ts' ? (await import('../'+dir+'/game.cak.ts')).default
    : loadRules(JSON.parse(readFileSync(dir+'/adventure.cak.json','utf8')))
}
