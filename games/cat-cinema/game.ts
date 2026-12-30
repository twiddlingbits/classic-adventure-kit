import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { unlocked:false, readPoster:false },
  register(g) {
    g.on('start', () => g.rooms.booth.description += ' A red padlock glows on the keypad.')
    g.on('after', a => {
      if (a.verb==='examine' && a.noun==='poster') g.state.readPoster = true
    })
    g.action('journal', () => g.say(g.state.readPoster ? g.objects.poster.description! : 'No notes yet.'), {meaning:"Recall notes from earlier discoveries.", free:true})
    g.action('enter|type|unlock', () => {
      g.state.unlocked = true
      g.location.description = setting.rooms[1].description + ' The padlock is dark. The start button glows.'
      g.say('The padlock blinks out. The start button glows.')
    }, {meaning:"Type a code exactly as written.", literal:true,check:a => !g.here('keypad') ? 'There is no keypad here.' :
      g.state.unlocked ? 'The keypad is already unlocked.' :
      !a.literal ? 'The keypad needs a single code.' :
      a.literal!=='0015' && 'A sharp beep. Four empty digit windows blink beneath the word SHOWTIME.'})
    g.action('start|press', () => {
      g.end('victory','A red dot skitters across the silver screen. A hundred velvet seats flip up at once.')
    }, {meaning:"Start a machine or press its control.", check:a => (!g.here('projector') || a.noun && a.noun!=='projector') ? 'Start what?' :
      !g.state.unlocked && 'The button clicks uselessly. A red padlock flashes on the keypad.'})
  }
})
