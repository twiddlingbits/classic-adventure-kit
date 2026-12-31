import type { GameSession, InputResult, LineResult, ParseResult, Result } from './host-interface.ts'
import { createParser } from './parser.ts'
import { reply } from './engine.ts'

function noTurn(result: Result): InputResult<LineResult> {
  return {...result, results:[result], createsUndoPoint:false}
}

/** A host can handle a failed parse itself, or use the standard terminal policy. */
export function runParsed<Save>(session: GameSession<Save>, parsed: ParseResult): InputResult<LineResult> {
  if (parsed.kind==='actions') return session.executeLine(parsed.actions)
  const view = session.getPlayerView()
  if (view.screen==='title') return noTurn(reply('blocked','Start the adventure first.'))
  if (view.outcome) return noTurn({...reply('ended','The adventure has ended.'),outcome:view.outcome})
  if (parsed.kind==='clarification') {
    session.rememberClarification(parsed.question)
    return noTurn({...reply('clarify',parsed.question.prompt),choices:structuredClone(parsed.question.choices)})
  }
  // A recognized command or answer supersedes an earlier question even if
  // another noun cannot be resolved. Unrelated unknown input leaves it open.
  if (view.question && parsed.status==='blocked') session.rememberClarification(undefined)
  if (parsed.fallback) return noTurn(session.unknown(parsed.command.split(/\s/)[0]))
  return {...noTurn(reply(parsed.status,parsed.message)),...(parsed.compound && {compound:true})}
}

/** Offline convenience for a host that always uses the built-in parser. */
export function runCommand<Save>(session: GameSession<Save>, text: string) {
  const parsed = createParser().parse(text,session.getParserContext())
  return runParsed(session,parsed)
}
