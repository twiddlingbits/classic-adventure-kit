import { createSession } from './runtime.ts'
import { loadRules } from './json-rules/load.ts'
import { createParser } from './parser.ts'
import { runParsed } from './commands.ts'
import { formatReply } from './format.ts'
import { reply } from './reply.ts'
import { version } from './version.ts'
import type { Result, Snapshot, Variables } from './types.ts'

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
type Save = {build:string; edition:string|null; position:Snapshot<Variables>; ending?:string}

function titlePage(title:string, art:string) {
  const text = art.replace(/\x1b\[[0-9;]*m/g,'')
  const rows = [title,'',...text.split(/\r?\n/)]
  return {type:'page' as const, text, fixedScreen:{columns:Math.max(...rows.map(r=>r.length)),rows}}
}

async function open(source:Source) {
  const {entry,listing} = source
  const bytes = new Uint8Array(await source.read(entry))
  const game = loadRules(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)))
  if (listing && (listing.engine!==engine.id || typeof listing.edition!=='string' || !listing.edition.trim() ||
      listing.id!==game.id || listing.entry!==entry || listing.requires?.length))
    throw Error('Incompatible Classic listing for '+entry)
  const edition = listing?.edition ?? null
  const digest = await crypto.subtle.digest('SHA-256',bytes)
  const build = Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')
  const parser = createParser()
  // The shared host keeps its own stacks, including the state before an answer.
  const fresh = () => createSession(game,{undoLimit:0})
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
    const input = screen==='end' ? {...none} : {...line,prompt:question?.prompt}
    // Advertise only typed equivalents that resolve to this exact public ID.
    const context = session.getParserContext()
    function command(verb:string, name:string, id:string) {
      if (screen==='end' || question) return {}
      const text = verb+' '+name
      const parsed = parser.parse(text,context)
      const action = parsed.kind==='actions' && parsed.actions[0]
      return action && action.verb===verb && action.noun===id ? {command:text} : {}
    }
    const item = <T extends {id:string; name:string}>(o:T)=>({...o,...command('examine',o.name,o.id)})
    return {...view,screen,input,visibleObjects:view.visibleObjects.map(item),
      inventory:view.inventory.map(item),carriedContents:view.carriedContents.map(item),
      exits:view.exits.map(e=>({...e,...command('go',e.id,e.id)}))}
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
      if (input.kind!=='line' || typeof input.text!=='string') throw Error('Expected a line')
      const {screen} = session.getPlayerView()
      if (ready || screen==='end') throw Error('No input requested')
      if (screen==='title') {
        if (input.text.trim()) return {status:'blocked' as const,parts:[],turnsSpent:0,createsUndoPoint:false}
        return {...remember(session.start()),createsUndoPoint:false}
      }
      const parsed = parser.parse(input.text,session.getParserContext())
      const result = remember(runParsed(session,parsed))
      // The host prints input.prompt, including after a restore. Never echo it twice.
      if (parsed.kind==='clarification')
        return {status:'clarify' as const,parts:[],turnsSpent:0,createsUndoPoint:false}
      return result
    },
    snapshot() {
      if (ready) throw Error('Start or restore before saving')
      return {formatVersion:1,state:{build,edition,position:session.snapshot(),...(ending!==undefined && {ending})}}
    },
    restore(checkpoint:{formatVersion:number; state:unknown}) {
      const saved = checkpoint?.state as Save
      if (checkpoint?.formatVersion!==1 || saved?.build!==build || saved.edition!==edition ||
          saved.position?.version!==3 || (!saved.position.started && (!titleArt || saved.position.turn || saved.position.outcome)) ||
          (saved.position.outcome ? typeof saved.ending!=='string' : saved.ending!==undefined))
        throw Error('Incompatible Classic checkpoint')
      // Check the entire native position (including pending choices) off to the side.
      const next = fresh()
      next.restore(saved.position)
      session = next
      ending = saved.ending
      ready = false
      // Replay only the authored words, never actions or media cues.
      return ending===undefined ? reply('ok') : {...reply('ended',ending),outcome:saved.position.outcome}
    }
  }
}

export const engine = {id:'classic-adventure-kit/engine',version,apiVersion:1 as const,createSession:open}
