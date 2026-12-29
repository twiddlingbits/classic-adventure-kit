import { createInterface } from 'node:readline'
import type { Host } from './host.ts'
import { plain, widthOf, wrap } from './text.ts'

export async function playPlain(game: Host) {
  const lines = createInterface({input:process.stdin, terminal:false, crlfDelay:Infinity})
  const terminal = process.stdout.isTTY
  function print(text:string) {
    const width=Math.min(88,process.stdout.columns-1)
    process.stdout.write((terminal ? wrap(text,width).join('\n')+'\n' : plain(text))+'\n')
  }
  if (terminal) print(game.title+'\n'+'─'.repeat(Math.min(88,widthOf(game.title))))
  else print(game.title)
  print(game.start())
  process.stdout.write('> ')
  for await (const line of lines) {
    try {
      const text = game.input(line)
      if (text===null) {
        lines.close()
        process.stdin.pause()
        break
      }
      if (text) print(text)
    } catch (error) {
      console.error(plain(String(error)))
      process.exitCode = 1
    }
    process.stdout.write('> ')
  }
  process.stdout.write('\n')
}

