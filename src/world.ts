import { checkResult, checkTurns } from './action.ts'
import { registerStandard, type StandardVerb } from './standard.ts'
import { accessible, inScope } from './containers.ts'
import type {
  Action, ResolvedAction, Definition, Briefing, Choice, ActionResult, EventName, Handler, Hook, Timing, PlayerView,
  WorldData, Status, Thing, Variables, Verb, VerbOptions
} from './types.ts'
import { initial } from './snapshot.ts'

export const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
const choice = ({id, name}: Choice): Choice => ({id, name})

/** One world per session. Handlers read current data through the world even after restore. */
export class World<S extends Variables> {
  rules?: {
    emit(event: EventName, action: ResolvedAction): boolean
    refreshDetails(action: ResolvedAction): void
    touch(id:string): string | undefined
    roomText(): string | undefined
    obscured(id:string): boolean
    phrase(input: string, declaredOnly?:boolean): Action | Action[] | undefined
  }
  readonly game: Definition<S>
  data: WorldData<S>
  readonly verbs = new Map<string, Verb>()
  arrival?: string
  interrupted = false
  readonly hooks = new Map<EventName, Hook[]>()
  readonly phrases: { pattern: RegExp; parse: (match: RegExpMatchArray) => Action | Action[] | undefined; allowComma?: boolean }[] = []
  messages: string[] = []
  private roomMessage = -1
  status: Status = 'ok'
  unknown = (verb: string) => verb ? "I don’t understand '"+verb+"'" : 'I don’t understand that command.'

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
  /** Look up a declared exit, including one hidden from the player. */
  exit(id: string, room = this.room) {
    const exit = this.rooms[room]?.exits?.find(e => e.id === id)
    if (!exit) throw Error('Unknown exit ' + id + ' in ' + room)
    return exit
  }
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
  ok(text = '', timing: Timing = {}): ActionResult { return {status:'ok', text, ...timing} }
  fail(text = '', timing: Timing = {}): ActionResult { return {status:'blocked', text, ...timing} }
  attention(text = '', timing: Timing = {}): ActionResult { return {status:'attention', text, ...timing} }
  win(text = '', timing: Timing = {}): ActionResult { return {status:'ended', outcome:'victory', text, ...timing} }
  lose(text = '', timing: Timing = {}): ActionResult { return {status:'ended', outcome:'defeat', text, ...timing} }
  quit(text = '', timing: Timing = {}): ActionResult { return {status:'ended', outcome:'quit', text, ...timing} }

  beginAction() {
    this.messages = []
    this.roomMessage = -1
    this.status = 'ok'
    this.arrival = undefined
    this.interrupted = false
  }

