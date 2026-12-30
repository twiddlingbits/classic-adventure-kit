import { checkTurns, validAction } from '../action.ts'
import { initial } from '../snapshot.ts'
import type { RulesGame } from './schema.ts'

type Check = (value:unknown, path:string)=>void
type Fields = Record<string,Check>
function fail(path:string, expected:string):never { throw Error(path+': expected '+expected) }
const string:Check = (v,p)=>{if(typeof v!=='string' || !v.trim()) fail(p,'nonempty text')}
const bool:Check = (v,p)=>{if(typeof v!=='boolean') fail(p,'true or false')}
const int:Check = (v,p)=>{if(!Number.isSafeInteger(v)) fail(p,'integer')}
const id:Check = (v,p)=>{
  if(typeof v!=='string'||!/^[a-z0-9][a-z0-9_-]*$/i.test(v)||Object.hasOwn(Object.prototype,v)) fail(p,'an ID')
}
function record(v:unknown,p:string) {
  if(!v || typeof v!=='object' || Array.isArray(v)) fail(p,'an object')
  return v as Record<string,unknown>
}
function fields(spec:Fields, required:string[]=[]):Check {
  return (v,p)=>{
    const row=record(v,p)
    for(const key of required) if(!Object.hasOwn(row,key)) fail(p+'.'+key,'a value')
    for(const [k,x] of Object.entries(row)) {
      if(!Object.hasOwn(spec,k)) fail(p+'.'+k,'a known field')
      spec[k](x,p+'.'+k)
    }
  }
}
function list(check:Check, nonempty=false):Check {
  return (v,p)=>{
    if(!Array.isArray(v)||nonempty&&!v.length) fail(p,'a list'+(nonempty?' with entries':''))
    v.forEach((x,i)=>check(x,p+'['+i+']'))
  }
}
function map(key:Check, check:Check):Check {
  return (v,p)=>{for(const [k,x] of Object.entries(record(v,p))) {
    key(k,p+'.'+k)
    check(x,p+'.'+k)
  }}
}
function oneOf(values:string[]):Check {
  const allowed=new Set(values)
  return (v,p)=>{if(typeof v!=='string'||!allowed.has(v))fail(p,'one of '+values.join(', '))}
}
const optionalMatch=(check:Check):Check=>(v,p)=>{if(typeof v!=='boolean')either(check)(v,p)}
const either=(check:Check):Check=>(v,p)=>Array.isArray(v)?list(check,true)(v,p):check(v,p)
const flag:Check=(v,p)=>typeof v==='boolean'?bool(v,p):int(v,p)
const aliases=list(string)
const room=fields({id,name:string,description:string,exits:list(fields({
  id,to:id,name:string,hidden:bool,aliases
},['id','to']))},['id','name','description'])
const object=fields({id,name:string,at:string,description:string,aliases,hidden:bool,distant:bool,portable:bool},['id','name','at'])
const box=fields({open:id,capacity:int,accepts:list(id),depositOnly:bool,onPut:string})
const base:Fields={
  id,title:string,titleArt:string,help:string,opening:string,start:id,saveVersion:int,rooms:list(room,true),
  objects:list(object),initial:map(id,flag),containers:map(id,box),parser:fields({twoWords:bool,threeLetters:bool})
}

