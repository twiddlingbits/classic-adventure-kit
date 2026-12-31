import { formatReply, runCommand } from '../src/helpers.ts'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import { defineGame, loadRules } from '../src/index.ts'
import { createSession } from '../src/runtime.ts'

for (const format of ['typescript','json-rules']) {
  test(format+' restores a question after a choice is renamed and rejects unavailable choices',()=>{
    function session(name:string, hidden=false) {
      const scene = {
        id:'tower',title:'Tower',start:'hall',initial:{},
        locations:[{id:'hall',name:'Hall',description:'Two doors.'}],
        objects:[
          {id:'oak',name,at:'hall',description:'Hinges.',hidden},
          {id:'iron',name:'Iron door',at:'hall'}
        ]
      }
      return format==='typescript'
        ? createSession(defineGame({...scene,register(g){g.standard(['examine'])}}))
        : createSession(loadRules(scene))
    }
    const old=session('Oak door')
    old.start()
    assert.equal(runCommand(old, 'examine door').status,'clarify')
    const save=old.snapshot()
    const resumed=session('Carved door')
    resumed.restore(save)
    assert.deepEqual((resumed.getPlayerView().question?.choices ?? []).map(c=>c.name),['Carved door','Iron door'])
    assert.equal(formatReply(runCommand(resumed, '1').parts),'Hinges.')
    assert.equal(save.pending!.choices[0].name,'Oak door')
    assert.throws(()=>session('Carved door',true).restore(save),/pending/i)
    save.pending!.choices[0].id='missing'
    assert.throws(()=>resumed.restore(save),/pending/i)
  })
}
