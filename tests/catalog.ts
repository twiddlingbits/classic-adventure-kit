// Run only with a reviewed catalog. TypeScript games have the caller's permissions.
import { execFileSync } from 'node:child_process'
import { copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { editions, hollowId, loadGame } from './games.ts'

function files(dir: string, pattern: RegExp) {
  if (!lstatSync(dir).isDirectory()) throw Error('Expected a directory: '+dir)
  return readdirSync(dir).filter(name => pattern.test(name)).map(name => {
    if (!lstatSync(join(dir,name)).isFile()) throw Error('Expected a regular file: '+join(dir,name))
    return name
  })
}

// Stage only the game and its tests. The kit's package self-reference resolves to
// this build even when the catalog has an older kit installed in node_modules.
export function stageCatalog(catalog: string, stage: string) {
  const manifest = join(catalog,'package.json')
  if (!lstatSync(manifest,{throwIfNoEntry:false})?.isFile())
    throw Error('Missing '+manifest+'. Set AI_ADVENTURE_CATALOG to a reviewed lantern-games checkout.')
  const listings = JSON.parse(readFileSync(manifest,'utf8')).uai?.listings
  if (!listings || typeof listings!=='object' || Array.isArray(listings))
    throw Error('Expected Classic selectors in package.json uai.listings')
  const classic = Object.keys(listings).filter(key=>key.endsWith('-classic'))
  if (!classic.length) throw Error('No Classic games in '+manifest)
  return classic.map(name => {
    if (!/^[a-z][a-z0-9-]*-classic$/.test(name) || listings[name]!=='./'+name+'/listing.json')
      throw Error('Invalid Classic selector: '+name)
    const source = join(catalog,name)
    const dir = stage+'/'+name
    // Published listings select data only. In this reviewed checkout the paired
    // TypeScript source and its sibling helpers are for the regression runner.
    const sources = files(source,/^(?:adventure\.cak\.json|game\.cak\.ts|[a-z][a-z0-9-]*\.ts)$/)
    const path = join(source,'listing.json')
    if (!lstatSync(path,{throwIfNoEntry:false})?.isFile()) throw Error('Missing Classic listing: '+name)
    const listing = JSON.parse(readFileSync(path,'utf8'))
    if (listing.id+'-classic'!==name || listing.edition!=='classic' || listing.engine!=='classic-adventure-kit/engine' ||
        listing.entry!=='adventure.cak.json' || !sources.includes(listing.entry))
      throw Error('Invalid Classic edition: '+name)
    const tests = files(join(source,'tests'),/\.json$/)
    if (!tests.length) throw Error(name+' has no walkthroughs')
    mkdirSync(join(dir,'tests'),{recursive:true})
    for (const file of sources) copyFileSync(join(source,file), join(dir,file))
    for (const file of tests) copyFileSync(join(source,'tests',file), join(dir,'tests',file))
    return dir
  })
}

async function run(stage: string) {
  const catalog = resolve(process.env.AI_ADVENTURE_CATALOG || '../lantern-games')
  const games = stageCatalog(catalog,stage)
  const node = (...args: string[]) => execFileSync(process.execPath,args,{stdio:'inherit',windowsHide:true})
  if (games.some(dir => editions(dir).includes('game.cak.ts'))) {
    const config = join(stage,'tsconfig.json')
    writeFileSync(config, JSON.stringify({extends:'../../tsconfig.json',include:['*/*.ts']}))
    node('node_modules/typescript/bin/tsc','-p',config)
  }
  for (const dir of games) {
    const formats = editions(dir)
    for (const file of formats) {
      const game = await loadGame(dir,file)
      if (dir !== stage+'/'+game.id+'-classic') throw Error(dir+'/'+file+' has an unexpected game ID')
    }
    node('dist/cli/main.js','test',...(formats.length===2 ? [dir,'--both'] : [dir+'/'+formats[0]]))
  }
  if (process.argv.includes('--all')) {
    if (!games.includes(stage+'/'+hollowId+'-classic') || editions(stage+'/'+hollowId+'-classic').length!==2)
      throw Error('Full regressions require both catalog editions of '+hollowId)
    process.env.CAK_TEST_STAGE = stage
    const npm = process.env.npm_execpath!
    node(npm,'run','test:coverage')
    node(npm,'run','compare')
    node(npm,'run','test:walkthrough-coverage')
    node(npm,'run','test:messages','--','--missing')
  }
}

if (import.meta.main) {
  mkdirSync('.local',{recursive:true})
  const stage = mkdtempSync('.local/catalog-')
  try { await run(stage) }
  finally { rmSync(stage,{recursive:true,force:true,maxRetries:3}) }
}