/** Read authored JSON only. Never load a module, expression, callback or regular expression from it. */
export function loadRules(input:unknown): RulesGame {
  const source=structuredClone(record(input,'game'))
  const {actions,events,details,phrases,phraseEndings,limits,lighting,...definition}=source
  fields(base,['id','title','start','rooms','initial'])(definition,'game')
  const game={...definition,rules:{actions,events,details,phrases,phraseEndings,limits,lighting}} as RulesGame
  const data=initial(game,0)
  const rooms=Object.keys(data.rooms), objects=Object.keys(data.objects)
  if(objects.some(k=>rooms.includes(k)))fail('game.objects','distinct object and room IDs')
  const obj=oneOf(objects), location=oneOf(rooms)
  const exits=game.rooms.flatMap(r=>r.exits?.map(e=>e.id)??[])
  const placement=oneOf([...rooms,'nowhere','carried',...Object.keys(game.containers??{}).map(k=>'in:'+k)])
  const variable=oneOf(Object.keys(game.initial))
  const numeric=oneOf(Object.keys(game.initial).filter(k=>typeof game.initial[k]==='number'))
  const text:Check=(v,p)=>{
    string(v,p)
    for(const m of String(v).matchAll(/\{([\w-]+)(?::\d)?\}/g))variable(m[1],p)
  }
  const states=(comparison=false):Check=>(v,p)=>{
    for(const [k,x] of Object.entries(record(v,p))) {
      variable(k,p+'.'+k)
      if(typeof game.initial[k]==='boolean')bool(x,p+'.'+k)
      else if(comparison && typeof x==='object') {
        fields({lt:int,gt:int,min:int,max:int})(x,p+'.'+k)
        if(!Object.keys(record(x,p)).length)fail(p+'.'+k,'a comparison')
      } else {
        int(x,p+'.'+k)
        const bounds=game.rules.limits?.[k]
        if(!comparison && (Number(x)<(bounds?.min??-Infinity)||Number(x)>(bounds?.max??Infinity)))fail(p+'.'+k,'a value within limits')
      }
    }
  }
  const verbs=['look','inventory','take','drop','go','examine','wait',...Object.keys(game.rules.actions??{})]
  if (game.containers) verbs.push('put')
  if (Object.values(game.containers??{}).some(c=>c.open)) verbs.push('open','close')
  const test:Check=(v,p)=>{
    const row=record(v,p)
    if(!Object.keys(row).length)fail(p,'a condition')
    for(const key of ['state','placed']) if(key in row && !Object.keys(record(row[key],p)).length)fail(p+'.'+key,'an entry')
    if ('status' in row && !p.startsWith('events.'))fail(p+'.status','an event condition')

    fields({
      dark:bool,darkDestination:bool,verb:either(oneOf(verbs)),at:either(location),noun:optionalMatch(oneOf([...objects,...exits])),target:optionalMatch(obj),
      literal:optionalMatch(string),words:either(string),preposition:optionalMatch(string),status:oneOf(['ok','attention','blocked','ended']),
      to:location,carrying:obj,here:obj,visible:obj,placed:map(obj,placement),state:states(true),not:test,any:list(test,true)
    })(v,p)
  }
  const effect:Check=(v,p)=>{
    const row=record(v,p)
    const subject=String(row.object??row.room)
    if('description' in row && Object.hasOwn(game.rules.details??{},subject))fail(p,'either details or a description change')
    if('object' in row) {
      if(Object.keys(row).length<2)fail(p,'an object change')
      return fields({object:obj,hidden:bool,distant:bool,name:text,description:text})(v,p)
    }
    if('exit' in row) {
      const names=data.rooms[String(row.room)]?.exits?.map(e=>e.id)??[]
      return fields({room:location,exit:oneOf(names),hidden:bool},['room','hidden'])(v,p)
    }
    if('room' in row)return fields({room:location,description:text},['description'])(v,p)
    if('moveObject' in row) {
      fields({moveObject:obj,to:(v,p)=>{if(v!=='$here')placement(v,p)}},['to'])(v,p)
      const item=String(row.moveObject), dest=String(row.to)
      if(dest.startsWith('in:')) {
        const box=game.containers![dest.slice(3)]
        if(!data.objects[item].portable || game.containers![item] || box.accepts && !box.accepts.includes(item))
          fail(p+'.to','a container accepting '+item)
      }
      return
    }
    if(Object.keys(row).length!==1)fail(p,'one effect')
    fields({set:states(),add:map(numeric,int),movePlayer:location,choose:list(text,true),score:int,objective:text})(row,p)
  }
  const rowFields = {if:test,effects:list(effect,true),text,result:oneOf(['victory','defeat','quit','blocked','attention'])}
  function rule(action:boolean):Check {
    const validate = fields(action ? {...rowFields,turns:checkTurns} : rowFields)
    return (v,p)=>{
      validate(v,p)
      const row=record(v,p)
      if(!row.effects&&!row.text&&!row.result)fail(p,'text, effects or result')
    }
  }
  const conditional=fields({if:test,text},['if','text'])
  const blocker=fields({...rowFields,turns:checkTurns,result:oneOf(['blocked','victory','defeat','quit'])},['if','text'])
  const checkAction=fields({aliases,inheritAliases:bool,args:oneOf(['none','noun']),meaning:string,magic:bool,literal:bool,inventoryOnly:bool,turns:checkTurns,
    blockers:list(blocker,true),rules:list(rule(true),true)})
  if(actions!==undefined)map(id,checkAction)(actions,'actions')
  if(events!==undefined)map(oneOf(['start','leave','enter','after','turnEnd','end']),list(rule(false),true))(events,'events')
  for(const name of ['leave','enter'] as const)
    if(game.rules.events?.[name]?.some(r=>r.effects?.some(e=>'movePlayer' in e)))fail('events.'+name,'no recursive movement')
  if(details!==undefined)map(oneOf([...objects,...rooms]),list(conditional,true))(details,'details')
  if(phraseEndings!==undefined)map(id,list(string,true))(phraseEndings,'phraseEndings')
  const ending=oneOf(Object.keys(game.rules.phraseEndings??{}))
  if(phrases!==undefined)list(fields({input:either(string),ending,if:test,action:either((a,p)=>{
    if(!validAction(a))fail(p,'a structured action')
    oneOf(verbs)(a.verb,p+'.verb')
    if(a.noun && a.verb==='go')oneOf(exits)(a.noun,p+'.noun')
  })},['input','action']))(phrases,'phrases')
  if(lighting!==undefined) {
    const switchName=oneOf(Object.keys(game.initial).filter(k=>typeof game.initial[k]==='boolean'))
    const source=fields({object:obj,active:switchName},['object','active'])
    fields({darkRooms:list(location,true),sources:list(source,true),visibleInDark:list(obj),touch:map(obj,string),description:string},
      ['darkRooms','sources','description'])(lighting,'lighting')
  }
  if(limits!==undefined)map(numeric,fields({min:int,max:int}))(limits,'limits')
  for(const [k,b] of Object.entries(game.rules.limits??{})){
    const n=Number(game.initial[k])
    if(n<(b.min??-Infinity)||n>(b.max??Infinity))fail('limits.'+k,'bounds containing the initial value')
  }
  for (const [name,action] of Object.entries(game.rules.actions??{})) {
    if (name!==name.toLowerCase()) fail('actions.'+name,'a lowercase verb ID')
    if (action.aliases) action.aliases=action.aliases.map(s=>s.trim().toLowerCase().replace(/\s+/g,' '))
  }
  const clean=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ').replace(/\s*,\s*/g,', ')
  for(const [id,words] of Object.entries(game.rules.phraseEndings??{}))
    game.rules.phraseEndings![id]=words.map(clean)
  for(const phrase of game.rules.phrases??[]) {
    const words=Array.isArray(phrase.input)?phrase.input:[phrase.input]
    phrase.input=words.map(clean)
  }
  return game
}
