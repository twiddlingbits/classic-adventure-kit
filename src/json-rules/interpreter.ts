import type { ResolvedAction, ActionResult, EventName, Variables } from '../types.ts'
import { normalize } from '../vocabulary.ts'
import type { World } from '../world.ts'
import type { Effect, Rule, Rules, RulesGame, Test } from './schema.ts'

/** First matching action wins. Events run matching rules in document order. */
export class RuleInterpreter<S extends Variables> {
  private readonly g: World<S>
  private readonly rules: Rules
  private arrival?: { action: ResolvedAction; locationId: string }

  constructor(game: RulesGame<S>, g: World<S>) {
    this.g = g
    this.rules = game.rules
    for (const [name, spec] of Object.entries(this.rules.actions ?? {})) {
      const {blockers, rules, fallback, aliases, inheritAliases = true, ...options} = spec
      const original = g.verbs.get(name)
      const inherited = inheritAliases ? original?.aliases ?? [] : []
      if (fallback && !original) throw Error('No standard action for '+name)
      if (!rules && !original) throw Error('actions.'+name+' needs rules')
      g.verbs.set(name, {
        ...(rules ? {} : original), ...options, name,
        run: a => {
          const blocker = blockers?.find(b=>this.matches(b.if,a))
          if (blocker) return this.apply({result:'blocked', ...blocker},a)
          if (!rules) return original!.run(a)
          const row = rules.find(r=>this.matches(r.if,a))
          if (row) return this.apply(row,a)
          return fallback ? original!.run(a) : g.fail('That doesn’t work here.')
        },
        aliases:[...new Set([...inherited, ...aliases ?? []])]
      })
    }
  }

  private dark(locationId:string) {
    const light=this.rules.lighting
    if(!light?.darkLocations.includes(locationId))return false
    return !light.sources.some(s=>this.g.state[s.active] &&
      (this.g.held(s.object) || this.g.objects[s.object].at===locationId))
  }
  private matches(test: Test | undefined, a: ResolvedAction): boolean {
    if (!test) return true
    const g = this.g
    for (const k of ['verb','noun','target','literal','preposition','at'] as const) {
      const match = test[k]
      if (match === undefined) continue
      const value = k === 'at' ? g.locationId : a[k]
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
    if (test.dark!==undefined && test.dark!==this.dark(g.locationId)) return false
    if (test.to || test.darkDestination!==undefined) {
      if (a.verb!=='go') return false
      // Locations can reuse exit IDs. After travel, check the actual destination.
      const destinationId = this.arrival?.action===a
        ? this.arrival.locationId : g.exits.find(e=>e.id===a.noun)?.destinationId
      if (!destinationId || (test.to && destinationId!==test.to)) return false
      if (test.darkDestination!==undefined && test.darkDestination!==this.dark(destinationId)) return false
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

  private text(value: string) {
    return value.replace(/\{([\w-]+)(?::(\d))?\}/g, (_, key, width) =>
      String(this.g.state[key]).padStart(Number(width ?? 0),'0'))
  }
  emit(event: EventName, a: ResolvedAction) {
    if (event==='enter' && a.verb==='go') this.arrival = {action:a,locationId:this.g.locationId}
    let blocked = false
    for (const row of this.rules.events?.[event] ?? []) {
      if (this.g.data.outcome && event !== 'end') break
      if (!this.matches(row.if,a)) continue
      const result = this.apply(row,a)
      if (result.status === 'blocked') blocked = true
      this.g.accept(result,event)
    }
    this.refreshDetails(a)
    return blocked
  }
  refreshDetails(a: ResolvedAction) {
    for (const [id,rows] of Object.entries(this.rules.details ?? {})) {
      const item = this.g.locations[id] ?? this.g.objects[id]
      const base = this.g.game.locations.find(place=>place.id===id) ?? this.g.game.objects!.find(o=>o.id===id)!
      item.description = [base.description,...rows.filter(r=>this.matches(r.if,a)).map(r=>this.text(r.text))].filter(Boolean).join(' ')
    }
  }
  touch(id:string) {
    if (this.dark(this.g.locationId)) return this.rules.lighting!.touch?.[id]
  }
  locationText() {
    if (this.dark(this.g.locationId)) return this.rules.lighting!.description
  }
  obscured(id:string) {
    return this.dark(this.g.locationId) && this.g.here(id) && !this.rules.lighting!.visibleInDark?.includes(id)
  }
  private apply(row:Rule & { turns?:number },a:ResolvedAction):ActionResult {
    const ended = !!this.g.data.outcome
    for (const effect of row.effects ?? []) {
      const moved = this.effect(effect,a)
      if (!ended && this.g.data.outcome) return this.g.ok('',{turns:row.turns})
      if (moved === false)
        return this.g.fail('',{turns:row.turns})
    }
    const text = this.text(row.text ?? '')
    const turns = row.turns
    if (row.result==='blocked' || row.result==='attention') return {status:row.result,text,turns}
    if (row.result) return {status:'ended',outcome:row.result,text,turns}
    return {status:'ok',text,turns}
  }
  private effect(e:Effect,a:ResolvedAction) {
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
      g.place(e.moveObject,e.to === '$here' ? g.locationId : e.to)
    } else if ('movePlayer' in e) return g.move(e.movePlayer,a)
    else if ('score' in e) g.data.score = e.score
    else if ('objective' in e) g.data.objective = this.text(e.objective)
    else if ('exit' in e) g.exit(e.exit,e.location).hidden = e.hidden
    else if ('location' in e) g.locations[e.location].description = this.text(e.description)
    else {
      const item = g.objects[e.object]
      if (e.aliases) item.aliases=[...e.aliases]
      if (e.hidden!==undefined) item.hidden=e.hidden
      if (e.distant!==undefined) item.distant=e.distant
      if (e.name!==undefined) item.name=this.text(e.name)
      if (e.description!==undefined) item.description=this.text(e.description)
    }
  }
}
