import { formatReply } from '../src/helpers.ts'
// A message is a distinct authored string, independent of its source location.
// Only replies and visible panel text count. Never search private world data.
import { readFileSync, readdirSync } from 'node:fs'
import { loadGame, walkthroughGames } from './games.ts'
import { walkthrough } from '../cli/walkthrough.ts'

const read = file => JSON.parse(readFileSync(file,'utf8'))
export function messages(source) {
  const catalog = new Map()
  function collect(value,path) {
    if (!value || typeof value!=='object') return
    for (const [key,child] of Object.entries(value)) {
      const field=path?path+'.'+key:key
      if (typeof child!=='string') collect(child,field)
      else if (['opening','description','text','objective','onPut'].includes(key) ||
          path.endsWith('.choose') || path==='lighting.touch') {
        if (!catalog.has(child)) catalog.set(child,field)
      }
    }
  }
  collect(source,'')
  return catalog
}
export function matcher(text) {
  const chunks=text.split(/(\{[\w-]+(?::\d)?\})/g)
  if (chunks.length===1) return output=>output.includes(text)
  return output=>{
    let rest=output
    for (const [i,chunk] of chunks.entries()) {
      if (i%2) {
        const value=/^(?:-?\d+|true|false)/.exec(rest)
        if (!value) return false
        rest=rest.slice(value[0].length)
      } else {
        const pos=rest.indexOf(chunk)
        if (pos===-1 || i && pos!==0) return false
        rest=rest.slice(pos+chunk.length)
      }
    }
    return true
  }
}
export function screen(result,view) {
  return [formatReply(result.parts),view.location.description,view.objective].filter(Boolean)
}
if (import.meta.main) {
  const total=[0,0,0]
  for (const [root,formats] of walkthroughGames) {
    if (!formats.includes('adventure.cak.json')) continue
    const source=read(root+'/adventure.cak.json')
    const catalog=messages(source)
    const games=await Promise.all([...formats].reverse().map(file=>loadGame(root,file)))
    const missing=new Map()
    const counts=games.map((game,index)=>{
      const outputs=new Set()
      const collect=(result,view)=>screen(result,view).forEach(text=>outputs.add(text))
      for(const f of readdirSync(root+'/tests').filter(f=>f.endsWith('.json')))
        walkthrough(game,read(root+'/tests/'+f),collect)
      let hits=0
      for (const [text,key] of catalog) {
        if([...outputs].some(matcher(text))) hits++
        else missing.set(text,(missing.get(text)??'')+(index?'TS ':'JSON ')+key+' ')
      }
      if (formats.length===2) total[index]+=hits
      return hits
    })
    if (formats.length===2) total[2]+=catalog.size
    console.log(root,'JSON',counts[0],'TS',counts[1]??'n/a','of',catalog.size)
    if(process.argv.includes('--missing')) for(const [text,key] of missing) console.log(' ',key,text.replaceAll('\n',' ').slice(0,75))
  }
  console.log('Across paired games: JSON',total[0],'TypeScript',total[1],'of',total[2],'distinct authored messages per game, summed.')
}
