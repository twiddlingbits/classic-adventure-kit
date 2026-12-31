import { createParser, permitsAction, publicBriefing, runParsed } from '../src/helpers.ts'
import type { Action, Briefing, GameSession } from '../src/runtime.ts'

// Simulate a host which consults a single-action interpreter on unknown inputs.
export async function interpretInput<S>(session: GameSession<S>, text: string,
  interpret: (text:string, briefing:Briefing) => Promise<Action|null>) {
  const context = session.getParserContext()
  const parsed = createParser().parse(text, context)
  const view = session.getPlayerView()
  if (parsed.kind==='unrecognized' && parsed.fallback && !view.outcome && view.screen!=='title') {
    let action: Action|null = null
    try { action = await interpret(parsed.command,publicBriefing(context)) }
    catch { /* Preserve the unknown command response when the service is offline. */ }
    if (action && permitsAction(parsed.command, action, context))
      return session.executeLine([action])
  }
  return runParsed(session, parsed)
}
