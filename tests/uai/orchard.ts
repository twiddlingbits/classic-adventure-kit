import { readFile } from 'node:fs/promises'
import { engine } from 'classic-adventure-kit/engine'
import type { GameEngine, GameSource } from 'universal-adventure-interface'
import { runTerminal } from 'universal-adventure-interface/terminal'

const classic: GameEngine = engine
export const orchard: GameSource = {
  entry:'adventure.cak.json',
  read(path) {
    if (path!=='adventure.cak.json') throw Error('Unknown Orchard resource: '+path)
    return readFile(new URL('../../examples/orchard/adventure.cak.json',import.meta.url))
  }
}
export const createSession = () => classic.createSession(orchard)

if (import.meta.main) {
  const mode = process.argv[2] ?? 'auto'
  if (mode!=='plain' && mode!=='ansi' && mode!=='auto') throw Error('Choose plain, ansi or auto')
  const edition = process.argv[3] ?? 'json'
  if (edition!=='json' && edition!=='typescript') throw Error('Choose json or typescript')
  const bound = edition==='typescript' ? await import('./trusted.ts') : undefined
  const open = bound ? ()=>bound.engine.createSession(bound.source) : createSession
  await runTerminal(await open(),{createSession:open,mode})
}
