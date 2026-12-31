import type { Action, ActionResult, Verb } from './types.ts'

export function validAction(value: unknown): value is Action {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.hasOwn(value,'verb') && Object.entries(value).every(([k,v]) =>
      ['verb','noun','target','literal','preposition'].includes(k) &&
      typeof v === 'string' && !!v.trim()) &&
    !(Object.hasOwn(value,'literal') && Object.hasOwn(value,'noun'))
}

// Check shape before asking the player to disambiguate, and again at the
// engine boundary when the host submits IDs without parsing any text.
export function acceptsArguments(v: Pick<Verb, "literal" | "args">, action: Action) {
  return !((action.literal && !v.literal) || (v.literal && action.noun) ||
    (v.args && (action.target || action.preposition)) || (v.args==='none' && (action.noun || action.literal)))
}

export function checkTurns(turns: unknown, path = 'turns') {
  if (typeof turns !== 'number' || !Number.isSafeInteger(turns) || turns < 0 || turns > 10000)
    throw Error(path + ': expected an integer from 0 to 10000')
}

export function checkResult(result: ActionResult, event = false) {
  if (!result || typeof result !== 'object' || !['ok','blocked','attention','ended'].includes(result.status) ||
      (result.text !== undefined && typeof result.text !== 'string') ||
      (result.status === 'ended' ? !['victory','defeat','quit'].includes(result.outcome) : 'outcome' in result) ||
      Object.keys(result).some(key => !['status','text','turns','outcome'].includes(key)))
    throw Error('Invalid action result')
  if (result.turns !== undefined) {
    if (event) throw Error('Events cannot spend turns')
    checkTurns(result.turns)
  }
}
