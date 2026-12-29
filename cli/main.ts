#!/usr/bin/env node
import { pathToFileURL } from 'node:url'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { createSession } from '../src/index.ts'
import { host, plain } from './host.ts'
import { playPlain } from './plain.ts'
import { playAnsi } from './ansi.ts'
import { runTests } from './walkthrough.ts'

const usage = 'cak play <game.ts> [--plain | --ansi] [--saves <folder>]\ncak test <game.ts> [file-or-folder]\nShortcuts: cak p for play, cak t for test.'
async function main() {
  const [command,path,...args] = process.argv.slice(2)
  const operation = command==='p' ? 'play' : command==='t' ? 'test' : command
  if (!operation || operation==='--help') return console.log(usage)
  if (!path || !['play','test'].includes(operation)) throw Error(usage)
  const entry = resolve(path)
  const {default:adventure} = await import(pathToFileURL(entry).href)
  if (operation==='test') {
    if (args.length>1) throw Error(usage)
    return runTests(adventure,args[0] ?? join(dirname(entry),'tests'))
  }
  const slot = args.indexOf('--saves')
  let saves = join(homedir(),'.classic-adventure-kit','saves')
  if (slot>=0) {
    if (!args[slot+1] || args[slot+1].startsWith('--')) throw Error(usage)
    saves=resolve(args[slot+1])
    args.splice(slot,2)
  }
  if (args.length>1 || (args.length && !['--plain','--ansi'].includes(args[0]))) throw Error(usage)
  const game=host(createSession(adventure),saves)
  if (args.includes('--ansi') && process.stdin.isTTY && process.stdout.isTTY && (process.env.TERM!=='dumb' || process.platform==='win32' || process.env.WT_SESSION))
    playAnsi(game)
  else await playPlain(game)
}
main().catch(error=>{ console.error(plain(String(error))); process.exitCode=1 })

