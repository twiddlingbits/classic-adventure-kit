import { RuleInterpreter } from './json-rules/interpreter.ts'
import type { RulesGame } from './json-rules/schema.ts'
import { World } from './world.ts'
import { Parser, type References } from './parser.ts'
import { validAction } from './action.ts'
import type { Action, ResolvedAction, Adventure, Result, Status, Variables } from './types.ts'

export type Game<S extends Variables> = Adventure<S> | RulesGame<S>

export function reply(status: Status, ...messages: string[]): Result {
  return {status,messages,text:messages.join('\n'),turnsSpent:0}
}

export class Engine<S extends Variables> {
  readonly world: World<S>
  readonly parser: Parser<S>

  private readonly traceActions: boolean
  constructor(game: Game<S>, seed: number, traceActions = false) {
    this.traceActions = traceActions
    this.world = new World(game,seed)
    if ('rules' in game) {
      this.world.standard()
      this.world.rules = new RuleInterpreter(game,this.world)
    } else game.register(this.world)
    this.parser = new Parser(this.world)
  }

  private finish(action: ResolvedAction, turnsSpent: number): Result {
    const g = this.world
    if (g.data.outcome) g.emit('end',action)
    return {status:g.data.outcome ? 'ended' : g.status, messages:g.messages, text:g.replyText(), outcome:g.data.outcome, turnsSpent}
  }
  start(describeRoom = true) {
    const g = this.world
    if (g.data.started) return reply('blocked','Already started.')
    g.data.started = true
    g.beginAction()
    g.say(g.game.opening ?? '')
    g.emit('start',{verb:'start'})
    if (describeRoom && !g.data.outcome) g.sayRoom()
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

  execute(action: Action, refs?: References): Result {
    const g = this.world
    const unavailable = this.unavailable()
    if (unavailable) return unavailable
    if (!validAction(action)) return this.unknown('')
    let v = this.parser.verb(action.verb)
    if (v?.standard && v.name==='look' && action.noun) {
      v = g.verbs.get('examine')
      if (!v || v.magic) return reply('blocked','Try a simpler command.')
    }
    if (!v) return this.unknown(action.verb)
    if ((action.literal && !v.literal) || (v.literal && action.noun) ||
        (v.args && (action.target || action.preposition)) || (v.args==='none' && (action.noun || action.literal)))
      return reply('blocked','Try a simpler command.')
    const resolved = this.parser.resolve({...action,verb:v.name},refs)
    delete g.data.pending
    if (typeof resolved==='string') return reply('blocked',resolved)
    if ('choices' in resolved) {
      g.data.pending = resolved
      return {...reply('clarify',resolved.prompt),choices:structuredClone(resolved.choices)}
    }
    const a = resolved
    g.beginAction()
    const result = this.outOfReach(a) ? g.fail('That is out of reach.') : v.run(a)
    g.accept(result)
    const cost = result.turns ?? v.turns ?? (g.status === 'blocked' ? 0 : 1)
    if (g.status !== 'blocked') {
      if (a.noun && a.verb !== 'go') g.data.focus = a.noun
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
