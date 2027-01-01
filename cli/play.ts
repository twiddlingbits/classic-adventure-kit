import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { playerHome, runTerminal } from './runner.ts'
import { plain } from './text.ts'

/** Launch a packaged game from a bin beside its package.json. */
export async function play(launcher: string, entry = 'adventure.cak.json') {
  try {
    const dir = dirname(fileURLToPath(launcher))
    const {name} = JSON.parse(readFileSync(join(dir,'package.json'),'utf8'))
    if (typeof name!=='string' || !/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/.test(name))
      throw Error('Use a lowercase npm package name in package.json.')
    const flag = {type:'boolean'} as const
    const {values} = parseArgs({options:{plain:flag,ansi:flag,log:flag,help:flag}})
    if (values.help) return console.log(`npx ${name} [--ansi | --plain] [--log]`)
    if (values.plain && values.ansi) throw Error('Choose either --plain or --ansi.')
    await runTerminal(resolve(dir,entry),{
      home:join(playerHome,'games',name),
      mode:values.plain ? '--plain' : '--ansi',
      log:values.log ? '' : undefined
    })
  } catch (error) {
    console.error(plain(String(error)))
    process.exitCode=1
  }
}
