import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { wound:false, raised:false, open:false, focused:false, round:false, seam:0, readSheet:false },
  register(g) {
    g.standard(['look', 'inventory', 'examine'])
    g.standard(['take', 'drop', 'wait', 'go'], {turns:1})
    g.on('start',()=>{g.data.objective='Put a full moon over the lake and open the curtain. Optional: Wind the orchestra for an encore.'})
    g.on('after',()=>{if(g.state.wound) g.data.objective='Put a full moon over the lake and open the curtain.'})
    function scene() {
      const s = g.state
      g.rooms.wings.description = setting.rooms[0].description +
        (s.raised ? ' A paper moon hangs on its wire above the lake.' :
          ' The paper moon rests on the hoist board beside a brush in a pot of paste.' +
          (!s.open ? ' The moon mark above the lake is empty.' : !s.focused ? ' A smudge of light hangs over the lake.' :
            s.round ? ' A crisp disc of lantern light shines over the lake.' : ' A sharp five-pointed star hangs above the lake.')) +
        (s.readSheet ? ' You recognize the familiar pencil scrawl of your old teacher.' : '')
      g.rooms.booth.description = setting.rooms[1].description + (s.round ? ' The wheel points at a circle.' : ' The wheel points at a star.') +
        (s.raised ? ' The paper moon already fills the moon mark.' : !s.focused ? '' :
          s.round ? ' A full moon shines on the cloth.' : ' A five-pointed star shines on the cloth.')
      g.objects.moon.description = setting.objects.find(o=>o.id==='moon')!.description +
        (s.seam===0 ? ' The two halves lie loose.' : s.seam===4 ? ' A clear dry seam joins the halves.' : ' The paste is still milky.')
    }
    g.on('start',scene)
    g.on('after', a => {
      if (a.verb==='examine' && a.noun==='sheet') g.state.readSheet = true
      scene()
    })
    function dry() {
      if (g.state.seam>0 && g.state.seam<4 && ++g.state.seam===4) g.say('The last bead of paste dries clear. The seam holds.')
      scene()
    }
    g.on('turnEnd',dry)
    g.on('after', a => { if (a.verb==='look' || a.verb==='examine') dry() })
    g.action('paste|glue|mend|fix', a => {
      if (a.noun!=='moon') return g.fail('Paste what?')
      if (g.state.seam>0) return g.fail('The halves are already joined.')
      g.state.seam = 1
      return g.ok('You brush paste along the tear and press the edges together. The seam glistens white.')
    }, {meaning:"Mend a tear with glue.", turns:1})
    g.action('hoist|raise|lift|fly', a => {
      if (a.noun!=='moon') return g.fail('Hoist what?')
      if (g.state.raised) return g.fail('The moon is already up.')
      if (g.state.focused && g.state.round) return g.fail('The moon mark is already filled with light.')
      if (!g.state.seam) return g.fail('The halves slip apart on the board.')
      if (g.state.seam<4) {
        g.state.seam = 0
        return g.fail('The wet seam peels apart. Both halves fall back on the board beside the paste.')
      }
      g.state.raised = true
      return g.ok(g.state.open ? 'The paper moon rises over the lake and shields the sky cloth from the lantern.' :
        'The paper moon rises over the lake. A ballerina adjusts her whiskers in its reflection.')
    }, {meaning:"Lift a stage prop into position.", turns:1})
    g.action('wind', a => {
      if (a.noun!=='orchestra') return g.fail('Wind what?')
      if (g.state.wound) return g.fail('The key has reached its stop.')
      g.state.wound = true
      return g.ok('The key turns. A single polite cymbal confirms the encore.')
    }, {meaning:"Wind up a mechanism.", turns:1})
    g.phrase(/^turn (?:the )?focus ring$/i, () => ({verb:'focus',noun:'lantern'}))
    g.phrase(/^open (?:the )?(?:brass )?(shutter|curtain)$/i, m => m[1].toLowerCase()==='shutter'
      ? {verb:'open-shutter',noun:'lantern'} : {verb:'open-curtain',noun:'cord'})
    g.action('open-shutter', a => {
      if (a.noun!=='lantern') return g.fail('Which shutter?')
      if (g.state.open) return g.fail('The shutter is already open.')
      if (g.state.raised) return g.fail('The paper moon fills the mark.')
      g.state.open = true
      return g.ok('Light spills onto the cloth in a pale blur.')
    }, {meaning:"Open a light shutter.", turns:1})
    g.action('focus', a => {
      if (a.noun!=='lantern') return g.fail('Focus what?')
      if (g.state.focused) return g.fail('The edge is already sharp.')
      if (g.state.raised) return g.fail('The paper moon fills the mark.')
      if (!g.state.open) return g.fail('There is no image to judge with the shutter closed.')
      g.state.focused = true
      return g.ok(g.state.round ? 'The blur sharpens into a perfect silver moon.' :
        'A sharp five-pointed star lights the cloth. The mice have rehearsed for a full moon.')
    }, {meaning:"Bring a projection into focus.", turns:1})
    g.action('turn-mask|turn', a => {
      if (a.noun!=='lantern') return g.fail('Turn what?')
      if (g.state.round) return g.fail('The wheel is already set to the circle.')
      g.state.round = true
      return g.ok(g.state.focused && !g.state.raised ? 'The wheel clicks over. A silver disc takes the place of the star.' :
        'The wheel clicks into the round setting.')
    }, {meaning:"Turn a wheel or change a mask.", turns:1})
    g.action('open-curtain|pull|tug', a => {
      if (a.noun!=='cord') return g.fail('Where is the curtain cord?')
      if (!g.state.raised && !(g.state.focused && g.state.round)) return g.fail(g.state.focused ?
        'The stage manager counts five points on the star, then draws a circle in the air. The curtain stays shut.' :
        'The stage manager steps on the cord. A pink paw traces a full moon in the air.')
      g.data.score = g.state.wound ? 15 : 10
      return g.win('The curtain sweeps back. Twenty mice glide across the moonlit lake on a single satin ribbon. ' +
        (g.state.wound ? 'At the encore the smallest swan skates out alone. She has saved you a bow.' :
          'In the front row a cat quietly takes off his hat.'))
    }, {meaning:"Pull a curtain cord.", turns:1})
  }
})
