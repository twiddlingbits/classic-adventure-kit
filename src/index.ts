import type { GameSession, InputResult } from './host-interface.ts'
import type { Action, Interpreter, LineResult, Result, Snapshot, Variables, WorldData } from './types.ts'
import { Engine, reply, type Game } from './engine.ts'
import { validAction } from './action.ts'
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
  function* line(input: string | Action[]): Generator<string, LineResult, Action | null> {
    const unavailable = engine.unavailable()
    if (unavailable) return summary([unavailable])
    const results: Result[] = []
    const commands = typeof input === 'string' ? engine.parser.split(input) : input
    if (typeof commands==='string') return summary([reply('unknown',commands)])
    let count = commands.length
    for (const command of commands) {
      if (typeof command !== 'string') results.push(engine.execute(command))
      else {
        const answer = engine.parser.answer(command)
        const local = answer ?? engine.parser.parse(command)
        if (typeof local==='string') results.push(reply('unknown',local))
        else {
          const steps = local ? [local.action,...local.following ?? []] : [yield command]
          count += steps.length - 1
          // Keep the original input and phrase references for every step. Resolve
          // each against the world the preceding action actually left behind.
          for (const a of steps) {
            const step = validAction(a) && (answer || engine.parser.permits(command,a))
              ? engine.execute(a,local?.refs) : engine.unknown(command.split(/\s/)[0])
            results.push(step)
            if (step.status!=='ok') break
          }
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
    execute: (a: Action) => transaction(()=>engine.execute(a)),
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
