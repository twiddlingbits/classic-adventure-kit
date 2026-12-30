import type { GameSession, InputResult } from './host-interface.ts'
import type { Action, Interpreter, LineResult, Result, Snapshot, Variables, WorldData } from './types.ts'
import { Engine, reply, type Game } from './engine.ts'
import { Parser, type References } from './parser.ts'
import { acceptsArguments, validAction } from './action.ts'
import { readSave, validate, writeSave } from './snapshot.ts'
export * from './types.ts'
export { defineGame } from './typescript/game.ts'
export { loadRules } from './json-rules/load.ts'
export type { RulesGame } from './json-rules/schema.ts'
export type { Game } from './engine.ts'
export type { StandardVerb } from './standard.ts'
export type { World } from './world.ts'

function undoState({focus, pending, ...world}: Snapshot<Variables>) {
  return JSON.stringify(world)
}

function summary(results: Result[]): LineResult {
  const last = results.at(-1) ?? reply('unknown','Try a command.')
  const messages = results.flatMap(r=>r.messages)
  return {...last,results,messages,text:results.map(r=>r.text).filter(Boolean).join('\n'),
    turnsSpent:results.reduce((n,r)=>n+r.turnsSpent,0)}
}

/** A convenient host runner. Undo boundaries belong to lines, outside the action engine. */
export function createSession<S extends Variables>(game: Game<S>, options: {seed?:number; undoLimit?:number; traceActions?:boolean} = {}): Session<S> {
  const seed = options.seed ?? Math.floor(Math.random()*0x100000000)
  const history: Snapshot<S>[] = []
  let engine = new Engine(game,seed,options.traceActions)
  let parser = new Parser(engine.world)
  let currentSave = writeSave(game,engine.world.data)
  let busy = false
  function available() { if (busy) throw Error('A command is already in progress') }
  function replace(next: WorldData<S>) {
    const current = engine.world.state
    for (const key of Object.keys(current)) delete current[key]
    Object.assign(current,next.state)
    engine.world.data = {...next,state:current}
  }
  const snapshot = () => structuredClone(currentSave)
  function commit<T extends Result>(before: Snapshot<S>, result: T, remember = true): InputResult<T> {
    validate(game,engine.world.data)
    const after = writeSave(game,engine.world.data)
    const createsUndoPoint = remember && undoState(before) !== undoState(after)
    if (createsUndoPoint && options.undoLimit !== 0) {
      history.push(before)
      if (history.length > (options.undoLimit ?? 100)) history.shift()
    }
    currentSave = after
    return { ...result, createsUndoPoint }
  }
  function transaction<T extends Result>(operation:()=>T, remember = true) {
    available()
    const before = currentSave
    busy = true
    try {
      return commit(before,operation(),remember)
    } catch (error) {
      replace(readSave(game,before))
      throw error
    } finally { busy = false }
  }

  function textInput(text: string) {
    if (typeof text !== 'string') throw TypeError('Expected a command string')
    return text
  }
  function hasIds(a: Action) {
    const w = engine.world
    return (!a.target || Object.hasOwn(w.objects,a.target)) &&
      (!a.noun || (a.verb==='go' ? w.exits.some(e=>e.id===a.noun) : Object.hasOwn(w.objects,a.noun)))
  }
  // A host can supply IDs directly. Only words and aliases need interpretation.
  function dispatch(action: Action, refs?: References): Result {
    const unavailable = engine.unavailable()
    if (unavailable) return unavailable
    if (!validAction(action)) return engine.unknown('')
    const w = engine.world
    let v = w.verbs.get(action.verb) ?? parser.verb(action.verb)
    if (v?.standard && v.name==='look' && action.noun) {
      v = w.verbs.get('examine')
      if (!v || v.magic) return reply('blocked','Try a simpler command.')
    }
    if (!v) return engine.unknown(action.verb)
    if (!acceptsArguments(v,action)) return reply('blocked','Try a simpler command.')
    const request = {...action,verb:v.name}
    if (action.preposition) request.preposition = action.preposition.trim().toLowerCase()
    const resolved = !refs && hasIds(request) ? request : parser.resolve(request,refs)
    delete w.data.pending
    if (typeof resolved==='string') return reply('blocked',resolved)
    if ('choices' in resolved) {
      w.data.pending = resolved
      return {...reply('clarify',resolved.prompt),choices:structuredClone(resolved.choices)}
    }
    const result = engine.execute(resolved)
    if (resolved.noun && resolved.verb!=='go' && result.status!=='blocked') w.data.focus = resolved.noun
    return result
  }
  function* line(input: string | Action[]): Generator<string, LineResult, Action | null> {
    const unavailable = engine.unavailable()
    if (unavailable) return summary([unavailable])
    const results: Result[] = []
    const commands = typeof input === 'string' ? parser.split(input) : input
    if (typeof commands==='string') return summary([reply('unknown',commands)])
    const count = commands.length
    for (const command of commands) {
      if (typeof command !== 'string') results.push(dispatch(command))
      else {
        const answer = parser.answer(command)
        const local = answer ?? parser.parse(command)
        if (typeof local==='string') results.push(reply('unknown',local))
        else {
          const a = local?.action ?? (yield command)
          // Model proposals must name IDs. Never complete a guess such as
          // "it" from the Classic parser's local pronoun memory.
          const known = validAction(a) && (local || (engine.world.verbs.has(a.verb) && hasIds(a)))
          results.push(known && (answer || parser.permits(command,a))
            ? dispatch(a,local?.refs) : engine.unknown(command.split(/\s/)[0]))
        }
      }
      if (results.at(-1)!.status!=='ok') break
    }
    const result = summary(results)
    if (count > results.length) result.skipped = count - results.length
    return result
  }
  function run(input: string | Action[]) {
    return transaction(() => {
      const it = line(input)
      let r = it.next()
      while (!r.done) r = it.next(null)
      return r.value
    })
  }
  async function submitWithParser(text: string, interpret: Interpreter) {
    available()
    const before = currentSave
    busy = true
    try {
      const it = line(textInput(text))
      let r = it.next()
      while (!r.done) {
        let action: Action | null
        try { action = await interpret(r.value, engine.world.briefing()) }
        catch { action = null }
        r = it.next(action)
      }
      return commit(before,r.value)
    } catch (error) {
      replace(readSave(game,before))
      throw error
    } finally { busy = false }
  }
  return {
    gameId: game.id, help: game.help, format:'rules' in game ? 'json-rules' : 'typescript',
    start: options => transaction(()=>engine.start(options?.describeRoom),false),
    getPlayerView: () => engine.world.view(),
    getBriefing: () => engine.world.briefing(),
    verbs: () => engine.world.vocabulary(),
    execute: (a: Action) => transaction(()=>dispatch(a)),
    executeLine(actions) {
      if (!Array.isArray(actions)) throw TypeError('Expected an array of actions')
      for (const action of actions) {
        if (!validAction(action)) throw TypeError('Invalid structured action')
      }
      return run(actions)
    },
    submit: text => run(textInput(text)),
    submitWithParser, snapshot,
    inspectWorld: () => structuredClone(engine.world.data),
    undo() {
      available()
      const prev = history.at(-1)
      if (!prev) return reply('blocked','Nothing to undo.')
      replace(readSave(game,prev))
      history.pop()
      currentSave = prev
      return reply('ok','Undone.',engine.world.describe(),...(prev.pending ? [prev.pending.prompt] : []))
    },
    restore(data: Snapshot<S> | WorldData<S>) {
      available()
      const next = readSave(game,data)
      if ('rules' in game) {
        for (const [key,bounds] of Object.entries(game.rules.limits ?? {})) {
          const value = next.state[key]
          if (typeof value !== 'number' || value < (bounds.min ?? -Infinity) || value > (bounds.max ?? Infinity))
            throw Error('Save outside limits for '+key)
        }
      }
      const prior = currentSave
      replace(next)
      try {
        if (next.pending?.choices.some(c=>!engine.world.inScope(c.id))) throw Error('Hidden pending choice')
        currentSave = writeSave(game,next)
      } catch (error) {
        replace(readSave(game,prior))
        throw error
      }
      history.length = 0
      return reply('ok','Restored.',engine.world.describe(),...(next.pending ? [next.pending.prompt] : []))
    },
    reset() {
      available()
      const fresh = new Engine(game,seed,options.traceActions)
      const freshParser = new Parser(fresh.world)
      const result = fresh.start()
      validate(game,fresh.world.data)
      currentSave = writeSave(game,fresh.world.data)
      engine = fresh
      parser = freshParser
      history.length = 0
      return result
    }
  }
}
export type Session<S extends Variables = Variables> = GameSession<Snapshot<S>> & {
  /** Full detached world for author tests. Keep private and use snapshot() for storage. */
  inspectWorld(): WorldData<S>
  /** Legacy version 1 saves contain the complete world. */
  restore(data: Snapshot<S> | WorldData<S>): Result
}
