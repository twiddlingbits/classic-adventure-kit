import { RuleInterpreter } from './json-rules/interpreter.ts'
import type { RulesGame } from './json-rules/schema.ts'
import { formatPart } from './presentation.ts'
import { paragraphs, World } from './world.ts'
import { acceptsArguments, validAction } from './action.ts'
import type { ResolvedAction, Adventure, ReplyPart, Result, Status, Variables } from './types.ts'

export type Game<S extends Variables> = Adventure<S> | RulesGame<S>

export function output(parts: ReplyPart[]) {
  const messages = parts.map(formatPart)
  return {parts,messages,text:paragraphs(messages)}
}

export function reply(status: Status, ...parts: (string | ReplyPart)[]): Result {
  return {status,turnsSpent:0,...output(parts.map(part =>
    typeof part === 'string' ? {type:'text',text:part} : part))}
}

export class Engine<S extends Variables> {
  readonly world: World<S>

  private readonly traceActions: boolean
  constructor(game: Game<S>, seed: number, traceActions = false) {
    this.traceActions = traceActions
    this.world = new World(game,seed)
    if ('rules' in game) {
      this.world.standard()
      this.world.rules = new RuleInterpreter(game,this.world)
    } else game.register(this.world)
  }

  private finish(action: ResolvedAction, turnsSpent: number): Result {
    const g = this.world
    if (g.data.outcome) g.emit('end',action)
    return {status:g.data.outcome ? 'ended' : g.status, ...output(g.parts), outcome:g.data.outcome, turnsSpent}
  }
  start() {
    const g = this.world
    if (g.data.started) return reply('blocked','Already started.')
    g.data.started = true
    g.beginAction()
    g.say(g.game.opening ?? '')
    g.emit('start',{verb:'start'})
    if (!g.data.outcome) g.showLocation('automatic')
    return this.finish({verb:'start'},0)
  }
  unknown(word: string) {
    const before = JSON.stringify(this.world.data)
    const message = this.world.unknown(word)
    if (before !== JSON.stringify(this.world.data)) throw Error('Unknown verb replies must be read-only')
    return reply('unknown',message)
  }

  private outOfReach(a: ResolvedAction) {
    const g = this.world
    return a.verb !== 'examine' && ((a.verb !== 'go' && a.noun && g.distant(a.noun)) ||
      (a.target && g.distant(a.target)))
  }

  unavailable(): Result | undefined {
    const g = this.world
    if (!g.data.started) return reply('blocked','Start the adventure first.')
    if (g.data.outcome) return {...reply('ended','The adventure has ended.'),outcome:g.data.outcome}
  }

  execute(action: ResolvedAction): Result {
    const g = this.world
    const unavailable = this.unavailable()
    if (unavailable) return unavailable
    if (!validAction(action)) return this.unknown('')
    const v = g.verbs.get(action.verb)
    if (!v) return this.unknown(action.verb)
    if (!acceptsArguments(v,action))
      return reply('blocked','Try a simpler command.')
    // IDs are untrusted even when the host skips text parsing entirely.
    if (action.verb==='go' && action.noun && !g.exits.some(e=>e.id===action.noun))
      return reply('blocked','You can’t go that way.')
    if ((action.verb!=='go' && action.noun && (!g.inScope(action.noun) ||
          (v.inventoryOnly && !g.held(action.noun)))) || (action.target && !g.inScope(action.target)))
      return reply('blocked','You can’t see that here.')
    const a = Object.freeze({...action})
    g.beginAction()
    const result = this.outOfReach(a) ? g.fail('That is out of reach.') : v.run(a)
    g.accept(result)
    const cost = result.turns ?? v.turns ?? (g.status === 'blocked' ? 0 : 1)
    if (g.status !== 'blocked') {
      if (!g.data.outcome) g.emit('after',a)
    } else if (!cost) {
      // A refusal can still change the world without firing after or turnEnd.
      g.rules?.refreshDetails(a)
    }
    let spent = 0
    if (g.data.outcome) {
      spent = cost
      g.data.turn += cost
    } else {
      while (spent < cost) {
        g.data.turn++
        spent++
        g.emit('turnEnd',a)
        if (g.interrupted || g.data.outcome) break
      }
    }
    g.describeArrival()
    const response = this.finish(a,spent)
    if (this.traceActions) response.action = a
    return response
  }
}
