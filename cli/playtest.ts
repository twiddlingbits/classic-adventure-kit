import { closeSync, mkdirSync, openSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import type { ExitView, Choice, GameSession, LineResult, PlayerView, Result } from '../src/host-interface.ts'
import { plain } from './text.ts'

type Entry = {
  line?: string
  text: string | null
  result?: Result | LineResult
  view: PlayerView
  error?: boolean
}
export type PlaytestRecorder = (entry: Entry | {note:string}) => boolean

const single = (value:string) => plain(value).replace(/[\n\u2028\u2029]/g,' ')
const list = (items:(Choice | ExitView)[]) => items.map(o=>('name' in o ? o.name : o.label)+' ['+o.id+']').join(', ') || 'none'

// Keep one readable account of the public scene, including changes after Undo.
function context(view:PlayerView) {
  return {
    Description: view.location.description,
    Here: list(view.visibleObjects),
    Exits: list(view.exits),
    Carrying: list(view.inventory),
    Inside: view.carriedContents.map(o=>o.name+' in '+o.containerId).join(', ') || 'none',
    Objective: view.objective,
    Score: view.score,
    Outcome: view.outcome
  }
}

export function playtestRecorder(write:(text:string)=>void): PlaytestRecorder {
  let previous: ReturnType<typeof context> | undefined
  let number = 0
  let failed = false
  return entry => {
    if (failed) return false
    try {
      const time = new Date().toISOString()
      if ('note' in entry) {
        const anchor = number ? '#'+number : 'Opening'
        write('  Player note | '+anchor+' | '+time+' | '+single(entry.note)+'\n')
        return true
      }
      const {line,text,result,view,error} = entry
      const label = line===undefined ? 'Opening' : '#'+(++number)
      const rows = ['', [label, time, 'Turn '+view.turn,
        single(view.location.name)+' ['+view.location.id+']'].join(' | ')]
      if (line!==undefined) rows.push('> '+single(line))
      if (error) rows.push('  [error]')
      else if (!result) rows.push('  [control]')
      else {
        const parts = 'results' in result && result.results.length ? result.results : [result]
        for (const part of parts) {
          const action = part.action ? ' '+single(JSON.stringify(part.action)) : ''
          rows.push('  ['+part.status+' +'+part.turnsSpent+']'+action)
        }
      }
      if (text) rows.push(...plain(text).split(/[\n\u2028\u2029]/).map(s=>'  | '+s))
      if (view.question) rows.push('  Choices: '+single(list(view.question.choices)))
      const next = context(view)
      for (const key of Object.keys(next) as (keyof typeof next)[]) {
        if (next[key]!==previous?.[key])
          rows.push('  '+key+': '+single(String(next[key] ?? 'none')))
      }
      write(rows.join('\n')+'\n')
      previous = next
      return true
    } catch {
      // The command has already run. Never hide its reply or ask the player to repeat it.
      failed = true
      console.error('Playtest logging stopped. Could not write the log. Play can continue.')
      return false
    }
  }
}

export function openPlaytestLog(file:string, session:GameSession<unknown>, mode:'plain'|'ansi') {
  mkdirSync(dirname(file),{recursive:true,mode:0o700})
  const fd = openSync(file,'wx',0o600)
  // ANSI consumes input via events after playAnsi returns. Keep this file open for the CLI lifetime.
  process.once('exit',()=>closeSync(fd))
  const write = (text:string) => writeFileSync(fd,text)
  write('Playtest | '+single(session.getPlayerView().title)+' | '+session.gameId+' | '+session.format+' | '+mode+'\n')
  console.error('Recording playtest commands and replies in '+single(file))
  return playtestRecorder(write)
}
