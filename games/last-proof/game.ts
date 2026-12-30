import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { aligned:false, inked:false, spoiled:0 },
  register(g) {
    g.standard()
    function shop() {
      g.rooms.shop.description = setting.rooms[0].description +
        (g.state.aligned ? ' The paper guide sits square in its slot.' : ' The paper guide sits crooked in its slot.') +
        (g.state.inked ? ' The whale glistens with blue ink.' : ' The whale on the block is bare wood.')
    }
    g.on('start',shop)
    g.on('after',shop)
    g.on('after', a => {
      if (a.verb==='examine' && a.noun==='press') g.say('Spoiled sheets: '+String(g.state.spoiled).padStart(2,'0'))
    })
    g.phrase(/^give .*lever .*yank$/i, () => ({verb:'print',noun:'press'}))
    g.phrase(/^grab (.+)$/i, m => ({verb:'take',noun:m[1]}))
    g.phrase(/^(?:run .*roller across .*whale|give it another coat)$/i, () => ({verb:'ink',noun:'block'}))
    g.phrase(/^(?:pull a proof|try printing again)$/i, () => ({verb:'print',noun:'press'}))
    g.phrase(/^straighten that (.+)$/i, m => ({verb:'align',noun:m[1]}))
    g.action('ink', a => {
      if (a.noun!=='block') return g.fail('Ink the block?')
      if (g.state.inked) return g.fail('The whale already has an even coat of ink.')
      if (!g.held('roller')) return g.fail('You need a roller in hand to spread the ink.')
      g.state.inked = true
      return g.ok('The roller hisses across the grain. The whale shines blue.')
    }, {meaning:"Spread ink over a surface."})
    g.action('align|straighten', a => {
      if (a.noun!=='guide') return g.fail('Align what?')
      if (g.state.aligned) return g.fail('The guide is already square.')
      g.state.aligned = true
      return g.ok('The guide clicks into line with the edge of the paper.')
    }, {meaning:"Straighten or adjust a part."})
    g.action('print|pull', a => {
      if (!g.here('press') || !!a.noun && a.noun!=='press') return g.fail('You need the press.')
      if (g.state.inked && g.state.aligned) {
        return g.win('Out slips a whale the color of the deep sea. Even the tiny eye has come through.')
      }
      g.state.spoiled = Math.min(99,g.state.spoiled+1)
      return g.fail(g.state.inked ? 'Only the tip of a blue tail prints at the edge of the sheet. The paper guide sits crooked.' :
        'A blank sheet slides out. The whale on the block has no ink.', {turns:1})
    }, {meaning:"Operate the printing press."})
  }
})
