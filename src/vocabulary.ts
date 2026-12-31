import type { Briefing, Definition, Variables } from './types.ts'

export const controls = new Set(['save','load','restore','undo','restart','help','quit'])
export const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

export function keyFor(name:string, abbreviate = false) {
  return abbreviate ? normalize(name).split(' ').map(w=>w.slice(0,3)).join(' ') : normalize(name)
}

/** Reject conflicting vocabulary when registering a game, before the first turn. */
export function validateVocabulary(verbs: Briefing['verbs'], game: Definition<Variables>) {
  const short = game.parser?.threeLetters
  const names = new Map<string,string>()
  for (const verb of verbs) {
    for (const name of [verb.name,...verb.aliases]) {
      const key = keyFor(name,short)
      if (controls.has(name) || names.has(key) && names.get(key)!==verb.name)
        throw Error('Reserved or conflicting verb ' + name)
      names.set(key,verb.name)
    }
  }
  if (!short) return
  for (const location of game.locations) {
    const seen = new Map<string,string>()
    for (const e of location.exits??[]) {
      for (const name of [e.id,...e.aliases??[]]) {
        const key = keyFor(name,true)
        if (seen.has(key) && seen.get(key)!==e.id) throw Error('Conflicting exit '+name+' in '+location.id)
        seen.set(key,e.id)
      }
    }
  }
}
