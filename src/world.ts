import { accessible, inScope } from './containers.ts'
import type {
  Action, Definition, Briefing, Choice, Condition, EventName, Handler, Outcome, PlayerView,
  WorldData, Status, Thing, Variables, Verb, VerbOptions
} from './types.ts'
import { initial } from './snapshot.ts'

export const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
const choice = ({id, name}: Choice): Choice => ({id, name})

/** One world per session. Handlers read current data through the world even after restore. */
export class World<S extends Variables> {
  // Data-driven actions and events have their own dispatcher. Built-ins and
  // TypeScript actions supply direct handlers.
  rules?: {
    run(action: Action): void
    emit(event: EventName, action: Action): void
    refusal(action: Action): string | undefined
    touch(id:string): string | undefined
    roomText(): string | undefined
    obscured(id:string): boolean
    phrase(input: string, declaredOnly?:boolean): Action | undefined
  }
  readonly game: Definition<S>
  data: WorldData<S>
  readonly verbs = new Map<string, Verb>()
  readonly conditions: Condition[] = []
  readonly hooks = new Map<EventName, Handler[]>()
  readonly phrases: { pattern: RegExp; parse: (match: RegExpMatchArray) => Action }[] = []
  messages: string[] = []
  status: Status = 'ok'
  unknown = (_verb: string) => 'I don’t understand that verb.'

  constructor(game: Definition<S>, seed: number) {
    this.game = game
    this.data = initial(game, seed)
  }
  get state() { return this.data.state }
  get room() { return this.data.room }
  get rooms() { return this.data.rooms }
  get objects() { return this.data.objects }
  get turn() { return this.data.turn }
  get location() { return this.rooms[this.room] }
  get exits() { return this.location.exits?.filter(e => !e.hidden) ?? [] }
  get inventory() { return Object.values(this.objects).filter(o => o.at === 'carried' && !o.hidden) }
  private get roomText() { return this.rules?.roomText() ?? this.location.description }
  get visible() { return Object.values(this.objects).filter(o => this.here(o.id) && this.inScope(o.id)) }

