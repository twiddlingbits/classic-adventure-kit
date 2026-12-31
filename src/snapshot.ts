import { validAction } from './action.ts'
import { inScope, checkContainers } from './containers.ts'
import type { Definition, Changes, Location, Snapshot, Thing, Variables, WorldData } from './types.ts'

const validId = (id: unknown) => typeof id === 'string' && /^[a-z0-9][a-z0-9_-]*$/i.test(id)
const assert: (condition: unknown, message: string) => asserts condition = (condition, message) => {
  if (!condition) throw new Error(message)
}
function byId<T extends { id: string }>(items: T[]) {
  const entries = Object.fromEntries(items.map(item => [item.id, item]))
  assert(Object.keys(entries).length === items.length, 'Duplicate ID')
  return structuredClone(entries)
}

export function initial<S extends Variables>(game: Definition<S>, seed: number): WorldData<S> {
  assert(validId(game.id) && game.title.trim(), 'Invalid game ID or title')
  const data: WorldData<S> = {
    version: 1, ...('rules' in game ? {format:'json-rules' as const} : {}), saveVersion: game.saveVersion ?? 1, game: game.id, started: false, locationId: game.start, turn: 0, random: seed,
    locations: byId(game.locations), objects: byId(game.objects ?? []), state: structuredClone(game.initial)
  }
  validate(game, data)
  return data
}

export function validate<S extends Variables>(game: Definition<S>, data: WorldData<S>) {
  assert(data?.version === 1 && data.format === ('rules' in game ? 'json-rules' : undefined) && data.game === game.id && Number.isSafeInteger(data.saveVersion) &&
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
  const locations = new Set(game.locations.map(r => r.id))
  const objects = new Set(game.objects?.map(o => o.id))
  assert(locations.has(data.locationId) && locations.size === Object.keys(data.locations).length, 'Unknown location ' + data.locationId)
  assert(objects.size === Object.keys(data.objects).length, 'Invalid object count')
  const aliases = (v?: string[]) => v === undefined || (Array.isArray(v) && v.every(a => typeof a === 'string'))
  for (const id of locations) {
    const r = data.locations[id]
    assert(validId(id) && !['carried','nowhere'].includes(id) && r?.id === id &&
      typeof r.name === 'string' && typeof r.description === 'string', 'Invalid location ' + id)
    assert(r.exits === undefined || Array.isArray(r.exits), 'Invalid exits')
    if ('rules' in game) {
      const original=game.locations.find(location=>location.id===id)!.exits??[]
      assert(original.length===(r.exits?.length??0) &&
        original.every((e,i)=>e.id===r.exits![i].id && e.destinationId===r.exits![i].destinationId),'Changed exit layout in '+id)
    }
    const ids = new Set()
    for (const e of r.exits ?? []) {
      assert(validId(e.id) && !ids.has(e.id) && aliases(e.aliases) && locations.has(e.destinationId) &&
        (e.label === undefined || typeof e.label === 'string') &&
        (e.hidden === undefined || typeof e.hidden === 'boolean'), 'Invalid exit ' + e.id + ' in ' + id)
      ids.add(e.id)
    }
  }
  for (const id of objects) {
    const o = data.objects[id]
    assert(validId(id) && o?.id === id && typeof o.name === 'string' && aliases(o.aliases) &&
      (o.description === undefined || typeof o.description === 'string') &&
      [o.hidden, o.distant, o.portable].every(x => x === undefined || typeof x === 'boolean') &&
      (locations.has(o.at) || (o.at.startsWith('in:') && objects.has(o.at.slice(3)) &&
        !data.objects[o.at.slice(3)].at.startsWith('in:')) || o.at === 'carried' || o.at === 'nowhere'), 'Invalid object or placement ' + id)
  }
  checkContainers(game,data)
  if (data.focus !== undefined) assert(objects.has(data.focus), 'Unknown focus')
  const q = data.pending
  if (q !== undefined) {
    assert((q.targetSource===undefined || q.targetSource==='phrase' || q.targetSource==='input') &&
      ['noun','target'].includes(q.field) && typeof q.prompt === 'string' &&
      validAction(q.action) &&
      Array.isArray(q.choices) && q.choices.length > 1 &&
      q.choices.every(c => inScope(game,data,c.id) && data.objects[c.id].name===c.name), 'Invalid pending question')
  }
}

const locationFields = ['name','description','exits'] as const
const objectFields = ['name','at','description','aliases','portable','hidden','distant'] as const

// Exit and alias lists are small. Treat each list as one field, ignoring object key order.
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (!a || typeof a !== 'object' || !b || typeof b !== 'object' || Array.isArray(a)!==Array.isArray(b)) return false
  const entries = Object.entries(a)
  return entries.length === Object.keys(b).length && entries.every(([key,value]) =>
    Object.hasOwn(b,key) && same(value,Reflect.get(b,key)))
}

