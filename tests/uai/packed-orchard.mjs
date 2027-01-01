import { execFileSync } from 'node:child_process'
import { cp, mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { openGame } from 'universal-adventure-interface/node'

// Build in a fresh consumer. Only the author imports and compiles TypeScript.
export async function installOrchard(project) {
  const source = join(project,'author')
  await mkdir(source)
  const npm = (cwd,...args)=>execFileSync(process.execPath,[process.env.npm_execpath,...args,
    '--offline','--ignore-scripts','--no-audit','--no-fund'],{cwd,encoding:'utf8',windowsHide:true})
  function pack(dir) {
    const [archive] = JSON.parse(npm(dir,'pack','--json','--pack-destination',project))
    return join(project,archive.filename)
  }
  await writeFile(join(project,'package.json'),'{"private":true}')
  npm(project,'install',pack(process.cwd()))
  const kit = join(project,'node_modules','classic-adventure-kit')
  const engine = 'orchard-demo/engine'
  const json = 'classic-adventure-kit/engine'
  await writeFile(join(source,'package.json'),JSON.stringify({
    name:'orchard-demo',version:'1.0.0',type:'module',
    exports:{'./engine':'./engine.js'},files:['engine.js','dist','adventure.cak.json','json.json','typescript.json'],
    peerDependencies:{'classic-adventure-kit':'*'},uai:{listings:{rules:'./json.json',code:'./typescript.json'}}
  }))
  const common = {id:'orchard',title:'The Orchard',updated:'2026-12-31',requires:[]}
  await cp(join(kit,'examples/orchard/adventure.cak.json'),join(source,'adventure.cak.json'))
  await writeFile(join(source,'json.json'),JSON.stringify({
    ...common,engine:json,edition:'json',entry:'adventure.cak.json'
  }))
  await writeFile(join(source,'typescript.json'),JSON.stringify({
    ...common,engine,edition:'typescript',entry:'dist/game.cak.js'
  }))
  // The author builds this fixed, reviewed module before packing it.
  await cp(join(kit,'examples/orchard/game.cak.ts'),join(source,'game.cak.ts'))
  execFileSync(process.execPath,[resolve('node_modules/typescript/bin/tsc'),'--ignoreConfig',
    'game.cak.ts','--module','nodenext','--target','es2023','--outDir','dist'],{cwd:source,windowsHide:true})
  await writeFile(join(source,'engine.js'),[
    "import game from './dist/game.cak.js'",
    "import { bindAdventure } from 'classic-adventure-kit/engine'",
    "export const engine = bindAdventure(game,{id:'orchard-demo/engine',entry:'dist/game.cak.js',build:'1.0.0'})"
  ].join('\n'))
  npm(project,'install',pack(source))
  return {
    engine,json,
    factories:{
      json:()=>openGame('orchard-demo',{project,game:'rules',approvedEngines:[json]}),
      typescript:()=>openGame('orchard-demo',{project,game:'code',approvedEngines:[engine]})
    }
  }
}
