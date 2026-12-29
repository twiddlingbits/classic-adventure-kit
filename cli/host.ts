import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
export { plain } from './text.ts'
import type { Session } from '../src/index.ts'

export function host(session: Session, saves: string) {
  const title = session.getPlayerView().title
  function input(line: string) {
    const command = line.trim()
    if (!command) return ''
    if (/^quit$/i.test(command)) return null
    if (/^help$/i.test(command)) return 'LOOK, EXAMINE, INVENTORY, TAKE, DROP, GO, WAIT. Try directions or join actions with THEN.\nSAVE [slot], RESTORE [slot], LOAD [slot], UNDO, RESTART, QUIT.'
    if (/^undo$/i.test(command)) return session.undo().text
    if (/^restart$/i.test(command)) return session.reset().text
    const control = /^(save|restore|load)(?:\s+(.+))?$/i.exec(command)
    if (control) {
      const slot = control[2] ?? 'default'
      if (!/^[a-z0-9_-]{1,40}$/i.test(slot)) return 'Use a short slot name with letters, digits, underscores or dashes.'
      const snapshot = session.snapshot()
      const directory = join(saves,Buffer.from(snapshot.game).toString('hex'))
      const file = join(directory,'slot-'+slot.toLowerCase()+'.json')
      if (control[1].toLowerCase()==='save') {
        mkdirSync(directory,{recursive:true})
        const temporary = file+'.'+process.pid+'.tmp'
        writeFileSync(temporary,JSON.stringify(snapshot),{mode:0o600})
        renameSync(temporary,file)
        return 'Saved.'
      }
      return display(session.restore(JSON.parse(readFileSync(file,'utf8'))).text)
    }
    return display(session.submit(command).text)
  }
  function display(text:string) {
    if (session.getPlayerView().outcome) {
      const {outcome,score} = session.getPlayerView()
      return [text,outcome?.toUpperCase(),score===undefined ? '' : 'Score '+score,
        'UNDO, RESTART or QUIT.'].filter(Boolean).join('\n')
    }
    return text
  }
  function start(panels=false) {
    const result=session.start()
    if (panels && !result.outcome) return result.messages.slice(0,-1).join('\n')
    return result.text
  }
  return { title, input, view:session.getPlayerView, start }
}
export type Host = ReturnType<typeof host>