  contents(id:string) { return Object.values(this.objects).filter(o=>o.at==='in:'+id) }
  inside(id:string, box:string) { return this.objects[id]?.at==='in:'+box }
  held(id: string) { return this.objects[id]?.at === 'carried' }
  here(id: string) {
    const at = this.objects[id]?.at
    return at === this.room || !!at?.startsWith('in:') && this.objects[at.slice(3)]?.at === this.room && accessible(this.game,this.data,at.slice(3))
  }
  get packed() {
    return Object.values(this.objects).filter(o => !o.hidden && o.at.startsWith('in:') &&
      this.held(o.at.slice(3)) && accessible(this.game,this.data,o.at.slice(3)))
  }
  inScope(id: string) {
    return inScope(this.game,this.data,id) && !this.rules?.obscured(id)
  }
  place(id: string, at: string) {
    if (!Object.hasOwn(this.objects, id) ||
        (!Object.hasOwn(this.rooms, at) && at !== 'carried' && at !== 'nowhere' &&
        !(at.startsWith('in:') && Object.hasOwn(this.objects,at.slice(3)))))
      throw new Error('Invalid placement ' + id + ' in ' + at)
    this.objects[id].at = at
  }
  say(message: string) { if (message) this.messages.push(message) }
  block(message: string) {
    if (!this.data.outcome) this.status = 'blocked'
    this.say(message)
  }
  timing(name: string, options: Pick<VerbOptions,'free'|'timedRefusal'>) {
    const verb = this.verbs.get(name)
    if (!verb) throw new Error('Unknown verb ' + name)
    Object.assign(verb,options)
  }
  attention(message: string) {
    this.say(message)
    if (this.status === 'ok') this.status = 'attention'
  }
  end(outcome: Outcome, message: string) {
    if (this.data.outcome) return
    this.data.outcome = outcome
    this.status = 'ended'
    this.say(message)
  }
  /** Seeded 32-bit generator. A snapshot stores the entire sequence position. */
  random(limit: number) {
    if (!Number.isSafeInteger(limit) || limit <= 0 || limit > 0x100000000) throw new Error('Invalid range')
    let z = this.data.random = (this.data.random + 0x6d2b79f5) >>> 0
    z = Math.imul(z ^ z >>> 15, z | 1)
    z ^= z + Math.imul(z ^ z >>> 7, z | 61)
    return Math.floor(((z ^ z >>> 14) >>> 0) / 0x100000000 * limit)
  }
  action(names: string, run: Handler, options: VerbOptions = {}) {
    const [name, ...aliases] = names.split('|').map(normalize)
    if (!name || aliases.some(a => !a)) throw new Error('Empty verb')
    const old = this.verbs.get(name)
    this.verbs.set(name, { ...options, name, aliases: [...new Set([...(old?.aliases ?? []), ...aliases])], run })
  }
  /** A game can translate its own idioms. The result still passes the normal checks. */
  phrase(pattern: RegExp, parse: (match: RegExpMatchArray) => Action) {
    this.phrases.push({pattern, parse})
  }
  check(condition: Condition) { this.conditions.push(condition) }
  on(event: EventName, handler: Handler) {
    const hooks = this.hooks.get(event) ?? []
    hooks.push(handler)
    this.hooks.set(event, hooks)
  }
  emit(event: EventName, action: Action) {
    this.rules?.emit(event,action)
    for (const hook of this.hooks.get(event) ?? []) {
      if (this.data.outcome && event !== 'end') break
      hook(action)
    }
  }
  /** A scripted relocation, such as a fall, can bypass an ordinary exit. */
  move(to: string, action: Action = {verb:'go'}, stillOpen?: () => boolean) {
    if (!Object.hasOwn(this.rooms, to)) throw new Error('Unknown destination ' + to)
    const wasBlocked = this.status==='blocked'
    const from = this.room
    this.emit('leave', action)
    if (this.data.outcome || !wasBlocked && this.status==='blocked' || this.room !== from) return
    if (stillOpen && !stillOpen()) {
      this.status = 'blocked'
      this.say('That route is no longer open.')
      return
    }
    this.data.room = to
    this.emit('enter', action)
  }
  describe() {
    const here = this.visible.map(o => o.name)
    return [this.roomText, here.length ? 'You see ' + here.join(', ') + '.' : '',
      this.exits.length ? 'Exits: ' + this.exits.map(e => e.name ?? e.id).join(', ') : ''].filter(Boolean).join('\n')
  }
  view(): PlayerView {
    const {turn, score, objective, pending, outcome, started} = this.data
    const {name, id} = this.location
    return {
      title: this.game.title, ...(!started && this.game.titleArt ? {titleArt:this.game.titleArt} : {}),
      screen: !started ? 'title' : outcome ? 'end' : 'play',
      location: {id, name, description:this.roomText},
      packed: this.packed.map(o=>({...choice(o), inside:o.at.slice(3)})),
      inventory: this.inventory.map(choice), objects: this.visible.map(choice),
      exits: this.exits.map(e => ({id:e.id, name:e.name ?? e.id})),
      turn, score, objective, outcome, prompt: pending?.prompt ?? '>',
      choices: pending?.choices.map(choice) ?? []
    }
  }
  vocabulary() {
    return Array.from(this.verbs.values(), ({name, aliases, meaning, literal, magic, inventoryOnly}) =>
      ({name, aliases:[...aliases], meaning, literal, magic, inventoryOnly}))
  }
  briefing(): Briefing {
    const {location, exits} = this.view()
    const {pending, focus} = this.data
    return {
      location, exits, verbs: this.vocabulary(),
      objects: [...this.visible,...this.inventory,...this.packed].map((o: Thing) => ({
        ...choice(o), aliases:[...(o.aliases ?? [])], carried:this.held(o.id),
        ...(o.at.startsWith('in:') ? {inside:o.at.slice(3)} : {})
      })),
      focus: focus && this.inScope(focus) ? focus : undefined,
      question: pending && {prompt:pending.prompt, choices:pending.choices.map(choice)}
    }
  }
}
