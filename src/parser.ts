import { normalize, type World } from './world.ts'
import type { Action, ResolvedAction, Question, Thing, Variables, Verb } from './types.ts'

const directions: Record<string,string> = {
  n:'north', ne:'northeast', e:'east', se:'southeast', s:'south', sw:'southwest',
  w:'west', nw:'northwest', u:'up', d:'down'
}
const controls = new Set(['save','load','restore','undo','restart','help','quit'])
const articles = /^(?:a|an|the)\s+/i
const speech = /^(?:say|speak)\s+/i
const unquote = (value: string) => value.replace(/^"([^"]*)"$/, '$1')
const clean = (s: string) => normalize(s).replace(articles,'')
const words = (s: string) => s.split(' ')
const rawDirection = (word: string) => Object.hasOwn(directions, word) ? directions[word] : word
const compass = [...Object.values(directions),'in','out']

// Phrases can resolve like typed words but may contain names the player never supplied.
export type References = { noun?: 'input' | 'phrase'; target?: 'input' | 'phrase' }
type Parsed = {action:Action; following?:Action[]; refs:References}
function fromPhrase(value:Action | Action[]): Parsed {
  const [action,...following] = Array.isArray(value) ? value : [value]
  if (!action) throw Error('A phrase must supply at least one action')
  return {action,following,refs:{noun:'phrase',target:'phrase'}}
}

// Suggest public names only. Leave the decision and the next move to the player.
function missing(name:string, options:Thing[], carried:boolean, twoWords=false) {
  const problem = (carried ? "You aren’t carrying '" : "You can’t see '")+name+"'"+(carried ? '.' : ' here.')
  const names = [...new Set(options.map(item=>normalize(item.name)))]
    .filter(n=>!twoWords || !n.includes(' '))
  const joined = names.filter(n=>clean(n).replaceAll(' ','')===name.replaceAll(' ',''))
  if (joined.length===1) return problem+" Try '"+joined[0]+"'."
  const noun = words(name).at(-1)
  const related = names.filter(n=>words(clean(n)).at(-1)===noun)
  if (!related.length || related.length>3) return problem
  const suggestions = related.map(n=>"'"+n+"'")
  const last = suggestions.pop()
  return problem+' Try '+(suggestions.length ? suggestions.join(', ')+' or ' : '')+last+'.'
}

export class Parser<S extends Variables> {
  readonly world: World<S>
  private names = new Map<string, Verb>()
  private longest = 1
  constructor(world: World<S>) {
    this.world = world
    for (const verb of world.verbs.values()) {
      for (const name of [verb.name,...verb.aliases]) {
        const key = this.key(name)
        if (controls.has(name) || (this.names.has(key) && this.names.get(key) !== verb))
          throw new Error('Reserved or conflicting verb ' + name)
        this.names.set(key,verb)
        this.longest = Math.max(this.longest,words(name).length)
      }
    }
    if (world.game.parser?.threeLetters) {
      for (const room of world.game.rooms) {
        const seen = new Map<string,string>()
        for (const e of room.exits??[]) {
          for (const name of [e.id,...e.aliases??[]]) {
            const key = this.key(name)
            if (seen.has(key) && seen.get(key)!==e.id) throw Error('Conflicting exit '+name+' in '+room.id)
            seen.set(key,e.id)
          }
        }
      }
    }
  }

  private key(name: string) {
    return this.world.game.parser?.threeLetters
      ? words(normalize(name)).map(w => w.slice(0,3)).join(' ') : normalize(name)
  }
  verb(name: string) { return this.names.get(this.key(name)) }

  route(word: string) {
    const value = rawDirection(clean(word))
    const direct = this.world.exits.find(e => [e.id,...e.aliases ?? []].some(s => rawDirection(clean(s))===value))
    if (direct) return direct
    return this.world.exits.find(e => [e.id,e.name,...e.aliases ?? []].some(
      s => s && this.key(rawDirection(clean(s))) === this.key(value)))
  }

  private direction(input:string) {
    const go = this.world.verbs.get('go')
    return go && !go.magic && (this.route(input) || compass.includes(rawDirection(normalize(input))))
  }

