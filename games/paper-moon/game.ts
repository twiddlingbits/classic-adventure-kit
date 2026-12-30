import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { wound:false, raised:false, open:false, focused:false, round:false, seam:0, readSheet:false },
  register(g) {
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
    g.action('paste|glue|mend|fix', () => {
      g.state.seam = 1
      g.say('You brush paste along the tear and press the edges together. The seam glistens white.')
    }, {meaning:"Mend a tear with glue.", check:a => a.noun!=='moon' ? 'Paste what?' : g.state.seam>0 && 'The halves are already joined.'})
    g.action('hoist|raise|lift|fly', () => {
      if (g.state.seam<4) {
        g.state.seam = 0
        return g.block('The wet seam peels apart. Both halves fall back on the board beside the paste.')
      }
      g.state.raised = true
      g.say(g.state.open ? 'The paper moon rises over the lake and shields the sky cloth from the lantern.' :
        'The paper moon rises over the lake. A ballerina adjusts her whiskers in its reflection.')
    }, {meaning:"Lift a stage prop into position.", check:a => a.noun!=='moon' ? 'Hoist what?' : g.state.raised ? 'The moon is already up.' :
      g.state.focused && g.state.round ? 'The moon mark is already filled with light.' :
      !g.state.seam && 'The halves slip apart on the board.'})
    g.action('wind', () => {
      g.state.wound = true
      g.say('The key turns. A single polite cymbal confirms the encore.')
    }, {meaning:"Wind up a mechanism.", check:a => a.noun!=='orchestra' ? 'Wind what?' : g.state.wound && 'The key has reached its stop.'})
    g.phrase(/^turn (?:the )?focus ring$/i, () => ({verb:'focus',noun:'lantern'}))
    g.phrase(/^open (?:the )?(?:brass )?(shutter|curtain)$/i, m => m[1].toLowerCase()==='shutter'
      ? {verb:'open-shutter',noun:'lantern'} : {verb:'open-curtain',noun:'cord'})
    g.action('open-shutter', () => {
      g.state.open = true
      g.say('Light spills onto the cloth in a pale blur.')
    }, {meaning:"Open a light shutter.", check:a => a.noun!=='lantern' ? 'Which shutter?' : g.state.open ? 'The shutter is already open.' :
      g.state.raised && 'The paper moon fills the mark.'})
    g.action('focus', () => {
      g.state.focused = true
      g.say(g.state.round ? 'The blur sharpens into a perfect silver moon.' :
        'A sharp five-pointed star lights the cloth. The mice have rehearsed for a full moon.')
    }, {meaning:"Bring a projection into focus.", check:a => a.noun!=='lantern' ? 'Focus what?' : g.state.focused ? 'The edge is already sharp.' :
      g.state.raised ? 'The paper moon fills the mark.' : !g.state.open && 'There is no image to judge with the shutter closed.'})
    g.action('turn-mask|turn', () => {
      g.state.round = true
      g.say(g.state.focused && !g.state.raised ? 'The wheel clicks over. A silver disc takes the place of the star.' :
        'The wheel clicks into the round setting.')
    }, {meaning:"Turn a wheel or change a mask.", check:a => a.noun!=='lantern' ? 'Turn what?' : g.state.round && 'The wheel is already set to the circle.'})
    g.action('open-curtain|pull|tug', () => {
      g.data.score = g.state.wound ? 15 : 10
      g.end('victory','The curtain sweeps back. Twenty mice glide across the moonlit lake on a single satin ribbon. ' +
        (g.state.wound ? 'At the encore the smallest swan skates out alone. She has saved you a bow.' :
          'In the front row a cat quietly takes off his hat.'))
    }, {meaning:"Pull a curtain cord.", check:a => a.noun!=='cord' ? 'Where is the curtain cord?' :
      g.state.raised || (g.state.focused && g.state.round) ? undefined : g.state.focused ?
      'The stage manager counts five points on the star, then draws a circle in the air. The curtain stays shut.' :
      'The stage manager steps on the cord. A pink paw traces a full moon in the air.'})
    for (const v of g.verbs.values()) if (!v.free) v.timedRefusal = true
  }
})
