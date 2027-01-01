#!/usr/bin/env node
import { statSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { load, runTerminal } from './runner.ts'
import { aboutEngine, createSession } from '../src/runtime.ts'
import { createProject, root } from './create.ts'
import { plain } from './host.ts'
import { runTests } from './walkthrough.ts'

const usage = `Classic Adventure Kit
  cak create <folder>
  cak guide
  cak check [game] [--typescript | --json | --both]
  cak test [game] [walkthrough-file-or-folder] [--typescript | --json | --both]
  cak play [game] [--typescript | --json] [--plain | --ansi] [--saves <folder>] [--log [file.log]]
  cak --help
  cak --version

Choose a game file or folder. The current folder is the default.
Folders use adventure.cak.json. Select --typescript for a trusted game.cak.ts.
Only run code you trust, including when checking or testing both editions.
Use check to open a fresh session and test to run walkthroughs.
Use cak p for play or cak t for test.`

function gameFiles(path: string, format?: string) {
  const entry = resolve(path)
  if (!statSync(entry).isDirectory()) {
    if (format==='--both') throw Error('Choose a game folder for --both.')
    if (format && (format==='--json') !== entry.endsWith('.json'))
      throw Error('The game file does not match '+format+'.')
    return [entry]
  }
  const ts = join(entry,'game.cak.ts')
  const json = join(entry,'adventure.cak.json')
  const file = (name: string) => statSync(name,{throwIfNoEntry:false})?.isFile()
  if (!format) {
    if (file(json)) return [json]
    throw Error('Expected adventure.cak.json in '+entry+'. Use --typescript to run a trusted game.cak.ts.')
  }
  const selected = format==='--both' ? [ts,json] : [format==='--json' ? json : ts]
  for (const name of selected) if (!file(name)) throw Error('Missing game file '+name)
  return selected
}

function options(operation: string, args: string[]) {
  const paths: string[] = []
  let format: string | undefined
  let saves: string | undefined
  let log: string | undefined
  let mode: string | undefined
  while (args.length) {
    const option = args.shift()!
    if (option && !option.startsWith('-')) paths.push(option)
    else if ((option==='--json' || option==='--typescript' || option==='--both') && !format) format=option
    else if (operation!=='play') throw Error(usage)
    else if (option==='--saves' && !saves && args[0] && !args[0].startsWith('-')) saves = resolve(args.shift()!)
    else if (option==='--log' && log===undefined)
      log = args[0] && !args[0].startsWith('-') ? resolve(args.shift()!) : ''
    else if ((option==='--plain' || option==='--ansi') && !mode) mode=option
    else throw Error(usage)
  }
  if (paths.length>(operation==='test' ? 2 : 1) || (operation==='play' && format==='--both')) throw Error(usage)
  if (log && !log.endsWith('.log')) throw Error('Choose a new .log file for the playtest.')
  return {entries:gameFiles(paths[0] ?? '.',format), walkthrough:paths[1], mode, saves, log}
}

async function main() {
  const [command,...args] = process.argv.slice(2)
  const operation = command==='p' ? 'play' : command==='t' ? 'test' : command
  if (!operation || operation==='--help' || operation==='help') return console.log(usage)
  if (operation==='--version' && !args.length) return console.log(aboutEngine().version)
  if (operation==='guide' && !args.length) return console.log(join(root,'docs','authoring.md'))
  if (operation==='create' && args.length===1 && args[0] && !args[0].startsWith('-')) return createProject(resolve(args[0]))
  if (!['play','test','check'].includes(operation)) throw Error(usage)

  const {entries,walkthrough,mode,saves,log} = options(operation,args)
  if (operation==='check') {
    for (const entry of entries) {
      createSession(await load(entry)).start()
      console.log('Opened',plain(entry))
    }
    return
  }
  if (operation==='test') {
    const suite = walkthrough ?? join(dirname(entries[0]),'tests')
    const target = statSync(suite,{throwIfNoEntry:false})
    if (!target?.isDirectory() && !target?.isFile()) throw Error('Expected a walkthrough file or folder at '+suite)
    for (const entry of entries) {
      if (entries.length>1) console.log(basename(entry))
      runTests(await load(entry),suite)
    }
    return
  }
  await runTerminal(entries[0],{mode,saves,log})
}
main().catch(error=>{ console.error(plain(String(error))); process.exitCode=1 })
