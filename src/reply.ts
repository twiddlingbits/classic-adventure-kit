import type { ReplyPart, Result, Status } from './host-interface.ts'

export function reply(status: Status, ...parts: (string | ReplyPart)[]): Result {
  return {status,turnsSpent:0,parts:parts.map(part =>
    typeof part === 'string' ? {type:'text',text:part} : part)}
}