  private prefix(input: string) {
    const parts = input.split(/\s+/,this.longest)
    for (let n=parts.length; n>0; n--) {
      const verb=this.verb(parts.slice(0,n).join(' '))
      if (!verb) continue
      let rest=input
      for (let i=0; i<n; i++) rest=rest.slice(parts[i].length).trimStart()
      return {verb,rest}
    }
  }
  split(line: string): string[] | string {
    const parts = line.split(/"([^"]*)"/)
    if (parts.filter((_,i)=>i%2===0).some(p=>p.includes('"'))) return 'Check your quotation marks.'
    // Replace quoted spans only while finding command boundaries.
    const masked = parts.map((p,i) => i%2 ? '"'+' '.repeat(p.length)+'"' : p).join('')
    const commands = []
    let start = 0
    for (const m of masked.matchAll(/[,\.]|\b(?:then|and)\b/gi)) {
      const before = line.slice(start,m.index).trim()
      // Preserve a signal like .-. at the start of a literal, even before THEN.
      if (m[0]==='.') {
        const startOfAction = this.prefix(before)
        if (startOfAction?.verb.literal && /^[.-]*$/.test(startOfAction.rest)) continue
      }
      if (m[0].toLowerCase()==='and' && this.prefix(before)?.verb.literal &&
          !this.prefix(line.slice(m.index+3).trim()) && !this.direction(line.slice(m.index+3).trim())) continue
      // Only an exact JSON phrase or an opted-in pattern may own a comma.
      // Check declarations here. Resolve conditions later, after preceding commands run.
      if (m[0]===',' && before) {
        const end = m.index+1
        const length = masked.slice(end).search(/[,\.]|\b(?:then|and)\b/i)
        const next = line.slice(end,length<0 ? undefined : end+length).trim()
        const combined = before+', '+next
        if (next && (this.world.rules?.phrase(combined,true) ||
            this.world.phrases.some(p=>p.allowComma && p.pattern.test(combined.replace(/\s+/g,' '))))) continue
      }
      if (before) commands.push(before)
      start = m.index + m[0].length
      if (/^(and|,)$/i.test(m[0])) {
        const next = line.slice(start).trim().split(/[,\.]|\b(?:then|and)\b/i)[0].trim()
        if (next && !this.prefix(next) && !this.direction(next) &&
            !this.world.rules?.phrase(next,true) && !this.world.phrases.some(p => p.pattern.test(next)))
          return 'Use a verb for each action. Join commands with THEN.'
      }
    }
    const last = line.slice(start).trim()
    if (last) commands.push(last)
    return commands.flatMap(command => {
      const repeat = command.match(/^(.+) twice$/i)
      return repeat && !this.prefix(command)?.verb.literal ? [repeat[1],repeat[1]] : [command]
    })
  }

  matches(o: Thing, name: string) {
    const wanted = this.key(clean(name))
    const names = [o.name,o.id,...o.aliases ?? []].map(s => this.key(clean(s)))
    if (names.includes(wanted)) return true
    const terms = words(names[0])
    if (words(wanted).every(word => terms.includes(word))) return true
    return names.some(alias => wanted.endsWith(' '+alias) &&
      words(wanted.slice(0,-alias.length-1)).every(word => terms.includes(word)))
  }
  // Prefer an authored name such as 'My Diary'. Otherwise MY refers to a carried item.
  private mine(o: Thing, name: string) {
    return o.at==='carried' && this.matches(o,name.slice(3))
  }
  answer(input: string): Parsed | undefined {
    const q = this.world.data.pending
    if (!q) return
    const name = clean(input)
    let matches = q.choices.filter((c,i)=>String(i+1)===input || this.matches(this.world.objects[c.id],name))
    if (!matches.length && name.startsWith('my '))
      matches = q.choices.filter(c=>this.mine(this.world.objects[c.id],name))
    if (matches.length === 1) {
      const action = {...q.action,[q.field]:matches[0].id}
      return {action, refs:{target:q.targetSource}}
    }
  }

  parse(input: string): Parsed | string | undefined {
    const {game,phrases} = this.world
    if (controls.has(normalize(input).split(' ')[0])) return 'Use host controls on a line of their own.'
    if (game.parser?.twoWords && input.split(/\s+/).length > 2) return 'Use a verb and one word.'
    if (/^say (?:the )?magic word$/i.test(input)) return 'Which word?'
    const magic = this.verb(unquote(input.replace(speech,'')))
    if (magic?.magic && this.explicit(input,magic)) return {action:{verb:magic.name},refs:{}}
    const phrase = input.replace(/\s*,\s*/g,', ')
    const mapped = this.world.rules?.phrase(phrase)
    if (mapped) return fromPhrase(mapped)
    for (const {pattern,parse,allowComma} of phrases) {
      const m = (allowComma ? phrase.replace(/\s+/g,' ') : input).match(pattern)
      if (m) {
        const action = parse(m)
        if (action) return fromPhrase(action)
      }
    }
    const action = this.parseWords(input)
    if (action) return {action,refs:{noun:'input',target:'input'}}
  }
  private parseWords(input:string):Action | undefined {
    const found = this.prefix(input)
    if (!found && this.direction(input))
      return {verb:'go',noun:input}
    if (!found) return
    const {verb,rest} = found
    if (verb.magic) return
    const a: Action = {verb:verb.name}
    if (!rest) return a
    if (verb.name==='go') {
      // Keep an exact authored exit name or alias before treating a leading
      // preposition as part of a natural movement phrase.
      const noun = this.route(rest) ? rest : rest.replace(/^(?:to|for|towards?)\s+/i,'')
      return {...a,noun}
    }
    let pair = rest.match(/^("[^"]*"|[^"]+?)\s+(on|in|into|with|using|at|to|from|under|through|over|behind|up to|against|by|down|toward)\s+(.+)$/i)
    if (pair && !verb.literal) {
      // Prefer a complete visible name such as "the key by the door".
      const w = this.world
      const exact = [...w.visible,...w.inventory,...w.packed].some(o =>
        [o.name,o.id,...o.aliases??[]].some(name=>clean(name)===clean(rest)))
      if (exact) pair = null
    }
    const main = pair?.[1] ?? rest
    if (verb.literal) a.literal = unquote(main)
    else a.noun = clean(main)
    if (pair) { a.preposition = normalize(pair[2]); a.target = clean(pair[3]) }
    return a
  }
  private explicit(input: string, verb: Verb) {
    const word = normalize(unquote(input.replace(speech,'')))
    return [verb.name,...verb.aliases].includes(word)
  }
  permits(input: string, a: Action) {
    const v = this.verb(a.verb)
    if (!v || (v.magic && !this.explicit(input,v))) return false
    if (a.literal && (/\?|\b(?:not|never|don['’]t|what if)\b/i.test(input) && !this.prefix(input))) return false
    if (a.literal && (!v.literal || !input.split('"').some(segment =>
      (' '+segment+' ').includes(' '+a.literal+' ')))) return false
    return true
  }

  resolve(request: Action, refs: References = {}): ResolvedAction | Question | string {
    const w = this.world
    const a = {...request}
    if (a.preposition) a.preposition = normalize(a.preposition)
    for (const field of ['noun','target'] as const) {
      const word = a[field]
      if (!word) continue
      const name = clean(word)
      const direct = !refs[field]
      if (a.verb === 'go' && field === 'noun') {
        const exact = direct && w.exits.find(e=>e.id===word)
        const exit = exact || this.route(name)
        if (!exit) return 'You can’t go that way.'
        a.noun = exit.id
        continue
      }
      const carried = field==='noun' && !!this.verb(a.verb)?.inventoryOnly
      const options = carried ? w.inventory : [...w.visible,...w.inventory,...w.packed]
      const focus = w.data.focus
      const byId = direct && Object.hasOwn(w.objects,word)
      if (!byId && ['it','them'].includes(name)) {
        if (!focus || !options.some(o=>o.id===focus)) return 'Which object do you mean?'
        a[field] = focus
        continue
      }
      let matches = byId
        ? options.filter(o=>o.id===word)
        : options.filter(o => this.matches(o,name))
      if (!matches.length && refs[field]==='input' && name.startsWith('my '))
        matches = options.filter(o => this.mine(o,name))
      if (!matches.length && refs[field]==='input' && a.verb==='take' && field==='noun' && name==='all')
        return 'Take one item at a time. Use THEN to join commands.'
      if (!matches.length) return refs[field]==='input'
        ? missing(name,options,carried,w.game.parser?.twoWords) : 'You can’t see that here.'
      if (matches.length > 1) return {
        field, action:a,
        ...(field==='noun' && a.target && refs.target ? {targetSource:refs.target} : {}),
        prompt:refs[field]==='input' ? 'Which '+name+'?' : 'Which one?',
        choices:matches.map(({id,name})=>({id,name}))
      }
      a[field] = matches[0].id
    }
    return Object.freeze(a)
  }
}
