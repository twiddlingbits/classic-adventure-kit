import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
export { plain } from './text.ts'
import type { GameSession } from '../src/host-interface.ts'

export function host<Save>(session: GameSession<Save>, saves: string) {
  const title = session.getPlayerView().title
  function input(line: string) {
    const command = line.trim()
    if (!command) return ''
    if (/^quit$/i.test(command)) return null
    if (/^help$/i.test(command)) {
      const common = ['look','examine','inventory','take','drop','go','wait','put','open','close']
      const names = session.verbs().filter(v=>!v.magic && common.includes(v.name)).map(v=>v.name)
      return [names.join(', ').toUpperCase(), 'Join actions with THEN.',
        'SAVE [slot], RESTORE [slot], LOAD [slot], UNDO, RESTART, QUIT.'].filter(Boolean).join('\n')
    }
    if (/^undo$/i.test(command)) return session.undo().text
    if (/^restart$/i.test(command)) return display(session.reset().text)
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
    return display(session.start({describeRoom: !panels}).text)
  }
  return { title, input, view:() => session.getPlayerView(), start }
}
export type Host = ReturnType<typeof host>
