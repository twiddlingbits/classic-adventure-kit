import { RuleInterpreter } from './json-rules/interpreter.ts'
import type { RulesGame } from './json-rules/schema.ts'
import { containers } from './containers.ts'
import { World } from './world.ts'
import { Parser, validAction } from './parser.ts'
import type { Action, Adventure, Result, Status, Variables, Verb } from './types.ts'

export type Game<S extends Variables> = Adventure<S> | RulesGame<S>

function defaults<S extends Variables>(g: World<S>) {
  g.action('look|l', () => g.say(g.describe()), {free:true})
  g.action('inventory|i|inv', () => g.say('Carrying: ' +
    (g.inventory.map(o => o.name).join(', ') || 'nothing') +
    (g.packed.length ? '\nInside: '+g.packed.map(o=>o.name).join(', ') : '')), {free:true})
  g.action('examine|x|look at|read', a => g.say(g.rules?.touch(a.noun!) ?? g.objects[a.noun!].description ?? 'Nothing special.'), {
    free:true, check:a => !a.noun && 'Examine what?'
  })
  g.action('take|get|pick up', a => {
    g.place(a.noun!, 'carried')
    g.say('Taken.')
  }, {check: a => !a.noun ? 'Take what?' : g.held(a.noun) ? 'You already have it.' :
    !g.objects[a.noun].portable ? 'You can’t take that.' : undefined})
  g.action('drop', a => {
    g.place(a.noun!, g.room)
    g.say('Dropped.')
  }, {check: a => (!a.noun || !g.held(a.noun)) && 'You aren’t carrying that.'})
  g.action('wait|z', () => g.say('Time passes.'))
  g.action('go|walk', a => {
    const route = g.exits.find(e => e.id === a.noun)!
    const destination = route.to
    const from = g.room
    g.move(destination,a,() => g.room === from && !g.conditions.some(c=>c(a)) && !g.rules?.refusal(a) && g.exits.some(e => e.id === a.noun && e.to === destination))
    if (!g.data.outcome && g.status !== 'blocked') g.say(g.describe())
  }, {check:a => !a.noun && 'Go where?'})
}

export function reply(status: Status, ...messages: string[]): Result {
  return {status,messages,text:messages.join('\n'),turnsSpent:0}
}

export class Engine<S extends Variables> {
  readonly world: World<S>
  readonly parser: Parser<S>

  constructor(game: Game<S>, seed: number) {
    this.world = new World(game,seed)
    defaults(this.world)
    containers(this.world)
    if ('rules' in game) this.world.rules = new RuleInterpreter(game,this.world)
    else game.register(this.world)
    this.parser = new Parser(this.world)
  }

  private finish(action: Action, turnsSpent: number): Result {
    const g = this.world
    if (g.data.outcome) g.emit('end',action)
    return {...reply(g.data.outcome ? 'ended' : g.status,...g.messages), outcome:g.data.outcome, turnsSpent}
  }
  start(describeRoom = true) {
    const g = this.world
    if (g.data.started) return reply('blocked','Already started.')
    g.data.started = true
    g.status = 'ok'
    g.messages = []
    g.say(g.game.opening ?? '')
    g.emit('start',{verb:'start'})
    if (describeRoom && !g.data.outcome) g.say(g.describe())
    return this.finish({verb:'start'},0)
  }
  unknown(word: string) {
    const before = JSON.stringify(this.world.data)
    const message = this.world.unknown(word)
    if (before !== JSON.stringify(this.world.data)) throw Error('Unknown verb replies must be read-only')
    return reply('unknown',message)
  }

  private check(a: Action, v: Verb) {
    const g = this.world
    if (a.verb==='go' && a.noun && !g.exits.some(e=>e.id===a.noun)) return 'That way is closed.'
    for (const id of [a.verb==='go' ? undefined : a.noun, a.target]) {
      if (!id) continue
      if ((v.inventoryOnly && id===a.noun && !g.held(id)) || !g.inScope(id)) return 'That is no longer here.'
      const item = g.objects[id]
      const container = item.at.startsWith('in:') && g.objects[item.at.slice(3)]
      if ((item.distant || container && container.distant) && a.verb!=='examine') return 'That is out of reach.'
    }
    const count = g.messages.length
    const before = JSON.stringify(g.data)
    const refusal = g.conditions.reduce<string | false | undefined>((why,c)=>why || c(a),undefined) || g.rules?.refusal(a) || v.check?.(a)
    if (before!==JSON.stringify(g.data) || g.messages.length!==count) throw Error('Action checks must be read-only')
    return refusal
  }

  unavailable(): Result | undefined {
    const g = this.world
    if (!g.data.started) return reply('blocked','Start the adventure first.')
    if (g.data.outcome) return {...reply('ended','The adventure has ended.'),outcome:g.data.outcome}
  }

  execute(action: Action, typed: boolean | 'target' = false): Result {
    const g = this.world
    const unavailable = this.unavailable()
    if (unavailable) return unavailable
    if (!validAction(action)) return this.unknown('')
    let v = this.parser.verb(action.verb)
    if (v?.name==='look' && action.noun) v = this.parser.verb('examine')
    if (!v) return this.unknown(action.verb)
    if ((action.literal && !v.literal) || (v.literal && action.noun) ||
        (['go','look','inventory','examine','wait','take','drop'].includes(v.name) && action.target) ||
        (['inventory','wait'].includes(v.name) && action.noun)) return reply('blocked','Try a simpler command.')
    const resolved = this.parser.resolve({...action,verb:v.name},typed)
    delete g.data.pending
    if (typeof resolved==='string') return reply('blocked',resolved)
    if ('choices' in resolved) {
      g.data.pending = resolved
      return {...reply('clarify',resolved.prompt),choices:structuredClone(resolved.choices)}
    }
    const a = Object.freeze(resolved)
    g.messages = []
    g.status = 'ok'
    const from = g.room
    const destination = a.verb==='go' ? g.exits.find(e=>e.id===a.noun)?.to : undefined
    let refusal = this.check(a,v)
    const cost = (refusal ? v.timedRefusal : !v.free) ? 1 : 0
    if (cost) g.emit('turnStart',a)
    if (!refusal && !g.data.outcome && (g.status as Status)!=='blocked') {
      g.emit('before',a)
      if (!g.data.outcome) {
        refusal = destination && (g.room!==from || g.exits.find(e=>e.id===a.noun)?.to!==destination)
          ? 'That route has changed.' : this.check(a,v)
      }
    }
    if (!g.data.outcome && (g.status as Status)!=='blocked') {
      if (refusal) {
        g.status = 'blocked'
        g.say(refusal)
      } else {
        if (a.noun && a.verb!=='go') g.data.focus = a.noun
        if (v.run) v.run(a)
        else g.rules!.run(a)
        if (!g.data.outcome && (g.status as Status)!=='blocked') g.emit('after',a)
      }
    }
    if (cost) {
      g.data.turn++
      if (!g.data.outcome) g.emit('turnEnd',a)
    }
    return this.finish(a,cost)
  }
}
