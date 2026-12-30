import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { aligned:false, inked:false, spoiled:0 },
  register(g) {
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
    g.action('ink', () => {
      g.state.inked = true
      g.say('The roller hisses across the grain. The whale shines blue.')
    }, {meaning:"Spread ink over a surface.", check:a => a.noun!=='block' ? 'Ink the block?' : g.state.inked ? 'The whale already has an even coat of ink.' :
      !g.held('roller') && 'You need a roller in hand to spread the ink.'})
    g.action('align|straighten', () => {
      g.state.aligned = true
      g.say('The guide clicks into line with the edge of the paper.')
    }, {meaning:"Straighten or adjust a part.", check:a => a.noun!=='guide' ? 'Align what?' : g.state.aligned && 'The guide is already square.'})
    g.action('print|pull', () => {
      if (g.state.inked && g.state.aligned) {
        g.end('victory','Out slips a whale the color of the deep sea. Even the tiny eye has come through.')
        return
      }
      g.state.spoiled = Math.min(99,g.state.spoiled+1)
      g.block(g.state.inked ? 'Only the tip of a blue tail prints at the edge of the sheet. The paper guide sits crooked.' :
        'A blank sheet slides out. The whale on the block has no ink.')
    }, {meaning:"Operate the printing press.", check:a => (!g.here('press') || !!a.noun && a.noun!=='press') && 'You need the press.'})
  }
})
