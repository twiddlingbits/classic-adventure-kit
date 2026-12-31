import type { Question, Action, Choice, Outcome } from './host-interface.ts'
export type * from './host-interface.ts'

export type Variables = Record<string, number | boolean>
export type Exit = { id: string; destinationId: string; label?: string; aliases?: string[]; hidden?: boolean }
export type Location = { id: string; name: string; description: string; exits?: Exit[] }
export type Thing = {
  id: string; name: string; at: string; description?: string; aliases?: string[]
  portable?: boolean; hidden?: boolean; distant?: boolean
}
export type Definition<S extends Variables> = {
  id: string
  title: string
  titleArt?: string
  help?: string
  saveVersion?: number
  opening?: string
  start: string
  locations: Location[]
  objects?: Thing[]
  initial: S
  containers?: Record<string, {
    open?: keyof S & string; capacity?: number; accepts?: string[]; depositOnly?: boolean; onPut?: string
  }>
  parser?: { twoWords?: boolean; threeLetters?: boolean }
}
export type { Adventure } from './typescript/game.ts'
/** Full in-memory world, also the version 1 save format. */
export type WorldData<S extends Variables> = {
  version: 1; format?: 'json-rules'; saveVersion: number; game: string; state: S; locationId: string; turn: number; random: number
  locations: Record<string, Location>; objects: Record<string, Thing>
  started: boolean; score?: number; objective?: string; outcome?: Outcome
  focus?: string; pending?: Question
}
/** Missing fields inherit their definition. Null clears an optional field. */
export type Changes<T> = Partial<{ [K in Exclude<keyof T, 'id'>]: T[K] | null }>
export type Snapshot<S extends Variables> = Omit<WorldData<S>, 'version' | 'locations' | 'objects'> & {
  version: 3
  locations: Record<string, Changes<Location>>
  objects: Record<string, Changes<Thing>>
}
export type EventName = 'start' | 'leave' | 'enter' | 'after' | 'turnEnd' | 'end'
export type Timing = { turns?: number }
export type ActionResult = Timing & { text?: string } & (
  | { status:'ok' | 'blocked' | 'attention' }
  | { status:'ended'; outcome:Outcome }
)
/** The parser has resolved both references to IDs, including any adjectives or pronouns. */
export type ResolvedAction = Readonly<Action>
export type Handler = (action: ResolvedAction) => ActionResult
export type Hook = (action: ResolvedAction) => ActionResult | void
export type VerbOptions = Timing & {
  args?:'none'|'noun'; inventoryOnly?: boolean; literal?: boolean; magic?: boolean; meaning?: string
}
export type Verb = VerbOptions & { name: string; aliases: string[]; run: Handler; standard?: boolean }
