import { createSession } from './runtime.ts'
import { loadRules } from './json-rules/load.ts'
import { createParser } from './parser.ts'
import { interpret, observation, readObservations, type Model, type RecentMove } from './interpret.ts'
import type { Game } from './engine.ts'
import { runParsed } from './commands.ts'
import { formatReply } from './format.ts'
import { reply } from './reply.ts'
import { version } from './version.ts'
import type { Adventure, InputResult, LineResult, ParseResult, Result, Snapshot, Variables } from './types.ts'

// Preserve the existing /engine API while the UAI entry point is experimental.
export * from './runtime.ts'

// Only the portable source is needed. The separate integration test checks
// structural compatibility with the draft package, without shipping a copy.
type Source = {
  entry: string
  listing?: {engine:string; id:string; edition:string; entry:string; requires?:string[]}
  read(path:string): Promise<Uint8Array>
}
type Options = {signal?:AbortSignal}
type Services = {callLanguageModel?:Model}
type Save<S extends Variables> = {
  engine:string; build:string; edition:string|null; position:Snapshot<S>; ending?:string; recent:RecentMove[]
}

function titlePage(title:string, art:string) {
  const text = art.replace(/\x1b\[[0-9;]*m/g,'')
  const rows = [title,'',...text.split(/\r?\n/)]
  return {type:'page' as const, text, fixedScreen:{columns:Math.max(...rows.map(r=>r.length)),rows}}
}

async function open(source:Source, services?:Services) {
  const {entry} = source
  if (!entry.toLowerCase().endsWith('.json')) throw Error('Expected JSON data. Bind trusted code separately.')
  const bytes = new Uint8Array(await source.read(entry))
  const game = loadRules(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)))
  const digest = await crypto.subtle.digest('SHA-256',bytes)
  const build = Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')
  return player(game,source,engine.id,build,services)
}

/** Bind one already imported, trusted adventure. GameSource cannot select or supply executable code. */
export function bindAdventure<S extends Variables>(game:Adventure<S>, options:{id:string; entry:string; build:string}) {
  const {id,entry,build} = options
  if (!id.trim() || !entry.trim() || !build.trim()) throw Error('Expected a trusted engine ID, entry and build')
  return {id,version,apiVersion:1 as const,createSession(source:Source, services?:Services) {
    if (source.entry!==entry) throw Error('Unexpected entry for '+id)
    return player(game,source,id,build,services)
  }}
}

