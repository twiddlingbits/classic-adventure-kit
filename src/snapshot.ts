import { inScope, checkContainers } from './containers.ts'
import type { Adventure, Snapshot, Variables } from './types.ts'

const validId = (id: unknown) => typeof id === 'string' && /^[a-z0-9][a-z0-9_-]*$/i.test(id)
const assert: (condition: unknown, message: string) => asserts condition = (condition, message) => {
  if (!condition) throw new Error(message)
}
function byId<T extends { id: string }>(items: T[]) {
  const entries = Object.fromEntries(items.map(item => [item.id, item]))
  assert(Object.keys(entries).length === items.length, 'Duplicate ID')
  return structuredClone(entries)
}

export function initial<S extends Variables>(game: Adventure<S>, seed: number): Snapshot<S> {
  assert(validId(game.id) && game.title.trim(), 'Invalid game ID or title')
  const data: Snapshot<S> = {
    version: 1, saveVersion: game.saveVersion ?? 1, game: game.id, started: false, room: game.start, turn: 0, random: seed,
    rooms: byId(game.rooms), objects: byId(game.objects ?? []), state: structuredClone(game.initial)
  }
  validate(game, data)
  return data
}

export function validate<S extends Variables>(game: Adventure<S>, data: Snapshot<S>) {
  assert(data?.version === 1 && data.game === game.id && Number.isSafeInteger(data.saveVersion) &&
    data.saveVersion>0 && data.saveVersion===(game.saveVersion??1), 'Incompatible save')
  assert(typeof data.started === 'boolean' && Number.isSafeInteger(data.turn) && data.turn >= 0, 'Invalid turn')
  assert(Number.isSafeInteger(data.random) && data.random >= 0 && data.random <= 0xffffffff, 'Invalid random seed')
  assert(data.score === undefined || Number.isSafeInteger(data.score), 'Invalid score')
  assert(data.objective === undefined || typeof data.objective === 'string', 'Invalid objective')
  assert(data.outcome === undefined || ['victory','defeat','quit'].includes(data.outcome), 'Invalid ending')
  assert(Object.keys(data.state).length === Object.keys(game.initial).length, 'Invalid variables')
  for (const [key, value] of Object.entries(game.initial)) {
    const actual = data.state[key]
    assert(Object.hasOwn(data.state, key) && typeof actual === typeof value &&
      (typeof actual === 'boolean' || Number.isSafeInteger(actual)), 'Invalid variable ' + key)
  }
  const rooms = new Set(game.rooms.map(r => r.id))
  const objects = new Set(game.objects?.map(o => o.id))
  assert(rooms.has(data.room) && rooms.size === Object.keys(data.rooms).length, 'Unknown room ' + data.room)
  assert(objects.size === Object.keys(data.objects).length, 'Invalid object count')
  const aliases = (v?: string[]) => v === undefined || (Array.isArray(v) && v.every(a => typeof a === 'string'))
  for (const id of rooms) {
    const r = data.rooms[id]
    assert(validId(id) && !['carried','nowhere'].includes(id) && r?.id === id &&
      typeof r.name === 'string' && typeof r.description === 'string', 'Invalid room ' + id)
    assert(r.exits === undefined || Array.isArray(r.exits), 'Invalid exits')
    const ids = new Set()
    for (const e of r.exits ?? []) {
      assert(validId(e.id) && !ids.has(e.id) && aliases(e.aliases) && rooms.has(e.to) &&
        (e.name === undefined || typeof e.name === 'string') &&
        (e.hidden === undefined || typeof e.hidden === 'boolean'), 'Invalid exit ' + e.id + ' in ' + id)
      ids.add(e.id)
    }
  }
  for (const id of objects) {
    const o = data.objects[id]
    assert(validId(id) && o?.id === id && typeof o.name === 'string' && aliases(o.aliases) &&
      (o.description === undefined || typeof o.description === 'string') &&
      [o.hidden, o.distant, o.portable].every(x => x === undefined || typeof x === 'boolean') &&
      (rooms.has(o.at) || (o.at.startsWith('in:') && objects.has(o.at.slice(3)) &&
        !data.objects[o.at.slice(3)].at.startsWith('in:')) || o.at === 'carried' || o.at === 'nowhere'), 'Invalid object or placement ' + id)
  }
  checkContainers(game,data)
  if (data.focus !== undefined) assert(objects.has(data.focus), 'Unknown focus')
  const q = data.pending
  if (q !== undefined) {
    assert((q.typedTarget===undefined || typeof q.typedTarget==='boolean') && ['noun','target'].includes(q.field) && typeof q.prompt === 'string' &&
      typeof q.action.verb === 'string' && Object.values(q.action).every(x => typeof x === 'string') &&
      Array.isArray(q.choices) && q.choices.length > 1 &&
      q.choices.every(c => inScope(game,data,c.id) && data.objects[c.id].name===c.name), 'Invalid pending question')
  }
}

/** Object keys may arrive in a different order from a database. Restore
 * declaration order so inventory, object lists and numbered choices stay stable. */
export function readSave<S extends Variables>(game: Adventure<S>, data: Snapshot<S>) {
  const next = structuredClone(data)
  validate(game,next)
  next.objects = Object.fromEntries((game.objects ?? []).map(({id}) => [id,next.objects[id]]))
  next.rooms = Object.fromEntries(game.rooms.map(({id}) => [id,next.rooms[id]]))
  next.state = {...game.initial,...next.state}
  return next
}