function differences<T extends {id:string}>(definitions: T[], live: Record<string,T>,
    fields: readonly Exclude<keyof T,'id'>[]) {
  const changes: Record<string,Changes<T>> = {}
  for (const original of definitions) {
    const item = live[original.id]
    let patch: Changes<T> | undefined
    for (const field of fields) {
      if (same(original[field],item[field])) continue
      patch ??= {}
      patch[field] = item[field] ?? null
    }
    if (patch) changes[item.id] = patch
  }
  return changes
}

/** Each save stands on its own against the same version of the adventure. */
export function writeSave<S extends Variables>(game: Definition<S>, data: WorldData<S>): Snapshot<S> {
  const {locations, objects, ...rest} = data
  return structuredClone({
    ...rest, version: 3,
    locations: differences<Location>(game.locations,locations,locationFields),
    objects: differences<Thing>(game.objects ?? [],objects,objectFields)
  })
}

function applyChanges<T extends {id:string}>(definitions: T[], changes: Record<string,Changes<T>>,
    fields: readonly Exclude<keyof T,'id'>[]) {
  assert(changes && typeof changes === 'object' && !Array.isArray(changes), 'Invalid change list')
  const items = byId(definitions)
  for (const [id,patch] of Object.entries(changes)) {
    assert(Object.hasOwn(items,id) && patch && typeof patch === 'object' && !Array.isArray(patch),
      'Invalid saved changes for ' + id)
    for (const [key,value] of Object.entries(patch)) {
      assert(fields.some(field => field === key), 'Invalid saved field ' + key)
      if (value === null) Reflect.deleteProperty(items[id],key)
      else Reflect.set(items[id],key,value)
    }
  }
  return items
}

/** Old field names are accepted at the storage boundary only. Never rewrite author state. */
function upgradeSnapshot<S extends Variables>(data: Snapshot<S> | WorldData<S>) {
  const saved = data as unknown as Record<string,unknown>
  if ((saved.version === 1 || saved.version === 2) && Object.hasOwn(saved,'rooms')) {
    const {room, rooms} = saved
    assert(rooms && typeof rooms==='object' && !Array.isArray(rooms), 'Invalid saved locations')
    for (const entry of Object.values(rooms)) {
      if (!Array.isArray(entry?.exits)) continue
      entry.exits = entry.exits.map(({to,name,...exit}: {to:string;name?:string}) =>
        ({...exit,destinationId:to,...(name!==undefined && {label:name})}))
    }
    saved.locationId = room
    saved.locations = rooms
    delete saved.room
    delete saved.rooms
    if (saved.version === 2) saved.version = 3
  }
  return data
}

/** Rebuild in declaration order so a database reordering keys cannot change numbered choices. */
export function readSave<S extends Variables>(game: Definition<S>, data: Snapshot<S> | WorldData<S>): WorldData<S> {
  assert(data?.game === game.id && data.saveVersion === (game.saveVersion ?? 1), 'Incompatible save')
  const saved = upgradeSnapshot(structuredClone(data))
  // Earlier saves used the same flag for player words and authored substitutions.
  // Preserve word matching, but only echo targets known to have come from the player.
  const q = saved.pending
  if (q && typeof q==='object' && 'typedTarget' in q) {
    assert(typeof q.typedTarget==='boolean', 'Invalid pending question')
    if (q.typedTarget) q.targetSource = 'phrase'
    delete q.typedTarget
  }
  if (saved.version === 1) {
    validate(game,saved)
    saved.objects = Object.fromEntries((game.objects ?? []).map(({id}) => [id,saved.objects[id]]))
    saved.locations = Object.fromEntries(game.locations.map(({id}) => [id,saved.locations[id]]))
    saved.state = {...game.initial,...saved.state}
    return saved
  }
  assert(saved.version === 3, 'Incompatible save')
  const next: WorldData<S> = {
    ...saved, version: 1,
    locations: applyChanges<Location>(game.locations,saved.locations,locationFields),
    objects: applyChanges<Thing>(game.objects ?? [],saved.objects,objectFields)
  }
  // A compatible update may rename a choice while the player is answering.
  // Preserve the order and IDs, using names from the restored world.
  if (Array.isArray(next.pending?.choices)) {
    for (const choice of next.pending.choices) {
      if (typeof choice?.name === 'string' && typeof choice.id === 'string' && Object.hasOwn(next.objects, choice.id))
        choice.name = next.objects[choice.id].name
    }
  }
  validate(game,next)
  next.state = {...game.initial,...next.state}
  return next
}