function player<S extends Variables>(game:Game<S>, {entry,listing}:Source, id:string, build:string, services?:Services) {
  if (listing && (listing.engine!==id || typeof listing.edition!=='string' || !listing.edition.trim() ||
      listing.id!==game.id || listing.entry!==entry || listing.requires?.length))
    throw Error('Incompatible Classic listing for '+entry)
  const edition = listing?.edition ?? null
  const call = services?.callLanguageModel
  let recent:RecentMove[] = []
  let waiting = false
  const parser = createParser()
  // The shared host keeps its own stacks, including the state before an answer.
  const fresh = () => createSession(game,{undoLimit:0,traceActions:true})
  let session = fresh()
  let ready = true
  let ending:string|undefined
  function remember<T extends Result>(result:T) {
    if (result.outcome) ending = formatReply(result.parts)
    return result
  }
  const {title,titleArt} = game
  const none = {kind:'none'} as const
  const line = {kind:'line'} as const

  function getPlayerView() {
    if (ready) return {screen:'ready' as const,title,input:{...none}}
    const {screen,question,titleArt:_,...view} = session.getPlayerView()
    if (screen==='title') return {
      screen:'play' as const,title,page:titlePage(title,titleArt!),
      input:{...line,prompt:'Press Enter to begin.'}
    }
    // The native parser accepts one-based answers in the public question's order.
    const input = screen==='end' ? {...none} : !question ? {...line} : {
      ...line,prompt:question.prompt,
      choices:question.choices.map(({name},index)=>({label:name,text:String(index+1)}))
    }
    // Advertise only typed equivalents that resolve to this exact public ID.
    const context = session.getParserContext()
    const aliases = new Map(context.objects.map(o=>[o.id,o.aliases]))
    function command(verb:string, id:string, ...names:string[]) {
      if (screen==='end' || question) return {}
      for (const name of names) {
        const text = verb+' '+name
        const parsed = parser.parse(text,context)
        if (parsed.kind!=='actions' || parsed.actions.length!==1) continue
        const [action] = parsed.actions
        if (action.verb===verb && action.noun===id && !action.target && !action.literal && !action.preposition)
          return {command:text}
      }
      return {}
    }
    // Display names may include status text or punctuation. Try authored aliases next.
    const item = <T extends {id:string; name:string}>(o:T)=>({
      ...o,...command('examine',o.id,o.name,...(aliases.get(o.id)??[]))
    })
    return {...view,screen,input,visibleObjects:view.visibleObjects.map(item),
      inventory:view.inventory.map(item),carriedContents:view.carriedContents.map(item),
      exits:view.exits.map(e=>({...e,...command('go',e.id,e.id)}))}
  }

  function command(text:string, signal?:AbortSignal) {
    const before = session.getPlayerView()
    const context = session.getParserContext()
    const parsed = parser.parse(text,context)
    function finish(result:InputResult<LineResult>) {
      const after = session.getPlayerView()
      recent = [...recent.slice(-9),observation(before,after,result.results,context.verbs)]
      // Action traces belong to the private travel history, not the public reply.
      delete result.action
      for (const step of result.results) delete step.action
      // The terminal renders the pending question once via input.prompt.
      if (result.status==='clarify' && after.question)
        return {status:'clarify' as const,parts:[],turnsSpent:0,createsUndoPoint:false}
      return remember(result)
    }
    const run = (input:ParseResult) => finish(runParsed(session,input))
    if (!call || parsed.kind!=='unrecognized') return run(parsed)
    const single = !parsed.compound && (!!context.question || text.includes('"'))
    if (single && !parsed.fallback) return run(parsed)
    waiting = true
    return interpret(call,single ? parsed.command : text,context,single,recent,signal).then(plan=>{
      signal?.throwIfAborted()
      if ('answer' in plan) return run(parser.parse(plan.answer,context))
      if ('actions' in plan) return run({kind:'actions',actions:plan.actions})
      return run({...parsed,message:plan.message,fallback:false})
    }).finally(()=>{ waiting = false })
  }

  return {
    gameId:game.id, requires:[], help:game.help,
    getPlayerView,
    start(options?:Options) {
      options?.signal?.throwIfAborted()
      if (!ready) throw Error('Already started')
      const result = titleArt
        ? {status:'ok' as const,parts:[titlePage(title,titleArt)],turnsSpent:0}
        : remember(session.start())
      ready = false
      return result
    },
    submit(input:{kind:string; text?:string},options?:Options) {
      options?.signal?.throwIfAborted()
      if (waiting) throw Error('Command in progress')
      if (input.kind!=='line' || typeof input.text!=='string') throw Error('Expected a line')
      const {screen} = session.getPlayerView()
      if (ready || screen==='end') throw Error('No input requested')
      if (screen==='title') {
        if (input.text.trim()) return {status:'blocked' as const,parts:[],turnsSpent:0,createsUndoPoint:false}
        return {...remember(session.start()),createsUndoPoint:false}
      }
      return command(input.text,options?.signal)
    },
    snapshot() {
      if (waiting) throw Error('Command in progress')
      if (ready) throw Error('Start or restore before saving')
      return {formatVersion:2,state:{engine:id,build,edition,recent:structuredClone(recent),position:session.snapshot(),...(ending!==undefined && {ending})}}
    },
    restore(checkpoint:{formatVersion:number; state:unknown}) {
      if (waiting) throw Error('Command in progress')
      const saved = checkpoint?.state as Save<S>
      // Only a known version or identity mismatch lets a host offer replacement.
      // Incomplete data and ordinary validation failures remain unclassified.
      const version = checkpoint?.formatVersion
      const position = saved?.position
      if (!Number.isSafeInteger(version) || version<1 || typeof saved?.engine!=='string' || !saved.engine.trim() ||
          typeof saved.build!=='string' || !saved.build.trim() ||
          (saved.engine===engine.id && !/^[a-f0-9]{64}$/.test(saved.build)) ||
          !(saved.edition===null || (typeof saved.edition==='string' && saved.edition.trim())) ||
          typeof position?.game!=='string' || !position.game.trim() ||
          !Number.isSafeInteger(position.saveVersion) || position.saveVersion<1)
        throw Error('Incompatible Classic checkpoint')
      if (version!==2 || saved.engine!==id || saved.build!==build || saved.edition!==edition ||
          position.game!==game.id || position.saveVersion!==(game.saveVersion??1))
        throw Object.assign(Error('Incompatible Classic checkpoint'),{code:'UAI_INCOMPATIBLE_SAVE'})
      if (position.version!==3 || (!saved.position.started && (!titleArt || saved.position.turn || saved.position.outcome)) ||
          (saved.position.outcome ? typeof saved.ending!=='string' : saved.ending!==undefined))
        throw Error('Incompatible Classic checkpoint')
      // Check the entire native position (including pending choices) off to the side.
      const observations = readObservations(saved.recent)
      const next = fresh()
      next.restore(saved.position)
      recent = observations
      session = next
      ending = saved.ending
      ready = false
      // Replay only the authored words, never actions or media cues.
      return ending===undefined ? reply('ok') : {...reply('ended',ending),outcome:saved.position.outcome}
    }
  }
}

export const engine = {id:'classic-adventure-kit/engine',version,apiVersion:1 as const,createSession:open}
