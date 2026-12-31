import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { loadRules } from '../src/index.ts'
import { createSession } from '../src/runtime.ts'
import { host, plain } from './host.ts'
import { playPlain } from './plain.ts'
import { supportsAnsi } from './terminal.ts'
import { playAnsi } from './ansi.ts'
import { openPlaytestLog } from './playtest.ts'

export async function load(entry:string) {
  if (entry.endsWith('.json')) return loadRules(JSON.parse(readFileSync(entry,'utf8')))
  if (!/\.(m?[jt]s)$/.test(entry)) throw Error('Choose a JSON file or a trusted TypeScript or JavaScript module.')
  return (await import(pathToFileURL(entry).href)).default
}

export const playerHome = join(homedir(),'.classic-adventure-kit')

export async function runTerminal(entry: string, {mode, saves, log, home=playerHome}: {
  mode?: string, saves?: string, log?: string, home?: string
}) {
  const adventure = await load(entry)
  const terminal = mode==='--ansi' && supportsAnsi() ? 'ansi' : 'plain'
  const session = createSession(adventure,{traceActions:log!==undefined})
  const record = log===undefined ? undefined :
    openPlaytestLog(log || join(home,'playtests',session.gameId+'-'+Date.now()+'-'+process.pid+'.log'),
      session,terminal)
  const game = host(session,saves ?? join(home,'saves'),record,terminal)
  if (terminal==='ansi') await playAnsi(game)
  else {
    console.log(game.titleCredit+'\n')
    await playPlain(game)
  }
}
