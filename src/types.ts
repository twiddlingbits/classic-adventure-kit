import type { Action, Choice, Outcome } from './host-interface.ts'
export type * from './host-interface.ts'

export type Variables = Record<string, number | boolean>
export type Exit = { id: string; to: string; name?: string; aliases?: string[]; hidden?: boolean }
export type Room = { id: string; name: string; description: string; exits?: Exit[] }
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
  rooms: Room[]
  objects?: Thing[]
  initial: S
  containers?: Record<string, {
    open?: keyof S & string; capacity?: number; accepts?: string[]; depositOnly?: boolean; onPut?: string
  }>
  parser?: { twoWords?: boolean; threeLetters?: boolean }
}
export type { Adventure } from './typescript/game.ts'
export type Question = {
  prompt: string; choices: Choice[]; action: Action; field: 'noun' | 'target'
  targetSource?: 'input' | 'phrase'
}
/** Full in-memory world, also the version 1 save format. */
export type WorldData<S extends Variables> = {
  version: 1; format?: 'json-rules'; saveVersion: number; game: string; state: S; room: string; turn: number; random: number
  rooms: Record<string, Room>; objects: Record<string, Thing>
  started: boolean; score?: number; objective?: string; outcome?: Outcome
  focus?: string; pending?: Question
}
/** Missing fields inherit their definition. Null clears an optional field. */
export type Changes<T> = Partial<{ [K in Exclude<keyof T, 'id'>]: T[K] | null }>
export type Snapshot<S extends Variables> = Omit<WorldData<S>, 'version' | 'rooms' | 'objects'> & {
  version: 2
  rooms: Record<string, Changes<Room>>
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
