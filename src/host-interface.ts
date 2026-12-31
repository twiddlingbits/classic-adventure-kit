export type Status = 'ok' | 'blocked' | 'clarify' | 'unknown' | 'attention' | 'ended'
export type Outcome = 'victory' | 'defeat' | 'quit'
/** Public verb and object IDs. GO uses an exit ID. The parser resolves descriptive words. */
export type Action = {
  verb: string
  noun?: string
  preposition?: string
  target?: string
  literal?: string
}
/** Optional public media references. A text host can ignore them. */
export type Illustration = {ref:string; caption?:string} & ({kind:'image'} | {kind:'video'; loopStart?:number})
export type Choice = { id: string; name: string; illustration?: Illustration }
export type ExitView = { id: string; label: string }
export type LocationView = { id: string; name: string; description: string; illustration?: Illustration }
export type LocationSnapshot = LocationView & { visibleObjects: Choice[]; exits: ExitView[] }
export type Clarification = { prompt: string; choices: Choice[] }
export type PlayerView = {
  screen: 'title' | 'play' | 'end'; title: string; titleArt?: string
  location: LocationView
  carriedContents: (Choice & {containerId:string})[]
  visibleObjects: Choice[]; inventory: Choice[]; exits: ExitView[]
  turn: number; score?: number; objective?: string; outcome?: Outcome
  question?: Clarification
}
/** Capture public details when the description is produced. Later actions may change the view. */
export type ReplyPart =
  | { type: 'text'; text: string }
  | { type: 'illustration'; illustration: Illustration; text: string }
  | { type: 'location'; source: 'automatic' | 'reply'; location: LocationSnapshot }
export type Result = {
  parts: ReplyPart[]
  status: Status; turnsSpent: number
  outcome?: Outcome; choices?: Choice[]
  /** Only present for resolved actions when the host opts into traceActions. */
  action?: Readonly<Action>
}
export type LineResult = Result & { results: Result[]; skipped?: number; compound?: true }
export type Briefing = {
  verbs: {
    name: string; aliases: string[]; meaning?: string
    args?: 'none' | 'noun'; literal?: boolean; magic?: boolean; inventoryOnly?: boolean
  }[]
  location: PlayerView['location']; exits: (ExitView & {aliases?:string[]})[]
  objects: (Choice & { aliases: string[]; carried: boolean; containerId?:string })[]
  question?: Clarification
}
export type Question = Clarification & {
  action: Action; field: 'noun' | 'target'
  targetSource?: 'input' | 'phrase'
}
/** For the local parser only. Use publicBriefing() for an external service. */
export type ParserContext = Briefing & {
  options?: { twoWords?: boolean; threeLetters?: boolean }
  standardLook: boolean
  pending?: Question
  focus?: string
}
export type ParseResult =
  | { kind: 'actions'; actions: Action[] }
  | { kind: 'clarification'; question: Question }
  | { kind: 'unrecognized'; status: 'unknown' | 'blocked'; message: string; command: string; fallback: boolean; compound?: boolean }

/** Keep the pre-input save for undo when true. Always persist the new save,
 * including after a free clarification or a change of pronoun focus. */
export type InputResult<T extends Result = Result> = T & { createsUndoPoint: boolean }

/** One playthrough. Save is engine-specific, detached and JSON-serializable.
 * Finish an input before reading or persisting the session. */
export interface GameSession<Save> {
  readonly gameId: string
  readonly help?: string
  readonly format: 'typescript' | 'json-rules'
  start(): Result
  getPlayerView(): PlayerView
  getParserContext(): ParserContext
  rememberClarification(question: Question | undefined): void
  unknown(verb: string): Result

  execute(action: Action): InputResult
  executeLine(actions: Action[]): InputResult<LineResult>

  snapshot(): Save
  /** Validate before replacing the current playthrough. Clears local undo history. */
  restore(save: Save): Result
  reset(): Result
  undo(): Result
}
