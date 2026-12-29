// Convert the original recorded Game Master operations into kit actions.
// This test-only adapter never examines the adventure's state or expected result.
function action({ verb, targetId, parameters }) {
  switch (verb) {
    case 'move': return { verb: 'go', noun: targetId };
    case 'unlock': return { verb: 'enter', literal: parameters.answer };
    case 'play': case 'perform': return { verb, literal: parameters.beats.join(' ') };
    case 'strike': return { verb, noun: parameters.aim === 'eye' ? 'eye' : 'dragon' };
    case 'pay':
      return { verb: 'give', noun: parameters?.item ?? 'snack', preposition: 'to', target: targetId };
    case 'put': return { verb, noun: parameters.item, preposition: 'in', target: targetId };
    case 'throw': return { verb, noun: parameters.item, preposition: 'at', target: targetId };
    case 'insert-fare': return { verb, noun: parameters.item, preposition: 'in', target: targetId };
    default: return { verb, ...(targetId && { noun: targetId }) };
  }
}

export function actions(step) {
  if (step.text === 'journal') return [{ verb: 'journal' }];
  return step.proposals.flatMap(proposal => {
    const count = proposal.parameters?.count ?? 1;
    return Array.from({ length: count }, () => action(proposal));
  });
}
