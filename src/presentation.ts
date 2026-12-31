import type { LineResult, PlayerView, ReplyPart, Result } from './host-interface.ts'
import { formatReply } from './format.ts'

type Body = { text: string; withoutPrompt?: string }
export type PanelEntry = Body & {
  besideScene?: Body & { location: PlayerView['location'] }
}

/** Keep the full reply for logs and plain displays. Each entry also carries
 * its own shorter form when a panel shows the room or question. */
export function panelEntry(result: Result | LineResult, location: PlayerView['location']): PanelEntry {
  const last = 'results' in result ? result.results.at(-1) : result
  const entry: PanelEntry = {text:formatReply(result.parts)}
  if (!last) return entry
  const earlier = result.parts.slice(0,result.parts.length - last.parts.length)
  if (last.status==='clarify') entry.withoutPrompt = formatReply(earlier)
  if (last.parts.some(automatic))
    entry.besideScene = {location,text:formatReply([...earlier,...last.parts.filter(p=>!automatic(p))])}
  return entry
}

function automatic(part: ReplyPart) {
  return part.type==='location' && part.source==='automatic'
}
