import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
export { plain } from './text.ts'
import type { GameSession, LineResult, Result } from '../src/host-interface.ts'
import type { PlaytestRecorder } from './playtest.ts'

export function host<Save>(session: GameSession<Save>, saves: string, record?: PlaytestRecorder) {
  const title = session.getPlayerView().title
  function run(command: string): Result | LineResult | string | null {
    if (/^quit$/i.test(command)) return null
    if (/^help$/i.test(command)) {
      const common = ['look','examine','inventory','take','drop','go','wait','put','open','close']
      const names = session.verbs().filter(v=>!v.magic && common.includes(v.name)).map(v=>v.name)
      return [names.join(', ').toUpperCase(), session.help, 'Join actions with THEN.',
        'SAVE [slot], RESTORE [slot], LOAD [slot], UNDO, RESTART, QUIT.',
        record ? '/note <comment> adds a player note to the playtest log.' : ''].filter(Boolean).join('\n')
    }
    if (/^undo$/i.test(command)) return session.undo()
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
      return session.restore(JSON.parse(readFileSync(file,'utf8')))
    }
    return session.submit(command)
  }
  function display(text:string) {
    if (session.getPlayerView().outcome) {
      const {outcome,score} = session.getPlayerView()
      return [text,outcome?.toUpperCase(),score===undefined ? '' : 'Score '+score,
        'UNDO, RESTORE, RESTART or QUIT.'].filter(Boolean).join('\n')
    }
    return text
  }
  function input(line: string) {
    const command = line.trim()
    if (!command) return ''
    // Comments belong to the transcript, even when a question or ending is on screen.
    const note = /^\/note(?:\s+([\s\S]+))?$/i.exec(command)
    if (note) {
      if (!record) return 'Logging is off. Start a playtest with --log to record notes.'
      if (!note[1]) return 'Use /note followed by your comment.'
      return record({note:note[1]}) ? 'Note recorded.' : 'Could not record the note.'
    }
    try {
      const reply = run(command)
      const result = typeof reply==='object' && reply!==null ? reply : undefined
      const skipped = result && 'skipped' in result ? result.skipped : 0
      const notice = skipped ? '\nStopped here. Skipped '+skipped+(skipped===1?' action.':' actions.') : ''
      const text = typeof reply==='string' || reply===null ? reply :
        /^undo$/i.test(command) ? reply.text : display(reply.text + notice)
      record?.({line, text, result, view:session.getPlayerView()})
      return text
    } catch (error) {
      record?.({line, text:'Command failed.', error:true, view:session.getPlayerView()})
      throw error
    }
  }
  function start(panels=false) {
    const result = session.start({describeRoom: !panels})
    const text = display(result.text)
    record?.({text, result, view:session.getPlayerView()})
    return text
  }
  return { title, input, view:() => session.getPlayerView(), start }
}
export type Host = ReturnType<typeof host>
