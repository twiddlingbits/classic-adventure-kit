import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import test, { type TestContext } from 'node:test'
import { stripVTControlCharacters } from 'node:util'
import { render } from '../cli/ansi.ts'
import { host } from '../cli/host.ts'
import kite from '../games/kite-line/game.cak.ts'
import { createSession } from '../src/runtime.ts'

const root = resolve(import.meta.dirname, '..')
const game = join(root, 'games/kite-line/game.cak.ts')

function scratch(t: TestContext) {
  const parent = join(root, '.local')
  mkdirSync(parent, { recursive: true })
  const dir = mkdtempSync(join(parent, 'shell-review-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function cli(cwd: string, args: string[], input = '') {
  const result = spawnSync(process.execPath, [join(root, 'cli/main.ts'), ...args], {
    cwd, input, encoding: 'utf8', timeout: 10000, windowsHide: true
  })
  assert.ifError(result.error)
  return result
}

test('game IDs and slot names cannot overwrite one another across games', t => {
  const folder = scratch(t)
  const games = ['kite', 'kite--line', 'KITE'].map(id => host(createSession({ ...kite, id }), folder))
  const slots = ['line--one', 'one', 'line--one']
  for (const [i, shell] of games.entries()) {
    shell.start()
    for (let j = 0; j < i; j++) shell.input('wait')
    shell.input('save ' + slots[i])
    shell.input('restart')
  }
  for (const [i, shell] of games.entries()) {
    assert.match(shell.input('load ' + slots[i])!.text, /restored/i)
    assert.equal(shell.view().turn, i)
  }
})

test('a piped ANSI fallback can restore a plain-shell ending and shows the outcome', t => {
  const dir = scratch(t)
  const plain = cli(dir, ['play', game, '--plain', '--saves', dir],
    'take kite\r\nopen gate\r\nsouth\r\nsave ending\r\n')
  assert.equal(plain.status, 0, plain.stderr)
  assert.match(plain.stdout, /I got the kite\.[\s\S]+VICTORY[\s\S]+Saved\./)
  const resumed = cli(dir, ['play', game, '--ansi', '--saves', dir], 'restore ending\n')
  assert.equal(resumed.status, 0, resumed.stderr)
  assert.doesNotMatch(resumed.stdout, /\x1b/)
  assert.match(resumed.stdout, /Restored\.[\s\S]+VICTORY[\s\S]+RESTART/i)
})

test('a mode flag cannot be consumed as a missing save folder', t => {
  const result = cli(scratch(t), ['play', game, '--saves', '--plain'])
  assert.equal(result.status, 1)
  assert.match(result.stderr, /--saves/)
})

test('QUIT exits even when the program driving the shell keeps stdin open', async t => {
  const dir = scratch(t)
  const child = spawn(process.execPath, [join(root, 'cli/main.ts'), 'play', game, '--plain', '--saves', dir],
    { cwd: dir, timeout: 10000, windowsHide: true })
  let output = ''
  child.stdout.setEncoding('utf8').on('data', chunk => { output += chunk })
  child.stderr.resume()
  child.stdin.write('take kite\nquit\nwait\n')
  const [code] = await once(child, 'close')
  assert.equal(code, 0, 'QUIT should close the shell without waiting for EOF')
  assert.match(output, /I got the kite\./)
  assert.doesNotMatch(output, /Time passes\./)
})

test('a malformed placement cannot pass even when both object and field are misspelled', t => {
  const dir = scratch(t)
  function example(name: string, expect: object) {
    writeFileSync(join(dir, name + '.json'), JSON.stringify({
      name, steps: [{ command: 'wait' }, { command: 'take kite', expect }]
    }))
  }
  example('bad-id', { placements: { kiet: { locaton: 'dunes' } } })
  example('extra-key', { placements: { gate: { location: 'dunes', extra: true } } })
  example('mismatch', { turn: 99 })
  example('unknown', { tiem: 2 })
  example('valid', { turn: 2, placements: { gate: { location: 'dunes' }, kite: 'carried' } })
  const result = cli(dir, ['test', game, dir])
  assert.equal(result.status, 1)
  assert.match(result.stderr, /bad-id\.json/)
  assert.match(result.stderr, /extra-key\.json/)
  assert.match(result.stderr, /mismatch\.json.*Step 2.*take kite[\s\S]*turn expected 99, got 2/)
  assert.match(result.stderr, /unknown\.json[\s\S]*tiem/)
  assert.match(result.stdout, /PASS .*valid\.json/)
  assert.match(result.stdout, /1\/5 walkthroughs passed/)
})

test('editing inside a long word keeps its characters under the ANSI cursor', () => {
  const session = createSession(kite)
  session.start()
  const editor = { draft: 'take a ' + 'b'.repeat(50), cursor: 14, offset: 0 }
  const frame = render(session.getPlayerView(), [], editor, 40, 12)
  const prompt = stripVTControlCharacters(frame).split('\n').at(-1)!
  assert.equal(prompt[2 + editor.cursor], 'b')
  assert.ok(frame.endsWith('\x1b['+frame.split('\n').length+';17H'))
})

test('an ANSI opening error restores the terminal and reaches stderr', () => {
  // Simulate a terminal in a separate process so the test runner never enters raw mode.
  const program = `
    import { playAnsi } from './cli/ansi.ts'
    import { PassThrough } from 'node:stream'
    const input = new PassThrough()
    input.isRaw = false
    input.setRawMode = value => { input.isRaw = value }
    Object.defineProperty(process, 'stdin', { value: input })
    Object.assign(process.stdout, { columns: 80, rows: 24 })
    playAnsi({
      view: () => ({ title: 'Opening test' }),
      start() { throw Error('Opening failed') }
    })
    input.write('\\r')
    if (input.isRaw) throw Error('Terminal still in raw mode')
  `
  const result = spawnSync(process.execPath, ['--input-type=module', '--eval', program],
    { cwd: root, encoding: 'utf8', timeout: 10000, windowsHide: true })
  assert.ifError(result.error)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Opening failed/)
  assert.doesNotMatch(result.stderr, /Terminal still in raw mode/)
  assert.match(result.stdout, /\x1b\[\?1049l/)
})

test('the ANSI pending question appears once and stays visible in scrollback', () => {
  const session = createSession(kite)
  session.start()
  const prompt = 'Which hive?'
  const view = { ...session.getPlayerView(), question:{ prompt, choices: [
    { id: 'red', name: 'red hive' }, { id: 'white', name: 'white hive' }
  ] } }
  const log = [...Array(30).fill('Older replies'), '> examine hive', {text:prompt,withoutPrompt:''}, '']
  for (const offset of [0, 15]) {
    const frame = render(view, log, { draft: 'whte', cursor: 2, offset }, 40, 12)
    const text = stripVTControlCharacters(frame)
    assert.equal(text.match(/Which hive\?/g)?.length, 1)
    assert.match(text, /> whte$/)
    assert.match(frame, /\x1b\[12;5H$/)
  }
})
