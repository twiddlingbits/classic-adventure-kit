import { normalize } from './world.ts'
import type { Definition, Variables, Action, ResolvedAction, Question, Briefing, ParserContext, ParseResult } from './types.ts'
import { acceptsArguments, validAction } from './action.ts'
type Verb = Briefing['verbs'][number]
type Thing = Briefing['objects'][number]

export const rephrase = "I don't understand. Please rephrase. Try simpler sentence structure."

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

function keyFor(name:string, abbreviate = false) {
  return abbreviate ? words(normalize(name)).map(w=>w.slice(0,3)).join(' ') : normalize(name)
}

/** Reject conflicting vocabulary when registering a game, before the first turn. */
export function validateVocabulary(verbs: Verb[], game: Definition<Variables>) {
  const short = game.parser?.threeLetters
  const names = new Map<string,string>()
  for (const verb of verbs) {
    for (const name of [verb.name,...verb.aliases]) {
      const key = keyFor(name,short)
      if (controls.has(name) || names.has(key) && names.get(key)!==verb.name)
        throw Error('Reserved or conflicting verb ' + name)
      names.set(key,verb.name)
    }
  }
  if (!short) return
  for (const location of game.locations) {
    const seen = new Map<string,string>()
    for (const e of location.exits??[]) {
      for (const name of [e.id,...e.aliases??[]]) {
        const key = keyFor(name,true)
        if (seen.has(key) && seen.get(key)!==e.id) throw Error('Conflicting exit '+name+' in '+location.id)
        seen.set(key,e.id)
      }
    }
  }
}

export class Parser {
  private context: ParserContext
  private names = new Map<string, Verb>()
  private longest = 1
  constructor(context: ParserContext) {
    this.context = context
    for (const verb of context.verbs) {
      for (const name of [verb.name,...verb.aliases]) {
        this.names.set(this.key(name),verb)
        this.longest = Math.max(this.longest,words(name).length)
      }
    }
  }

  private key(name: string) {
    return keyFor(name,this.context.options?.threeLetters)
  }
  verb(name: string) { return this.names.get(this.key(name)) }

  route(word: string) {
    const value = rawDirection(clean(word))
    const direct = this.context.exits.find(e => [e.id,...e.aliases ?? []].some(s => rawDirection(clean(s))===value))
    if (direct) return direct
    return this.context.exits.find(e => [e.id,e.label,...e.aliases ?? []].some(
      s => s && this.key(rawDirection(clean(s))) === this.key(value)))
  }

