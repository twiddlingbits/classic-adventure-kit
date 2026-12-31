import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
export { plain } from './text.ts'
import type { GameSession, LineResult, LocationView, PlayerView, ReplyPart, Result } from '../src/host-interface.ts'
import { runCommand } from '../src/commands.ts'
import { reply } from '../src/engine.ts'
import { formatReply } from '../src/format.ts'
import { panelEntry, type PanelEntry } from '../src/presentation.ts'
import type { PlaytestRecorder } from './playtest.ts'
import type { TerminalMode } from './terminal.ts'

function room({location,visibleObjects,exits}: PlayerView): ReplyPart {
  return {type:'location',source:'automatic',location:{...location,visibleObjects,exits}}
}

export function host<Save>(session: GameSession<Save>, saves: string, record?: PlaytestRecorder, mode: TerminalMode = 'ansi') {
  const title = session.getPlayerView().title
  const credit = 'Made with Classic Adventure Kit'
  // The ANSI title has space below the art. Keep the credit out of story replies.
  let titleRows = [credit,'']
  function picture(_width: number, height: number) {
    return titleRows.slice(0,height)
  }
  function acknowledge(result: Result, text: string) {
    if (result.status==='blocked') return reply('blocked','Nothing to undo.')
    return reply('ok',text,room(session.getPlayerView()))
  }
  function display(result: Result, view: PlayerView, before?: LocationView): PanelEntry {
    if (mode!=='plain') return panelEntry(result,view.location)
    const parts = [...result.parts]
    // A timed LOOK can describe the room before an event changes it.
    const {id,description} = view.location
    let current = parts.findLastIndex(p=>p.type==='location' && p.location.id===id && p.location.description===description)
    if (before && 'results' in result && before.id===id && before.description!==description && current<0) {
      current = parts.length
      parts.push(room(view))
    }
    const headed = parts.flatMap<ReplyPart>((part,index)=>{
      if (part.type!=='location') return [part]
      // Keep the final scene, but stop advertising objects and exits once play ends.
      const closing = view.outcome && index===current && part.source==='automatic'
      return [{type:'text',text:'** '+part.location.name+' **'},
        closing ? {type:'text',text:part.location.description} : part]
    })
    return {text:formatReply(headed)}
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
  function addEnding(entry: PanelEntry, {outcome,score}: PlayerView) {
    if (!outcome) return
    const ending = [outcome.toUpperCase(),score===undefined ? '' : 'Score '+score,
      'UNDO, RESTORE, RESTART or QUIT.'].filter(Boolean).join('\n')
    for (const body of [entry,entry.besideScene]) {
      if (body) body.text = [body.text,ending].filter(Boolean).join('\n')
    }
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
      const before = mode==='plain' ? session.getPlayerView().location : undefined
      const reply = run(command)
      const result = typeof reply==='object' && reply!==null ? reply : undefined
      const view = session.getPlayerView()
      if (!result) {
        const text = typeof reply==='string' ? reply : null
        record?.({line,text,view})
        return text===null ? null : {text}
      }
      const entry = display(result,view,before)
      if (view.question && result.status==='ok' && /^(undo|restore|load)\b/i.test(command)) {
        entry.withoutPrompt = entry.text
        entry.text += '\n\n'+view.question.prompt
        if (entry.besideScene) {
          entry.besideScene.withoutPrompt = entry.besideScene.text
          entry.besideScene.text += '\n\n'+view.question.prompt
        }
      }
      // When a scene panel shows all of a command’s reply, leave its destination in the story.
      if (entry.besideScene?.text==='') entry.besideScene.text = entry.besideScene.location.name
      if (!/^undo$/i.test(command)) addEnding(entry,view)
      record?.({line,text:entry.text,result,view})
      return entry
    } catch (error) {
      record?.({line, text:'Command failed.', error:true, view:session.getPlayerView()})
      throw error
    }
  }
  function start(): PanelEntry {
    titleRows = []
    const result = session.start()
    const view = session.getPlayerView()
    const entry = display(result,view)
    addEnding(entry,view)
    record?.({text:entry.text, result, view})
    return entry
  }
  return { title, credit, picture, input, view:() => session.getPlayerView(), start }
}
export type Host = ReturnType<typeof host>
