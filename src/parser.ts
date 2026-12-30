import { normalize, type World } from './world.ts'
import type { Action, ResolvedAction, Question, Thing, Variables, Verb } from './types.ts'

const directions: Record<string,string> = {
  n:'north', ne:'northeast', e:'east', se:'southeast', s:'south', sw:'southwest',
  w:'west', nw:'northwest', u:'up', d:'down'
}
const controls = new Set(['save','load','restore','undo','restart','help','quit'])
const articles = /^(?:a|an|the|that)\s+/i
const speech = /^(?:say|speak)\s+/i
const unquote = (value: string) => value.replace(/^"([^"]*)"$/, '$1')
const clean = (s: string) => normalize(s).replace(articles,'')
const words = (s: string) => s.split(' ')
const rawDirection = (word: string) => Object.hasOwn(directions, word) ? directions[word] : word
const compass = [...Object.values(directions),'in','out']

// Preserve the provenance of an unresolved target across a clarification.
export type References = { noun?: 'input'; target?: Question['targetSource'] }
type Parsed = {action:Action; refs:References}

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
      if (before) commands.push(before)
      start = m.index + m[0].length
      if (/^(and|,)$/i.test(m[0])) {
        const next = line.slice(start).trim().split(/[,\.]|\b(?:then|and)\b/i)[0].trim()
        if (next) {
          const parsed = this.parse(next)
          // In three-letter mode "waiting" could match WAIT, turning a
          // qualification into a second command after an irreversible move.
          const first = normalize(next).split(' ')[0]
          const verb = this.verb(first)
          const qualifier = verb && first.endsWith('ing') && ![verb.name,...verb.aliases].includes(first)
          if (!parsed || typeof parsed==='string' || qualifier)
            return 'Use a verb for each action. Join commands with THEN.'
        }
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
    const {game} = this.world
    if (controls.has(normalize(input).split(' ')[0])) return 'Use host controls on a line of their own.'
    if (game.parser?.twoWords && input.split(/\s+/).length > 2) return 'Use a verb and one word.'
    if (/^say (?:the )?magic word$/i.test(input)) return 'Which word?'
    const magic = this.verb(unquote(input.replace(speech,'')))
    if (magic?.magic && this.explicit(input,magic)) return {action:{verb:magic.name},refs:{}}
    const action = this.parseWords(input)
    // An exit followed by an unknown condition is not permission to move.
    // Preserve an exact multiword exit and any literal or other verb.
    const route = action?.verb==='go' ? action.noun : !action && !this.prefix(input) ? input : undefined
    const first = route && normalize(route).split(' ')[0]
    if (route && first && compass.includes(rawDirection(first)) && this.world.verbs.has('go') &&
        /\s/.test(route) && !this.route(route) && this.route(first))
      return 'I understand the direction but not the rest. Try separate commands joined by THEN.'
    if (action) return {action,refs:{noun:'input',target:'input'}}
  }
  private parseWords(input:string):Action | undefined {
    let found = this.prefix(input)
    if (!found) {
      // GIVE <object> A <verb> and TRY <verb>ING AGAIN require a real
      // non-literal, non-magic verb. AGAIN alone never replays a move.
      const give = input.match(/^give\s+(.+?)\s+(?:a(?:\s+good)?|another)\s+(\w+)$/i)
      const retry = input.match(/^try\s+(\w+?)ing\s+again$/i)
      const verb = give ? this.verb(give[2]) : retry ? this.verb(retry[1]) : undefined
      if (verb && !verb.magic && !verb.literal) found = {verb,rest:give?.[1] ?? ''}
    }
    // Separable phrasal verbs use the game's existing vocabulary. Preserve a
    // longer verb, a literal answer, and commands in strict two-word mode.
    const separated = input.match(/^(\S+)\s+(.+?)\s+(up|down|on|off|out)$/i)
    if (separated && !found?.verb.literal && !found?.verb.magic && (!found || found.rest===input.slice(separated[1].length).trimStart())) {
      const verb = this.verb(separated[1]+' '+separated[3])
      if (verb && !verb.magic && !verb.literal) found = {verb,rest:separated[2]}
    }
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
      const noun = this.route(rest) ? rest : rest.replace(/^(?:to|into|for|towards?)\s+/i,'')
      return {...a,noun}
    }
    // USE <tool> TO <verb> <object> expresses the same argument roles
    // as <verb> <object> WITH <tool>. Only accept a simple object action.
    const use = normalize(input).startsWith('use ') && !verb.literal && rest.match(/^(.+?)\s+to\s+(.+)$/i)
    if (use) {
      const nested = this.prefix(use[2])
      if (nested?.rest && nested.verb.name!=='go' && !nested.verb.literal && !nested.verb.magic)
        return {verb:nested.verb.name,noun:clean(nested.rest),preposition:'with',target:clean(use[1])}
    }
    let pair = rest.match(/^("[^"]*"|[^"]+?)\s+(on|in|into|with|using|at|to|from|under|through|over|behind|up to|against|by|down|toward|across)\s+(.+)$/i)
    if (pair && !verb.literal) {
      // Prefer a complete visible name such as "the key by the door".
      const w = this.world
      const exact = [...w.visible,...w.inventory,...w.packed].some(o =>
        [o.name,o.id,...o.aliases??[]].some(name=>clean(name)===clean(rest)))
      if (exact) pair = null
    }
    // A trailing compass direction can name a visible destination object.
    // Never strip it if the verb takes no target or the noun names one item.
    if (!pair && !verb.literal && !verb.args) {
      const suffix = rest.match(/^(.+?)\s+(north|east|south|west)$/i)
      if (suffix && this.world.visible.some(o=>this.matches(o,suffix[2])) &&
          ![...this.world.visible,...this.world.inventory].some(o=>this.matches(o,rest)))
        return {...a,noun:clean(suffix[1]),preposition:'toward',target:normalize(suffix[2])}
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