  private direction(input:string) {
    const go = this.verb('go')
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
  // One text submission can dispatch at most one action. Reject a
  // sequence before even its first verb can spend time or change focus.
  single(line: string) {
    const parts = line.trim().split(/"([^"]*)"/)
    const masked = parts.map((p,i) => i%2 ? '"'+' '.repeat(p.length)+'"' : p).join('')
    if (masked.replace(/"[^"]*"/g,'').includes('"')) return {error:'Check your quotation marks.'}
    const first = this.prefix(masked)
    const literal = first?.verb.literal
    // Dots and dashes may be a literal signal. AND may be part of a
    // spoken phrase. Quotes protect all punctuation and command words.
    if (literal && /^[.-]+(?:\s+[.-]+)*$/.test(first.rest)) return {command:line.trim()}
    const text = masked.replace(/\.+$/, '').trimEnd()
    const body = literal ? first.rest.replace(/^[.-]+(?=\s|$)/,'').replace(/\.+$/, '') : text
    if (/[.,;]|\bthen\b/i.test(body) || (!literal && /\s+twice$/i.test(text)))
      return {compound:true as const}
    for (const m of text.matchAll(/\band\b/gi)) {
      const next = text.slice(m.index+3).trim()
      if (!literal || this.prefix(next) || this.direction(next)) return {compound:true as const}
    }
    return {command:line.trim().slice(0,text.length)}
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
    return o.carried && this.matches(o,name.slice(3))
  }
  answer(input: string): Parsed | undefined {
    const q = this.context.pending
    if (!q) return
    const name = clean(input)
    let matches = q.choices.filter((c,i)=>String(i+1)===input || this.matches(this.context.objects.find(o=>o.id===c.id)!,name))
    if (!matches.length && name.startsWith('my '))
      matches = q.choices.filter(c=>this.mine(this.context.objects.find(o=>o.id===c.id)!,name))
    if (matches.length === 1) {
      const action = {...q.action,[q.field]:matches[0].id}
      return {action, refs:{target:q.targetSource}}
    }
  }

  parse(input: string): Parsed | string | undefined {
    if (controls.has(normalize(input).split(' ')[0])) return 'Use host controls on a line of their own.'
    if (this.context.options?.twoWords && input.split(/\s+/).length > 2) return 'Use a verb and one word.'
    if (/^say (?:the )?magic word$/i.test(input)) return 'Which word?'
    const magic = this.verb(unquote(input.replace(speech,'')))
    if (magic?.magic && this.explicit(input,magic)) return {action:{verb:magic.name},refs:{}}
    const action = this.parseWords(input)
    // An exit followed by an unknown condition is not permission to move.
    // Preserve an exact multiword exit and any literal or other verb.
    const route = action?.verb==='go' ? action.noun : !action && !this.prefix(input) ? input : undefined
    const first = route && normalize(route).split(' ')[0]
    if (route && first && compass.includes(rawDirection(first)) && this.verb('go') &&
        /\s/.test(route) && !this.route(route) && this.route(first))
      return rephrase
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
      const w = this.context
      const exact = w.objects.some(o =>
        [o.name,o.id,...o.aliases??[]].some(name=>clean(name)===clean(rest)))
      if (exact) pair = null
    }
    // A trailing compass direction can name a visible destination object.
    // Never strip it if the verb takes no target or the noun names one item.
    if (!pair && !verb.literal && !verb.args) {
      const suffix = rest.match(/^(.+?)\s+(north|east|south|west)$/i)
      if (suffix && this.context.objects.some(o=>!o.carried && !o.containerId && this.matches(o,suffix[2])) &&
          !this.context.objects.some(o=>!o.containerId && this.matches(o,rest)))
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
    const w = this.context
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
      const options = carried ? w.objects.filter(o=>o.carried) : w.objects
      const focus = w.focus
      const byId = direct && w.objects.some(o=>o.id===word)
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
        return 'Take one item at a time.'
      if (!matches.length && refs[field]==='input' && field==='target' && /\s(?:with|using|at|on|in|to|from)\s/i.test(name))
        return rephrase
      if (!matches.length) return refs[field]==='input'
        ? missing(name,options,carried,w.options?.twoWords) : 'You can’t see that here.'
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

/** Interpret words against a detached public view. Parsing never advances the game. */
export function createParser() {
  return { parse(input: string, context: ParserContext): ParseResult {
    if (typeof input !== 'string') throw TypeError('Expected a command string')
    const parser = new Parser(context)
    const single = parser.single(input)
    const command = single.command ?? input.trim()
    const reject = (message: string, status: 'unknown'|'blocked' = 'unknown', fallback = false): ParseResult =>
      ({ kind:'unrecognized', message, status, command, fallback, ...(single.compound && {compound:true}) })
    if (single.compound) return reject(rephrase)
    if (single.error) return reject(single.error)
    if (!command) return reject('Try a command.')
    const answer = parser.answer(command)
    const local = answer ?? parser.parse(command)
    if (typeof local === 'string') return reject(local)
    if (!local || (!answer && !parser.permits(command,local.action)))
      return reject("I don’t understand '"+command.split(/\s/)[0]+"'",'unknown',!local)
    const action = local.action
    if (!validAction(action)) return reject('Try a simpler command.','blocked')
    if (context.standardLook && action.verb==='look' && action.noun) {
      const examine = context.verbs.find(v=>v.name==='examine')
      if (!examine || examine.magic) return reject('Try a simpler command.','blocked')
      action.verb = 'examine'
    }
    const verb = context.verbs.find(v=>v.name===action.verb)
    if (!verb || !acceptsArguments(verb,action)) return reject('Try a simpler command.','blocked')
    const resolved = parser.resolve(action,local.refs)
    if (typeof resolved==='string') return reject(resolved,'blocked')
    if ('choices' in resolved) return {kind:'clarification',question:resolved}
    return {kind:'actions',actions:[resolved]}
  }}
}

/** Check a proposed single action against the public references offered to a parser. */
export function permitsAction(text: string, action: Action, context: ParserContext) {
  if (!validAction(action)) return false
  const verb = context.verbs.find(v=>v.name===action.verb)
  return !!verb && acceptsArguments(verb,action) &&
    (!action.target || context.objects.some(o=>o.id===action.target)) &&
    (!action.noun || (action.verb==='go' ? context.exits : context.objects).some(o=>o.id===action.noun)) &&
    new Parser(context).permits(text,action)
}

/** Only send the public vocabulary to an outside interpreter. */
export function publicBriefing({verbs, location, exits, objects, question}: ParserContext): Briefing {
  return structuredClone({verbs,location,exits,objects,question})
}
