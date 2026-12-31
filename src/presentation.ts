import type { LineResult, PlayerView, ReplyPart, Result } from './host-interface.ts'
import { paragraphs } from './world.ts'

type Body = { text: string; withoutPrompt?: string }
export type PanelEntry = Body & {
  besideScene?: Body & { location: PlayerView['location'] }
}

/** Optional host helper. Keep the full reply for history, and select a
 * shorter form only while a separate panel shows the room or question. */
export function panelEntry(result: Result | LineResult, location: PlayerView['location'], confirmation?: string): PanelEntry {
  // Earlier actions are history, even if the player returns to the same room.
  const last = 'results' in result ? result.results.at(-1) : result
  if (!last) return {text:result.text}
  const offset = result.parts.length - last.parts.length
  const history = result.parts.slice(0,offset).map(part=>part.text)
  const words = (part: ReplyPart) => part.kind==='confirmation' ? confirmation ?? part.text : part.text
  function body(parts: ReplyPart[]): Body {
    const text = paragraphs([...history,...parts.map(words)])
    if (!parts.some(p=>p.kind==='prompt')) return {text}
    const withoutPrompt = paragraphs([...history,...parts.filter(p=>p.kind!=='prompt').map(words)])
    return {text,withoutPrompt}
  }
  const entry: PanelEntry = body(last.parts)
  if (last.parts.some(p=>p.kind==='room'))
    entry.besideScene = {location,...body(last.parts.filter(p=>p.kind!=='room'))}
  return entry
}
