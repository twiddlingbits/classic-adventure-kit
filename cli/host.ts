import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
export { plain } from './text.ts'
import type { GameSession, LineResult, Result } from '../src/host-interface.ts'
import { runCommand } from '../src/commands.ts'
import { reply } from '../src/engine.ts'
import { panelEntry, type PanelEntry } from '../src/presentation.ts'
import type { PlaytestRecorder } from './playtest.ts'

export function host<Save>(session: GameSession<Save>, saves: string, record?: PlaytestRecorder) {
  const title = session.getPlayerView().title
  function acknowledge(result: Result, text: string) {
    if (result.status==='blocked') return reply('blocked','Nothing to undo.')
    const {location,visibleObjects,exits} = session.getPlayerView()
    return reply('ok',text,{type:'location',source:'automatic',location:{...location,visibleObjects,exits}})
  }
  function run(command: string): Result | LineResult | string | null {
    if (/^quit$/i.test(command)) return null
    if (/^help$/i.test(command)) {
      const common = ['look','examine','inventory','take','drop','go','wait','put','open','close']
      const names = session.getParserContext().verbs.filter(v=>!v.magic && common.includes(v.name)).map(v=>v.name)
      return [names.join(', ').toUpperCase(), session.help, 'Enter one command per line.',
        'SAVE [slot], RESTORE [slot], LOAD [slot], UNDO, RESTART, QUIT.',
        record ? '/note <comment> adds a player note to the playtest log.' : ''].filter(Boolean).join('\n')
    }
    if (/^undo$/i.test(command)) return acknowledge(session.undo(), 'Undone.')
    if (/^restart$/i.test(command)) return session.reset()
    const control = /^(save|restore|load)(?:\s+(.+))?$/i.exec(command)
    if (control) {
      const slot = control[2] ?? 'default'
      if (!/^[a-z0-9_-]{1,40}$/i.test(slot)) return 'Use a short slot name with letters, digits, underscores or dashes.'
      const directory = join(saves,session.format==='json-rules'?'json-rules':'',Buffer.from(session.gameId).toString('hex'))
      const file = join(directory,'slot-'+slot.toLowerCase()+'.json')
      if (control[1].toLowerCase()==='save') {
        mkdirSync(directory,{recursive:true})
        const temporary = file+'.'+process.pid+'.tmp'
        writeFileSync(temporary,JSON.stringify(session.snapshot()),{mode:0o600})
        renameSync(temporary,file)
        return 'Saved.'
      }
      return acknowledge(session.restore(JSON.parse(readFileSync(file,'utf8'))), 'Restored.')
    }
    return runCommand(session,command)
  }
  function display(text:string) {
    if (session.getPlayerView().outcome) {
      const {outcome,score} = session.getPlayerView()
      return [text,outcome?.toUpperCase(),score===undefined ? '' : 'Score '+score,
        'UNDO, RESTORE, RESTART or QUIT.'].filter(Boolean).join('\n')
    }
    return text
  }
  function input(line: string): PanelEntry | null {
    const command = line.trim()
    if (!command) return {text:''}
    // Comments belong to the transcript, even when a question or ending is on screen.
    const note = /^\/note(?:\s+([\s\S]+))?$/i.exec(command)
    if (note) {
      if (!record) return {text:'Logging is off. Start a playtest with --log to record notes.'}
      if (!note[1]) return {text:'Use /note followed by your comment.'}
      return {text:record({note:note[1]}) ? 'Note recorded.' : 'Could not record the note.'}
    }
    try {
      const reply = run(command)
      const result = typeof reply==='object' && reply!==null ? reply : undefined
      const view = session.getPlayerView()
      if (!result) {
        const text = typeof reply==='string' ? reply : null
        record?.({line,text,view})
        return text===null ? null : {text}
      }
      const entry = panelEntry(result,view.location)
      if (view.question && result.status==='ok' && /^(undo|restore|load)\b/i.test(command)) {
        entry.withoutPrompt = entry.text
        entry.text += '\n\n'+view.question.prompt
        if (entry.besideScene) {
          entry.besideScene.withoutPrompt = entry.besideScene.text
          entry.besideScene.text += '\n\n'+view.question.prompt
        }
      }
      // When a scene panel shows all of a command’s reply, leave its destination in the story.
      if ('results' in result && entry.besideScene?.text==='') entry.besideScene.text = view.location.name
      if (view.screen!=='play' && !/^undo$/i.test(command)) entry.text = display(entry.text)
      record?.({line,text:entry.text,result,view})
      return view.screen==='play' ? entry : {text:entry.text}
    } catch (error) {
      record?.({line, text:'Command failed.', error:true, view:session.getPlayerView()})
      throw error
    }
  }
  function start(): PanelEntry {
    const result = session.start()
    const view = session.getPlayerView()
    const entry = panelEntry(result,view.location)
    const text = display(entry.text)
    record?.({text, result, view})
    return view.screen==='play' ? entry : {text}
  }
  return { title, input, view:() => session.getPlayerView(), start }
}
export type Host = ReturnType<typeof host>
