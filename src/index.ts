import type { GameSession, InputResult } from './host-interface.ts'
import type { Action, Question, LineResult, Result, Snapshot, Variables, WorldData } from './types.ts'
import { Engine, reply, type Game } from './engine.ts'
import { version } from './version.ts'
import { validateVocabulary } from './parser.ts'
export { createParser, permitsAction, publicBriefing } from './parser.ts'
export { runCommand, runParsed } from './commands.ts'
import { validAction } from './action.ts'
import { readSave, validate, writeSave } from './snapshot.ts'
export * from './types.ts'
export { formatPart, formatReply } from './format.ts'
export { panelEntry, type PanelEntry } from './presentation.ts'
export { defineGame } from './typescript/game.ts'
export { loadRules } from './json-rules/load.ts'
export type { RulesGame } from './json-rules/schema.ts'
export type { Game } from './engine.ts'
export type { StandardVerb } from './standard.ts'
export type { World } from './world.ts'

/** Identify the installed engine without loading a game. */
export function aboutEngine() {
  return {type:'classic' as const, version}
}

function undoState({focus, pending, ...world}: Snapshot<Variables>) {
  return JSON.stringify(world)
}

function summary(results: Result[]): LineResult {
  const last = results.at(-1) ?? reply('unknown','Try a command.')
  return {...last,results,parts:results.flatMap(r=>r.parts),
    turnsSpent:results.reduce((n,r)=>n+r.turnsSpent,0)}
}

/** A convenient host runner. Undo boundaries belong to lines, outside the action engine. */
export function createSession<S extends Variables>(game: Game<S>, options: {seed?:number; undoLimit?:number; traceActions?:boolean} = {}): Session<S> {
  const seed = options.seed ?? Math.floor(Math.random()*0x100000000)
  const history: Snapshot<S>[] = []
  let engine = new Engine(game,seed,options.traceActions)
  validateVocabulary(engine.world.vocabulary(),game)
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

  function dispatch(action: Action): Result {
    const w = engine.world
    const unavailable = engine.unavailable()
    if (unavailable) return unavailable
    delete w.data.pending
    const result = engine.execute(action)
    if (action?.noun && action.verb!=='go' && result.status!=='blocked' && result.status!=='unknown'
        && Object.hasOwn(w.objects,action.noun)) w.data.focus = action.noun
    return result
  }
  function line(actions: Action[]) {
    const unavailable = engine.unavailable()
    if (unavailable) return summary([unavailable])
    const results: Result[] = []
    for (const action of actions) {
      const result = dispatch(action)
      results.push(result)
      if (result.status!=='ok') break
    }
    const result = summary(results)
    if (actions.length > results.length) result.skipped = actions.length - results.length
    return result
  }
  return {
    gameId: game.id, help: game.help, format:'rules' in game ? 'json-rules' : 'typescript',
    start: () => transaction(()=>engine.start(),false),
    getPlayerView: () => engine.world.view(),
    getParserContext: () => engine.world.parserContext(),
    rememberClarification(question: Question | undefined) {
      transaction(()=>{
        if (!question) {
          delete engine.world.data.pending
          return reply('ok')
        }
        if (question.choices.some(c=>!engine.world.inScope(c.id))) throw Error('Hidden pending choice')
        engine.world.data.pending = structuredClone(question)
        return reply('clarify')
      },false)
    },
    unknown: verb => transaction(()=>engine.unknown(verb),false),
    execute: (a: Action) => transaction(()=>dispatch(a)),
    executeLine(actions) {
      if (!Array.isArray(actions)) throw TypeError('Expected an array of actions')
      for (const action of actions) {
        if (!validAction(action)) throw TypeError('Invalid structured action')
      }
      return transaction(()=>line(actions))
    },
    snapshot,
    inspectWorld: () => structuredClone(engine.world.data),
    undo() {
      available()
      const prev = history.at(-1)
      if (!prev) return reply('blocked')
      replace(readSave(game,prev))
      history.pop()
      currentSave = prev
      return reply('ok')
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
      return reply('ok')
    },
    reset() {
      available()
      const fresh = new Engine(game,seed,options.traceActions)
      validateVocabulary(fresh.world.vocabulary(),game)
      const result = fresh.start()
      validate(game,fresh.world.data)
      currentSave = writeSave(game,fresh.world.data)
      engine = fresh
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
