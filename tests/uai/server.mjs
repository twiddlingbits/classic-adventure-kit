import assert from 'node:assert/strict'
import { formatReply } from 'universal-adventure-interface'

// Each visitor gets its own cookie and sends the revision from the last public view.
async function visit(url) {
  const api = new URL('/api/game',url)
  const first = await fetch(api)
  assert.equal(first.status,200)
  const cookie = first.headers.get('set-cookie').split(';')[0]
  let state = await first.json()

  async function request(body) {
    const response = await fetch(api,body ? {
      method:'POST',headers:{cookie,origin:api.origin,'content-type':'application/json'},
      body:JSON.stringify(body)
    } : {headers:{cookie}})
    const data = await response.json()
    assert.equal(response.status,200,JSON.stringify(data))
    assert.doesNotMatch(JSON.stringify(data),/"(?:checkpoint|position|recent|variables|snapshot)":/)
    state = data
    return data
  }
  function action(action, fields={}) {
    return request({action,...fields,revision:state.revision,requestId:crypto.randomUUID()})
  }
  return {action,request,read:()=>request(),line:text=>action('submit',{input:{kind:'line',text}})}
}

export async function playOverHttp(url) {
  const {action,request,read,line} = await visit(url)
  const guest = await visit(url)
  const title = await action('start')
  assert.ok(title.view.page)
  const entry = await line('')
  assert.equal(entry.view.location.id,'courtyard')
  const gate = {action:'submit',revision:entry.revision,requestId:crypto.randomUUID(),input:{kind:'line',text:'open gate'}}
  const opened = await request(gate)
  assert.deepEqual(await request(gate),opened)
  assert.equal(opened.view.turn,1)
  const arrival = await line(opened.view.exits[0].command)
  assert.equal(arrival.view.location.id,'orchard')
  assert.match(formatReply((await line('look')).result.parts),/Under a pear tree/)
  const question = await line('examine hive')
  assert.equal(question.view.input.prompt,'Which hive?')
  assert.equal(question.view.turn,2)
  assert.deepEqual((await read()).view,question.view)
  assert.deepEqual((await action('save',{name:'hives'})).saves,['hives'])
  await line('white')
  assert.match(formatReply((await line('examine it')).result.parts),/steady humming/)
  assert.ok((await action('restart')).view.page)
  assert.deepEqual((await action('load',{name:'hives'})).view,question.view)
  assert.match(formatReply((await line('red')).result.parts),/brass glints/)
  for (const text of ['lift roof','get key','south','give key','north','fix roof']) await line(text)
  const ending = await read()
  assert.equal(ending.view.turn,8)
  assert.equal(ending.view.outcome,'victory')
  assert.ok(ending.canUndo)
  assert.ok((await action('undo')).canRedo)
  const restored = await action('redo')
  assert.deepEqual(restored.view,ending.view)
  assert.match(formatReply(restored.result.parts),/jar of honey/)
  const independent = await guest.action('start')
  assert.ok(independent.view.page)
  assert.deepEqual(independent.saves,[])
  assert.equal((await guest.line('')).view.turn,0)
  assert.deepEqual((await read()).view,ending.view)
}
