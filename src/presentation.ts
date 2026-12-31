import type { LineResult, PlayerView, ReplyPart, Result } from './host-interface.ts'
import { paragraphs } from './world.ts'

type Body = { text: string; withoutPrompt?: string }
export type PanelEntry = Body & {
  besideScene?: Body & { location: PlayerView['location'] }
}

/** Optional host helper. Keep the full reply for history, and select a
 * shorter form only while a separate panel shows the location or question. */
export function panelEntry(result: Result | LineResult, location: PlayerView['location']): PanelEntry {
  const last = 'results' in result ? result.results.at(-1) : result
  if (!last) return {text:result.text}
  const entry: PanelEntry = {text:result.text}
  const earlier = result.parts.slice(0,result.parts.length - last.parts.length)
  if (last.status==='clarify') entry.withoutPrompt = paragraphs(earlier.map(formatPart))
  if (last.parts.some(automatic))
    entry.besideScene = {location,text:paragraphs([...earlier,...last.parts.filter(p=>!automatic(p))].map(formatPart))}
  return entry
}

function automatic(part: ReplyPart) {
  return part.type==='location' && part.source==='automatic'
}

/** A scrolling terminal and a player asking for LOOK use the same words. */
export function formatPart(part: ReplyPart) {
  if (part.type==='text') return part.text
  const {description,visibleObjects,exits} = part.location
  return paragraphs([description,
    visibleObjects.length ? 'You see ' + visibleObjects.map(o=>o.name).join(', ') + '.' : '',
    exits.length ? 'Exits: ' + exits.map(e=>e.label).join(', ') : ''])
}
