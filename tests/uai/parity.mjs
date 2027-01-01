// Run only against the reviewed source checkout. No engine changes or live model.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { mock } from 'node:test'
import { runWalkthrough } from 'universal-adventure-interface/walk'
import { bindAdventure, engine } from 'classic-adventure-kit/engine'
import { walkthrough } from '../../cli/walkthrough.ts'
import { stageCatalog } from '../catalog.ts'
import { editions, hollowId, loadGame, ports, walkthroughGames } from '../games.ts'
import { singleInputs } from '../comparison/stories/single-inputs.mjs'

const read = path=>JSON.parse(readFileSync(path,'utf8'))
const refs = 'tests/comparison/stories/reference/'
const totals = {editions:0,native:0,public:0,historical:0,inputs:0,failures:0}
const nativeOnly = {mixed:0,structured:0,action:0,actions:0,command:0,control:0,state:0,placements:0,skipped:0}
const games = new Map(walkthroughGames)

// Preserve the original named case, seed, controls and every public assertion.
// A clarification's question appears in the prompt instead of the reply.
function portable(walk) {
  const structured = walk.steps.some(step=>step.action||step.actions)
  for (const step of walk.steps) {
    for (const key of ['state','placements','skipped']) if (key in (step.expect??{})) nativeOnly[key]++
    if (structured) for (const key of ['action','actions','command','control']) if (key in step) nativeOnly[key]++
  }
  if (structured) {
    nativeOnly[walk.steps.some(step=>step.command)?'mixed':'structured']++
    return
  }
  const steps = structuredClone(walk.steps)
  for (const {expect} of steps) if (expect) {
    for (const key of ['state','placements','skipped']) delete expect[key]
    for (const key of ['objects','inventory','exits']) expect[key]?.sort()
    if (expect.status==='clarify' && expect.textContains) {
      expect.promptContains = expect.textContains
      delete expect.textContains
    }
  }
  return {name:walk.name,steps}
}

// The historical references independently describe player-visible changes.
// Interior placements and authored variables are checked by the native comparison.
function historical(opening,route) {
  const current = structuredClone(opening)
  function view() {
    const {location,inventory,objects,exits,outcome,score} = current
    return {location,inventory,objects,exits,outcome,...(score==null?{}:{score})}
  }
  const walk = {name:route.name,opening:view(),steps:[]}
  for (const step of route.steps) {
    Object.assign(current,step)
    const expect = view()
    if (step.status) expect.status = step.status
    if (step.visible) expect.textContains = step.visible
    if (step.absent) expect.textExcludes = step.absent
    if (step.control) {
      walk.steps.push({control:step.control,expect})
      continue
    }
    const command = step.text ?? step.mechanics
    const lines = singleInputs.get(command)
    if (lines) {
      walk.steps.push({command,expect:{status:'unknown',turnsSpent:0,createsUndoPoint:false}})
      // Both archived Paper Moon sequences stop at a refused first action.
      if (command==='open curtain then wind orchestra'||command==='hoist moon then wind orchestra')
        walk.steps.push({command:lines[0],expect})
      else for (const [i,line] of lines.entries())
        walk.steps.push({command:line,expect:i===lines.length-1 ? expect : {status:'ok'}})
    } else walk.steps.push({command,expect})
  }
  return walk
}

async function audit(dir,entry) {
  const game = await loadGame(dir,entry)
  const json = entry.endsWith('.json')
  const adapter = json ? engine : bindAdventure(game,{id:'reviewed/engine',entry,build:'local-audit'})
  const source = {entry,async read(path){
    assert.ok(json)
    assert.equal(path,entry)
    return readFileSync(dir+'/'+entry)
  }}
  const before = {...totals}
  async function play(walk,seed=0) {
    if (game.titleArt) {
      walk.steps.unshift({command:'',expect:walk.opening??{turn:0}})
      walk.opening = {input:'line',promptContains:'Press Enter'}
    }
    // Classic picks an unsigned 32-bit seed at construction. Scope the random source
    // to this sequential factory so the public adapter needs no testing options.
    const createSession = async()=>{
      const rng = mock.method(Math,'random',()=>seed/0x100000000)
      try { return await adapter.createSession(source) }
      finally { rng.mock.restore() }
    }
    try {
      const result = await runWalkthrough(createSession,walk)
      assert.equal(result.steps,walk.steps.length)
      totals.inputs += result.steps
    } catch (error) {
      console.error(game.id,entry,error.message)
      totals.failures++
    }
  }
  const native = readdirSync(dir+'/tests').filter(file=>file.endsWith('.json'))
  assert.ok(native.length,dir)
  const excluded = []
  for (const file of native) {
    const data = read(dir+'/tests/'+file)
    walkthrough(game,data)
    totals.native++
    const walk = portable(data)
    if (!walk) excluded.push(file)
    else {
      totals.public++
      await play(walk,data.seed)
    }
  }
  if (ports.has(game.id) || game.id===hollowId) {
    const reference = read(refs+game.id+'.json')
    assert.equal(reference.id,game.id)
    assert.equal(reference.title,game.title)
    for (const route of reference.cases) {
      totals.historical++
      await play(historical(reference.opening,route),route.seed)
    }
  }
  const routes = totals.public+totals.historical-before.public-before.historical
  assert.ok(routes,game.id+' has no public route')
  console.log(game.id,entry,native.length,'native,',routes,'UAI,',excluded.length,'native only')
  if (excluded.length && (json || games.get(dir).length===1)) console.log('  Native only:',excluded.join(', '))
  totals.editions++
}

mkdirSync('.local',{recursive:true})
const stage = mkdtempSync('.local/catalog-')
try {
  const extra = stageCatalog(resolve(process.env.AI_ADVENTURE_CATALOG || '../lantern-games'),stage)
  assert.ok(extra.includes(stage+'/'+hollowId+'-classic'))
  for (const dir of extra) games.set(dir,editions(dir))
  for (const [dir,formats] of games) {
    assert.deepEqual(formats,editions(dir),'Unregistered edition in '+dir)
    if (dir===stage+'/'+hollowId+'-classic') assert.equal(formats.length,2,dir)
    for (const entry of formats) await audit(dir,entry)
  }
  console.log('Counts across editions',totals,'Native only',nativeOnly)
  assert.equal(totals.native,totals.public+nativeOnly.structured+nativeOnly.mixed)
  assert.ok(totals.public>=15 && totals.historical>=82,'Missing public walkthroughs')
  assert.equal(totals.failures,0)
} finally { rmSync(stage,{recursive:true,force:true,maxRetries:3}) }
