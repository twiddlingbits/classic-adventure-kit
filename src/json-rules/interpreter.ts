import type { Action, EventName, Variables } from '../types.ts'
import { normalize, type World } from '../world.ts'
import type { Effect, Rule, Rules, RulesGame, Test } from './schema.ts'

/** First matching action wins. Events run matching rules in document order. */
export class RuleInterpreter<S extends Variables> {
  private readonly g: World<S>
  private readonly rules: Rules

  constructor(game: RulesGame<S>, g: World<S>) {
    this.g = g
    this.rules = game.rules
    for (const [name, spec] of Object.entries(this.rules.actions ?? {})) {
      const {blockers, rules, aliases, ...options} = spec
      const original = g.verbs.get(name)
      if (!rules && !original) throw Error('actions.'+name+' needs rules')
      g.verbs.set(name, {
        ...(rules ? {} : original), ...options, name,
        aliases:[...new Set([...(original?.aliases ?? []), ...aliases ?? []])]
      })
    }
    for (const phrase of this.rules.phrases ?? []) {
      const verb = g.verbs.get(phrase.action.verb)
      if (!verb || verb.magic) throw Error('Invalid phrase verb '+phrase.action.verb)
    }
  }

  private dark(room:string) {
    const light=this.rules.lighting
    if(!light?.darkRooms.includes(room))return false
    return !light.sources.some(s=>this.g.state[s.active] &&
      (this.g.held(s.object) || this.g.objects[s.object].at===room))
  }
  private matches(test: Test | undefined, a: Action): boolean {
    if (!test) return true
    const g = this.g
    for (const k of ['verb','noun','target','literal','preposition','at'] as const) {
      const match = test[k]
      if (match === undefined) continue
      const value = k === 'at' ? g.room : a[k]
      if (typeof match==="boolean") {
        if (match!==(value!==undefined)) return false
        continue
      }
      if (value === undefined || !(Array.isArray(match) ? match.includes(value) : match === value)) return false
    }
    if (test.words) {
      const words=Array.isArray(test.words)?test.words:[test.words]
      if (!a.literal || !words.some(w=>normalize(w)===normalize(a.literal!))) return false
    }
    if (test.to && (a.verb !== 'go' || !g.exits.some(e=>e.id===a.noun && e.to===test.to))) return false
    if (test.dark!==undefined && test.dark!==this.dark(g.room)) return false
    if (test.darkDestination!==undefined) {
      const exit = a.verb==='go' && g.exits.find(e=>e.id===a.noun)
      if (!exit || test.darkDestination!==this.dark(exit.to)) return false
    }
    if (test.status && test.status !== g.status) return false
    if (test.carrying && !g.held(test.carrying)) return false
    if (test.here && !g.here(test.here)) return false
    if (test.visible && !g.inScope(test.visible)) return false
    for (const [id, at] of Object.entries(test.placed ?? {}))
      if (g.objects[id].at !== at) return false
    for (const [key, expected] of Object.entries(test.state ?? {})) {
      const v = g.state[key]
      if (typeof expected !== 'object') {
        if (expected !== v) return false
      } else if (typeof v !== 'number' ||
        expected.lt !== undefined && v >= expected.lt || expected.gt !== undefined && v <= expected.gt ||
        expected.min !== undefined && v < expected.min || expected.max !== undefined && v > expected.max) return false
    }
    return !(test.not && this.matches(test.not,a)) && (!test.any || test.any.some(t=>this.matches(t,a)))
  }

  phrase(input: string, declaredOnly=false) {
    const key = normalize(input)
    for (const p of this.rules.phrases ?? []) {
      if ((Array.isArray(p.input) ? p.input.includes(key) : p.input === key) &&
          (declaredOnly || this.matches(p.if,p.action))) return {...p.action}
    }
  }
  private text(value: string) {
    return value.replace(/\{([\w-]+)(?::(\d))?\}/g, (_, key, width) =>
      String(this.g.state[key]).padStart(Number(width ?? 0),'0'))
  }
  refusal(a: Action) {
    const actions = this.rules.actions
    if (!actions || !Object.hasOwn(actions,a.verb)) return
    const why = actions[a.verb].blockers?.find(b=>this.matches(b.if,a))
    if (why) return this.text(why.text)
  }
  run(a: Action) {
    const row = this.rules.actions![a.verb].rules!.find(r=>this.matches(r.if,a))
    if (row) this.apply(row,a)
    else this.g.block('That doesn’t work here.')
  }
  emit(event: EventName, a: Action) {
    for (const row of this.rules.events?.[event] ?? []) {
      if (this.g.data.outcome && event !== 'end') break
      if (this.matches(row.if,a)) this.apply(row,a)
    }
    for (const [id,rows] of Object.entries(this.rules.details ?? {})) {
      const item = this.g.rooms[id] ?? this.g.objects[id]
      const base = this.g.game.rooms.find(r=>r.id===id) ?? this.g.game.objects!.find(o=>o.id===id)!
      item.description = [base.description,...rows.filter(r=>this.matches(r.if,a)).map(r=>this.text(r.text))].filter(Boolean).join(' ')
    }
  }
  touch(id:string) {
    if (this.dark(this.g.room)) return this.rules.lighting!.touch?.[id]
  }
  roomText() {
    if (this.dark(this.g.room)) return this.rules.lighting!.description
  }
  obscured(id:string) {
    return this.dark(this.g.room) && this.g.here(id) && !this.rules.lighting!.visibleInDark?.includes(id)
  }
  private apply(row:Rule,a:Action) {
    const ended = !!this.g.data.outcome
    for (const effect of row.effects ?? []) {
      this.effect(effect,a)
      if (!ended && this.g.data.outcome) return
    }
    const text = this.text(row.text ?? '')
    if (row.result==='blocked') this.g.block(text)
    else if (row.result==='attention') this.g.attention(text)
    else if (row.result) this.g.end(row.result,text)
    else this.g.say(text)
  }
  private effect(e:Effect,a:Action) {
    const g = this.g
    const state: Variables = g.state
    if ('set' in e) Object.assign(state,e.set)
    else if ('add' in e) {
      for (const [key,amount] of Object.entries(e.add)) {
        const bounds = this.rules.limits?.[key]
        const value = Number(state[key]) + amount
        state[key] = Math.max(bounds?.min ?? -Infinity, Math.min(bounds?.max ?? Infinity, value))
      }
    } else if ('choose' in e) g.say(this.text(e.choose[g.random(e.choose.length)]))
    else if ('moveObject' in e) {
      g.place(e.moveObject,e.to === '$here' ? g.room : e.to)
    } else if ('movePlayer' in e) g.move(e.movePlayer,a)
    else if ('score' in e) g.data.score = e.score
    else if ('objective' in e) g.data.objective = this.text(e.objective)
    else if ('exit' in e) g.rooms[e.room].exits!.find(x=>x.id===e.exit)!.hidden = e.hidden
    else if ('room' in e) g.rooms[e.room].description = this.text(e.description)
    else {
      const item = g.objects[e.object]
      if (e.hidden!==undefined) item.hidden=e.hidden
      if (e.distant!==undefined) item.distant=e.distant
      if (e.name!==undefined) item.name=this.text(e.name)
      if (e.description!==undefined) item.description=this.text(e.description)
    }
  }
}
