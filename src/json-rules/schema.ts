import type { Definition, EventName, Outcome, Variables, VerbOptions } from '../types.ts'

type Match = string | string[]
type Value = number | boolean | { lt?:number; gt?:number; min?:number; max?:number }
export type Test = {
  dark?:boolean; darkDestination?:boolean; at?:Match; verb?:Match; noun?:Match|boolean; target?:Match|boolean; preposition?:Match|boolean; literal?:Match|boolean; words?:Match
  carrying?:string; here?:string; visible?:string; to?:string; status?:string
  placed?:Record<string,string>
  state?:Record<string,Value>
  not?:Test; any?:Test[]
}
export type Effect =
  | { set:Variables } | { add:Record<string,number> }
  | { moveObject:string; to:string } | { movePlayer:string }
  | { object:string; aliases?:string[]; hidden?:boolean; distant?:boolean; name?:string; description?:string }
  | { location:string; exit:string; hidden:boolean }
  | { location:string; description:string }
  | { score:number } | { objective:string }
  | { choose:string[] }

export type Rule = {
  if?:Test; effects?:Effect[]; text?:string; result?:'blocked'|'attention'|Outcome
}
type ActionRules = VerbOptions & {
  aliases?:string[]
  inheritAliases?:boolean
  fallback?:'standard'
  blockers?:(Rule & { if:Test; text:string; turns?:number })[]
  rules?:(Rule & { turns?:number })[]
}
export type Rules = {
  actions?:Record<string,ActionRules>
  events?:Partial<Record<EventName,Rule[]>>
  details?:Record<string,{if:Test; text:string}[]>
  lighting?:{
    darkLocations:string[]; sources:{object:string; active:string}[]
    visibleInDark?:string[]; touch?:Record<string,string>; description:string
  }
  limits?:Record<string,{min?:number;max?:number}>
}
export type RulesGame<S extends Variables = Variables> = Definition<S> & { rules:Rules }
