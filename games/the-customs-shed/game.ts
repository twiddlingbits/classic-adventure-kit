import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { open:false },
  register(g) {
    g.on('start', () => {
      g.place('ruby','in:chest')
      g.objects.ruby.hidden = true
    })
    g.action('open', () => {
      g.state.open = true
      g.objects.ruby.hidden = false
      g.say(g.objects.ruby.at==='in:chest' ? 'Inside the chest is a ruby.' : 'The chest is empty.')
    }, {check:a => a.noun!=='chest' ? 'Open what?' : g.state.open && 'The lid is open.'})
    g.action('close', () => {
      g.state.open = false
      if (g.objects.ruby.at==='in:chest') g.objects.ruby.hidden = true
      g.say('The lid is closed.')
    }, {check:a => a.noun!=='chest' ? 'Close what?' : !g.state.open && 'The lid is closed.'})
    g.action('put', () => {
      g.place('ruby','in:chest')
      g.say('You put the ruby back in the chest.')
    }, {check:a => (a.noun!=='ruby' || a.target!=='chest' || !g.held('ruby')) ? 'Put what in the chest?' :
      !g.state.open && 'The lid is closed.'})
    g.on('after', a => {
      if (g.here('chest') && (a.verb==='look' || a.verb==='examine' && a.noun==='chest'))
        g.say(g.state.open ? 'The lid is open.' : 'The lid is closed.')
      if (g.room==='quay' && g.held('ruby'))
        g.end('victory','You return to the quay with the missing jewel. Sunlight catches its red facets.')
    })
  }
})

