import { normalize, type World } from './world.ts'
import type { Action, Question, Thing, Variables, Verb } from './types.ts'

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

export function validAction(value: unknown): value is Action {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.hasOwn(value,'verb') && Object.entries(value).every(([k,v]) =>
      ['verb','noun','nounAdjective','target','targetAdjective','literal','preposition'].includes(k) &&
      typeof v === 'string' && !!v.trim()) &&
    !(Object.hasOwn(value,'literal') && Object.hasOwn(value,'noun')) &&
    (!Object.hasOwn(value,'nounAdjective') || Object.hasOwn(value,'noun')) &&
    (!Object.hasOwn(value,'targetAdjective') || Object.hasOwn(value,'target'))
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
  split(line: string): string[] | undefined {
    const parts = line.split(/"([^"]*)"/)
    if (parts.filter((_,i)=>i%2===0).some(p=>p.includes('"'))) return
    // Replace quoted spans only while finding command boundaries.
    const masked = parts.map((p,i) => i%2 ? '"'+' '.repeat(p.length)+'"' : p).join('')
    const commands = []
    let start = 0
    for (const m of masked.matchAll(/[,\.]|\b(?:then|and)\b/gi)) {
      const before = line.slice(start,m.index).trim()
      if (m[0]==='.' && this.prefix(line.slice(start).trim())?.verb.literal && /^[. -]+$/.test(line.slice(m.index))) continue
      if (m[0].toLowerCase()==='and' && this.prefix(before)?.verb.literal &&
          !this.prefix(line.slice(m.index+3).trim()) && !this.route(line.slice(m.index+3).trim())) continue
      if (before) commands.push(before)
      start = m.index + m[0].length
      if (/^(and|,)$/i.test(m[0])) {
        const next = line.slice(start).trim().split(/[,\.]|\b(?:then|and)\b/i)[0].trim()
        if (next && !this.prefix(next) && !this.route(next) &&
            !compass.includes(rawDirection(normalize(next))) && !this.world.rules?.phrase(next,true) && !this.world.phrases.some(p => p.pattern.test(next))) return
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
    return [o.name,o.id,...o.aliases ?? []].some(alias => {
      const terms = this.key(clean(alias))
      return terms === wanted || (alias===o.name && words(wanted).every(w => words(terms).includes(w)))
    })
  }
  answer(input: string) {
    const q = this.world.data.pending
    if (!q) return
    const matches = q.choices.filter((c,i)=>String(i+1)===input || this.matches(this.world.objects[c.id],input))
    if (matches.length === 1) {
      const action = {...q.action,[q.field]:matches[0].id}
      delete action[q.field==='noun'?'nounAdjective':'targetAdjective']
      return action
    }
  }

  parse(input: string): Action | string | undefined {
    const {game,phrases} = this.world
    if (controls.has(normalize(input).split(' ')[0])) return 'Use host controls on a line of their own.'
    if (game.parser?.twoWords && input.split(/\s+/).length > 2) return 'Use a verb and one word.'
    if (/^say (?:the )?magic word$/i.test(input)) return 'Which word?'
    const magic = this.verb(unquote(input.replace(speech,'')))
    if (magic?.magic && this.explicit(input,magic)) return {verb:magic.name}
    const mapped = this.world.rules?.phrase(input)
    if (mapped) return mapped
    for (const {pattern,parse} of phrases) {
      const m = input.match(pattern)
      if (m) return parse(m)
    }
    const found = this.prefix(input)
    if (!found && (this.route(input) || compass.includes(rawDirection(normalize(input)))))
      return {verb:'go',noun:input}
    if (!found) return
    const {verb,rest} = found
    if (verb.magic) return
    const a: Action = {verb:verb.name}
    if (!rest) return a
    if (verb.name==='go') return {...a,noun:rest}
    const pair = rest.match(/^("[^"]*"|[^"]+?)\s+(on|in|into|with|at|to|from|under|through|over)\s+(.+)$/i)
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

  resolve(request: Action, typed: boolean | 'target' = false): Action | Question | string {
    const w = this.world
    const a = {...request}
    for (const field of ['noun','target'] as const) {
      const word = a[field]
      if (!word) continue
      if (a.verb === 'go' && field === 'noun') {
        const exit = this.route(word)
        if (!exit) return 'You can’t go that way.'
        a.noun = exit.id
        continue
      }
      const adj = field === 'noun' ? a.nounAdjective : a.targetAdjective
      const name = clean(adj ? adj+' '+word : word)
      const focus = w.data.focus
      if (['it','them'].includes(name)) {
        if (!focus || !w.inScope(focus)) return 'Which object do you mean?'
        a[field] = focus
        continue
      }
      const options = field==='noun' && this.verb(a.verb)?.inventoryOnly ? w.inventory : [...w.visible,...w.inventory,...w.packed]
      const typedField = typed===true || typed===field
      const matches = !typedField && Object.hasOwn(w.objects,word) && !adj
        ? options.filter(o=>o.id===word)
        : options.filter(o => this.matches(o,name))
      if (!matches.length) return 'You can’t see that here.'
      if (matches.length > 1) return {
        field, typedTarget:typed===true && field==='noun' && !!a.target, action:a, prompt:'Which '+name+'?', choices:matches.map(({id,name})=>({id,name}))
      }
      a[field] = matches[0].id
    }
    return a
  }
}
