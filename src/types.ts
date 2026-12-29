import type { World } from './world.ts'

export type Variables = Record<string, number | boolean>
export type Status = 'ok' | 'blocked' | 'clarify' | 'unknown' | 'attention' | 'ended'
export type Outcome = 'victory' | 'defeat' | 'quit'
export type Action = {
  verb: string
  noun?: string
  adjective?: string
  preposition?: string
  target?: string
  targetAdjective?: string
  literal?: string
}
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
export type Choice = { id: string; name: string }
export type Question = { typedTarget?: boolean; prompt: string; choices: Choice[]; action: Action; field: 'noun' | 'target' }
export type PlayerView = {
  screen: 'title' | 'play' | 'end'; title: string; titleArt?: string
  location: { id: string; name: string; description: string }
  packed: (Choice & {inside:string})[]
  objects: Choice[]; inventory: Choice[]; exits: Choice[]
  turn: number; score?: number; objective?: string; outcome?: Outcome
  prompt: string; choices: Choice[]
}
export type Snapshot<S extends Variables> = {
  version: 1; saveVersion: number; game: string; state: S; room: string; turn: number; random: number
  rooms: Record<string, Room>; objects: Record<string, Thing>
  started: boolean; score?: number; objective?: string; outcome?: Outcome
  focus?: string; pending?: Question
}
export type Result = {
  messages: string[]; text: string; status: Status; turnsSpent: number
  outcome?: Outcome; choices?: Choice[]
}
export type LineResult = Result & { results: Result[] }
export type EventName = 'start' | 'turnStart' | 'before' | 'leave' | 'enter' | 'after' | 'turnEnd' | 'end'
export type Handler = (action: Action) => void
export type Condition = (action: Readonly<Action>) => string | undefined | false
export type VerbOptions = {
  inventoryOnly?: boolean; free?: boolean; timedRefusal?: boolean; literal?: boolean; magic?: boolean
  meaning?: string; check?: Condition
}
export type Verb = VerbOptions & { name: string; aliases: string[]; run: Handler }
export type Briefing = {
  verbs: Pick<Verb, 'name' | 'aliases' | 'meaning' | 'literal' | 'magic' | 'inventoryOnly'>[]
  location: PlayerView['location']; exits: Choice[]
  objects: (Choice & { aliases: string[]; carried: boolean; inside?:string })[]
  focus?: string; question?: { prompt: string; choices: Choice[] }
}
export type Interpreter = (command: string, briefing: Briefing) => Promise<Action | null>