  /** Apply a returned result exactly once. Only an action can request time. */
  accept(result: ActionResult, event?: EventName) {
    checkResult(result,event !== undefined)
    if (this.data.outcome && event !== 'end') return
    if (!this.data.outcome) {
      if (event && result.status !== 'ok') this.interrupted = true
      if (result.status === 'ended') {
        this.describeArrival()
        this.data.outcome = result.outcome
        this.status = 'ended'
      } else if (result.status === 'blocked' || this.status === 'ok') this.status = result.status
    }
    this.say(result.text ?? '')
  }
  standard(names?: StandardVerb[], timing: Timing = {}) { registerStandard(this,names,timing) }
  take(noun?: string) {
    if (!noun) return this.fail('Take what?')
    if (!this.inScope(noun)) return this.fail('You can’t see that here.')
    if (this.held(noun)) return this.fail('You already have it.')
    if (this.distant(noun)) return this.fail('That is out of reach.')
    if (!this.objects[noun].portable) return this.fail('You can’t take that.')
    this.place(noun,'carried')
    // Keep distinguishing words from the current label, without a status suffix.
    const name = this.objects[noun].name.trim()
      .replace(/\s+\([^()]*\)$/, '').replace(/^(?:the|an?)\s+/i, '')
      .replace(/^\p{Lu}(?=\p{Ll})/u, first => first.toLowerCase())
    return this.ok('I got the ' + name + '.')
  }
  distant(id:string) {
    const item = this.objects[id]
    return item.distant || item.at.startsWith('in:') && this.objects[item.at.slice(3)].distant
  }
  drop(noun?: string) {
    if (!noun || !this.held(noun)) return this.fail('You aren’t carrying that.')
    this.place(noun,this.room)
    return this.ok('Dropped.')
  }
  examine(noun?: string) {
    if (!noun) return this.fail('Examine what?')
    if (!this.inScope(noun)) return this.fail('You can’t see that here.')
    return this.ok(this.rules?.touch(noun) ?? this.objects[noun].description ?? 'Nothing special.')
  }
  go(a: ResolvedAction) {
    if (!a.noun) return this.fail('Go where?')
    const destination = this.exits.find(e => e.id === a.noun)?.to
    if (!destination) return this.fail('That way is closed.')
    this.move(destination,a,() => this.exits.some(e => e.id === a.noun && e.to === destination))
    if (this.status === 'blocked') return this.fail('')
    if (!this.data.outcome) this.arrival = this.room
    return this.ok()
  }
  /** Show the room as the player finds it after timed changes. */
  describeArrival() {
    if (this.arrival === this.room) this.sayRoom()
    this.arrival = undefined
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
    for (const key of Object.keys(options))
      if (!['turns','args','inventoryOnly','literal','magic','meaning'].includes(key)) throw Error('Unknown verb option '+key)
    if (options.args !== undefined && !['noun','none'].includes(options.args)) throw Error('Invalid verb arguments')
    const [name, ...aliases] = names.split('|').map(normalize)
    if (!name || aliases.some(a => !a)) throw new Error('Empty verb')
    if (this.verbs.has(name)) throw Error('Duplicate verb ' + name)
    if (options.turns !== undefined) checkTurns(options.turns)
    this.verbs.set(name, { ...options, name, aliases, run })
  }
  /** A game can translate its own idioms. Return undefined to continue parsing normally. */
  phrase(pattern: RegExp, parse: (match: RegExpMatchArray) => Action | Action[] | undefined, options: {allowComma?: boolean} = {}) {
    this.phrases.push({pattern, parse, allowComma:options.allowComma})
  }
  on(event: EventName, handler: Hook) {
    if (!['start','leave','enter','after','turnEnd','end'].includes(event)) throw Error('Unknown event '+event)
    const hooks = this.hooks.get(event) ?? []
    hooks.push(handler)
    this.hooks.set(event, hooks)
  }
  emit(event: EventName, action: ResolvedAction) {
    let blocked = this.rules?.emit(event,action) ?? false
    for (const hook of this.hooks.get(event) ?? []) {
      if (this.data.outcome && event !== 'end') break
      const result = hook(action)
      if (result?.status === 'blocked') blocked = true
      if (result !== undefined) this.accept(result,event)
    }
    return blocked
  }
  /** A scripted relocation, such as a fall, can bypass an ordinary exit. */
  move(to: string, action: ResolvedAction = {verb:'go'}, stillOpen?: () => boolean) {
    if (!Object.hasOwn(this.rooms, to)) throw new Error('Unknown destination ' + to)
    const from = this.room
    const blocked = this.emit('leave', action)
    if (this.data.outcome || blocked || this.room !== from) return false
    if (stillOpen && !stillOpen()) {
      this.accept(this.fail('That route is no longer open.'),'leave')
      return false
    }
    this.data.room = to
    this.emit('enter', action)
    return true
  }
  // Preserve the individual messages for structured hosts.
  replyText() {
    const i = this.roomMessage
    const lines = this.messages
    if (i <= 0 || lines[i-1].endsWith('\n')) return lines.join('\n')
    return lines.slice(0,i).join('\n') + '\n\n' + lines.slice(i).join('\n')
  }
  sayRoom() {
    const room = this.describe()
    if (!room) return
    this.roomMessage = this.messages.length
    this.say(room)
  }
  describe() {
    const here = this.visible.map(o => o.name)
    return [this.roomText, here.length ? 'You see ' + here.join(', ') + '.' : '',
      this.exits.length ? 'Exits: ' + this.exits.map(e => e.name ?? e.id).join(', ') : ''].filter(Boolean).join('\n\n')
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
    return Array.from(this.verbs.values(), ({name, aliases, meaning, args, literal, magic, inventoryOnly}) =>
      ({name, aliases:[...aliases], meaning, args, literal, magic, inventoryOnly}))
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
