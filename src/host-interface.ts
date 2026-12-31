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
export type Choice = { id: string; name: string }
export type PlayerView = {
  screen: 'title' | 'play' | 'end'; title: string; titleArt?: string
  location: { id: string; name: string; description: string }
  packed: (Choice & {inside:string})[]
  objects: Choice[]; inventory: Choice[]; exits: Choice[]
  turn: number; score?: number; objective?: string; outcome?: Outcome
  prompt: string; choices: Choice[]
}
/** Each part is labeled where it is produced. Only automatic descriptions use
 * "room". An explicit LOOK is an ordinary reply to the player's command. */
export type ReplyPart = { kind: 'story' | 'room' | 'prompt' | 'confirmation'; text: string }
export type Result = {
  parts: ReplyPart[]
  messages: string[]; text: string; status: Status; turnsSpent: number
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
  location: PlayerView['location']; exits: (Choice & {aliases?:string[]})[]
  objects: (Choice & { aliases: string[]; carried: boolean; inside?:string })[]
  question?: { prompt: string; choices: Choice[] }
}
export type Interpreter = (command: string, briefing: Briefing) => Promise<Action | null>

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
  getBriefing(): Briefing
  verbs(): Briefing['verbs']

  execute(action: Action): InputResult
  executeLine(actions: Action[]): InputResult<LineResult>
  submit(text: string): InputResult<LineResult>
  submitWithParser(text: string, interpret: Interpreter): Promise<InputResult<LineResult>>

  snapshot(): Save
  /** Validate before replacing the current playthrough. Clears local undo history. */
  restore(save: Save): Result
  reset(): Result
  undo(): Result
}
