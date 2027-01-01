import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { unlocked:false, readPoster:false },
  register(g) {
    g.standard()
    g.on('start', () => { g.locations.booth.description += ' A red padlock glows on the keypad.' })
    g.on('after', a => {
      if (a.verb==='examine' && a.noun==='poster') g.state.readPoster = true
    })
    g.action('journal', () => g.ok(g.state.readPoster ? g.objects.poster.description! : 'No notes yet.'), {meaning:"Recall notes from earlier discoveries.", turns:0})
    g.action('enter|type|unlock', a => {
      if (!g.here('keypad')) return g.fail('There is no keypad here.')
      if (g.state.unlocked) return g.fail('The keypad is already unlocked.')
      if (!a.literal) return g.fail('The keypad needs a single code.')
      if (a.literal!=='0015') return g.fail('A sharp beep. Four empty digit windows blink beneath the word SHOWTIME.')
      g.state.unlocked = true
      g.location.description = setting.locations[1].description + ' The padlock is dark. The start button glows.'
      return g.ok('The padlock blinks out. The start button glows.')
    }, {meaning:"Type a code exactly as written.", literal:true})
    g.action('start|press', a => {
      if (!g.here('projector') || a.noun && a.noun!=='projector') return g.fail('Start what?')
      if (!g.state.unlocked) return g.fail('The button clicks uselessly. A red padlock flashes on the keypad.')
      return g.win('A red dot skitters across the silver screen. A hundred velvet seats flip up at once.')
    }, {meaning:"Start a machine or press its control."})
  }
})
