// This test launcher pins the reviewed module at build time. No entry from a listing is imported.
import { bindAdventure } from 'classic-adventure-kit/engine'
import type { GameEngine, GameSource } from 'universal-adventure-interface'
import game from '../../examples/orchard/game.cak.ts'

export const engine:GameEngine = bindAdventure(game,{
  id:'orchard-typescript/engine',entry:'game.cak.ts',build:'orchard-local-proof-1'
})
export const source:GameSource = {
  entry:'game.cak.ts',
  async read() { throw Error('A bound game must never load code from a source') }
}
