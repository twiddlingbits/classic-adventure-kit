import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { type Game, type Variables } from '../src/index.ts'
import { createSession, type PlayerView, type Result, type Snapshot } from '../src/runtime.ts'
import { formatReply, runCommand } from '../src/helpers.ts'
import { reply } from '../src/reply.ts'
import { validAction } from '../src/action.ts'

function record(value: unknown): value is Record<string,unknown> {
  return !!value && typeof value==='object' && !Array.isArray(value)
}

export function walkthrough<S extends Variables>(game: Game<S>, data: unknown, observe?: (result: Result, view: PlayerView)=>void) {
  if (!record(data) || typeof data.name!=='string' || !data.name.trim() ||
      !Array.isArray(data.steps) || !data.steps.length || Object.keys(data).some(k=>!['name','seed','steps'].includes(k)))
    throw Error('Expected a name, optional seed and nonempty steps')
  if (data.seed!==undefined && typeof data.seed!=='number') throw Error('Invalid seed')
  const session = createSession(game,{seed:data.seed ?? 0})
  const opening=session.start()
  observe?.(opening,session.getPlayerView())
  let save: Snapshot<S> | undefined
  for (const [index,step] of data.steps.entries()) {
    const fail = (message:string):never => {throw Error('Step '+(index+1)+' '+JSON.stringify(step)+'\n'+message)}
    if (!record(step) || Object.keys(step).filter(k=>k!=='expect').length!==1) fail('Choose a single input.')
    let result: Result
    if (typeof step.command==='string' && step.command.trim()) result = runCommand(session,step.command)
    else if (validAction(step.action)) result = session.execute(step.action)
    else if (Array.isArray(step.actions) && step.actions.length && step.actions.every(validAction)) result = session.executeLine(step.actions)
    else if (step.control==='undo') result = session.undo()
    else if (step.control==='save') {
      save = session.snapshot()
      result = reply('ok','Saved.')
    } else if (step.control==='restore' && save) result = session.restore(save)
    else return fail('Invalid input or missing save')
    observe?.(result,session.getPlayerView())
    if (!Object.hasOwn(step,'expect')) continue
    if (!record(step.expect)) fail('Expected an assertion object')
    const view = session.getPlayerView()
    const world = session.inspectWorld()
    const text = formatReply(result.parts)
    const actual = {
      status:result.status, text, turn:view.turn, turnsSpent:result.turnsSpent,
      skipped:'skipped' in result ? result.skipped : 0,
      description:view.location.description, objective:view.objective ?? null, location:view.location.id, outcome:view.outcome ?? null, score:view.score ?? null,
      inventory:view.inventory.map(o=>o.id).sort(), objects:view.visibleObjects.map(o=>o.id).sort(),
      exits:view.exits.map(e=>e.id).sort()
    }
    function compare(key:string, expected: unknown, got: unknown) {
      if (!isDeepStrictEqual(expected,got))
        fail(key+' expected '+JSON.stringify(expected)+', got '+JSON.stringify(got))
    }
    for (const [key,value] of Object.entries(step.expect)) {
      if (key==='textContains' || key==='textExcludes') {
        const phrases = Array.isArray(value) ? value : [value]
        if (!phrases.length) fail('Expected at least one phrase for '+key)
        for (const phrase of phrases) {
          if (typeof phrase!=='string' || !phrase || text.includes(phrase)!==(key==='textContains'))
            fail(key+' expected '+JSON.stringify(phrase)+', got '+JSON.stringify(text))
        }
      } else if (key==='placements' || key==='state') {
        if (!record(value)) return fail('Invalid '+key)
        for (const [id,wanted] of Object.entries(value)) {
          if (key==='state') compare(key+'.'+id,wanted,world.state[id])
          else {
            if (!Object.hasOwn(world.objects,id)) fail('Unknown object '+id)
            if (record(wanted) && (Object.keys(wanted).length!==1 || typeof wanted.location!=='string'))
              fail('Expected a location for '+id)
            compare(key+'.'+id,record(wanted) ? wanted.location : wanted,world.objects[id].at)
          }
        }
      } else if (Object.hasOwn(actual,key)) {
        compare(key,Array.isArray(value) ? [...value].sort() : value,actual[key as keyof typeof actual])
      } else fail('Unknown assertion '+key)
    }
  }
  return data.steps.length
}

export function runTests(game: Game<Variables>, path: string) {
  const files = statSync(path).isDirectory() ? readdirSync(path).filter(s=>s.endsWith('.json')).sort().map(s=>join(path,s)) : [path]
  if (!files.length) throw Error('No walkthroughs found in '+path)
  let passed=0
  for (const file of files) {
    try {
      const steps = walkthrough(game,JSON.parse(readFileSync(file,'utf8')))
      console.log('PASS',file,steps,'steps')
      passed++
    } catch (error) {
      console.error('FAIL',file,String(error))
    }
  }
  console.log(passed+'/'+files.length+' walkthroughs passed')
  if (passed!==files.length) process.exitCode=1
}
