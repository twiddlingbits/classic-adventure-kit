import type { Action, Choice, Outcome } from './host-interface.ts'
export type * from './host-interface.ts'
import type { World } from './world.ts'

export type Variables = Record<string, number | boolean>
export type Exit = { id: string; to: string; name?: string; aliases?: string[]; hidden?: boolean }
export type Room = { id: string; name: string; description: string; exits?: Exit[] }
export type Thing = {
  id: string; name: string; at: string; description?: string; aliases?: string[]
  portable?: boolean; hidden?: boolean; distant?: boolean
}
export type Adventure<S extends Variables> = {
  id: string
  title: string
  titleArt?: string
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
  register: (world: World<S>) => void
}
type Widen<S> = { [K in keyof S]: S[K] extends number ? number : boolean }
export function defineGame<S extends Variables>(definition: Omit<Adventure<Widen<S>>, 'initial'> & {
  initial: S
}): Adventure<Widen<S>> {
  return definition as unknown as Adventure<Widen<S>>
}
export type Question = { typedTarget?: boolean; prompt: string; choices: Choice[]; action: Action; field: 'noun' | 'target' }
/** Full in-memory world, also the version 1 save format. */
export type WorldData<S extends Variables> = {
  version: 1; saveVersion: number; game: string; state: S; room: string; turn: number; random: number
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
export type EventName = 'start' | 'turnStart' | 'before' | 'leave' | 'enter' | 'after' | 'turnEnd' | 'end'
export type Handler = (action: Action) => void
export type Condition = (action: Readonly<Action>) => string | undefined | false
export type VerbOptions = {
  inventoryOnly?: boolean; free?: boolean; timedRefusal?: boolean; literal?: boolean; magic?: boolean
  meaning?: string; check?: Condition
}
export type Verb = VerbOptions & { name: string; aliases: string[]; run: Handler }
