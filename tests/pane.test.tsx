import { config } from '../config.mjs'
import { expect, test } from 'claude-code/testing'
import { readSketch } from '../scripts/sketch.mjs'

const pane = (placement: 'dock' | 'full', bodyColumns: number) => ({
  plugin: 'conga', component: 'Pane', requestId: 'conga', surface: 'desktop',
  props: { title: 'Claude Conga', isFocused: false, bodyColumns, placement, scroll: { offset: 0, bodyRows: 40 }, view: {} },
}) as const

const three = [1, 2, 3].flatMap(i => [`000${i}-full.png`, `000${i}-small.png`])
const files = (on: any, bytes: number, opened: any[], names = three, isInstalled = false, notes: string[] = []) => {
  on('fs.list', (_: any, e: any) => { if (isInstalled && e.path.endsWith('/data/turns')) throw new Error('no such folder'); return listed })
  const listed = ({ value: names.map(name => ({ name, kind: 'file', size: bytes, isLink: false, mtimeMs: 0 })) })
  on('fs.read', () => ({ value: { base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' } }))
  on('fs.write', (_: any, e: any) => { if (e.path.endsWith('debug.json')) notes.push(JSON.stringify(e)); return { value: undefined } })
  on('ui.open', (_: any, e: any) => { opened.push(e); return { value: { isPlaced: true } } })
}

const settle = async () => { for (let i = 0; i < 300; i++) await Promise.resolve() }

test('the panel opens on just a Start button, and the first piece carries on from the starter', async ($, on) => {
  const { asked, ran } = world(on, [], [])
  const ui = await $.ui.mount(pane('dock', 90))
  expect((await ui.findAll({ type: 'Image' })).map((i: any) => i.props.alt)).toEqual([])
  expect((await ui.findAll({ type: 'Button' })).map((b: any) => b.props.label)).toEqual(['Get In Line'])
  await ui.press({ key: 'start' })
  expect(ran[0].join(' ')).toMatch(/starter/)
  expect(await say($, 'a whale')).toMatch(/Version 1 is ready/)
  expect(asked[0].promptMessages[0].content.filter((c: any) => c.type === 'image').length).toBe(1)
})

test('Share shows the whole conga line with nothing over it, and Start leads to the next turn', async ($, on) => {
  const { ran, opened } = world(on, [], ['0001.png', '0002.png', ...three])
  on('ui.close', () => ({ value: undefined }))
  await $.command.run({ command: 'conga', args: '' } as any)
  const ui = await $.ui.mount(pane('dock', 90))
  await ui.press({ key: 'start' })
  await say($, 'a whale')
  const above = await $.ui.mount(band)
  await above.press({ key: 'submit' })
  await ui.redraw(); await above.redraw()
  expect(ran.at(-1)!.join(' ')).toMatch(/line.mjs add .*v1-full.png/)
  expect((await ui.findAll({ type: 'Button' })).length).toBe(0)
  expect((await ui.findAll({ type: 'Image' })).length).toBe(3)
  expect(await ui.find({ type: 'Text' })).toBeUndefined()
  await above.press({ key: 'open' })
  await ui.redraw()
  expect(opened.length).toBe(2) // by /conga, then by Start
  await ui.press({ key: 'start' }); await ui.redraw()
  expect(ran.at(-1)!.join(' ')).toMatch(/prepare .*pieces\/0002.png/)
  expect((await ui.findAll({ type: 'Image' })).length).toBe(1)
  // Full screen during a turn must not give the conga line away either.
  await ui.unmount()
  const full = await $.ui.mount(pane('full', 200))
  expect((await full.findAll({ type: 'Image' })).length).toBe(1)
})

test('the game bar keeps out of a session until /conga is typed, then stays, with Start between turns', async ($, on) => {
  world(on, [])
  on('ui.close', () => ({ value: undefined }))
  const bar = await $.ui.mount(band)
  expect(await bar.find({ key: 'bar' })).toBeUndefined()
  expect((await bar.findAll({ type: 'Button' })).length).toBe(0)
  await $.command.run({ command: 'conga', args: '' } as any); await settle()
  const look = async () => { await bar.redraw(); const { label, endsAt } = (await bar.find({ key: 'bar' }))!.props.props as any; return [label, endsAt === null ? 'no clock' : 'clock', ...(await bar.findAll({ type: 'Button' })).map((b: any) => b.props.label)].join(', ') }
  const idle = '🪩 Claude Conga, no clock, Start'
  expect(await look()).toBe(idle)
  await bar.press({ key: 'open' })
  expect(await look()).toBe(idle)
  const ui = await $.ui.mount(pane('dock', 90))
  await ui.press({ key: 'start' })
  expect(await look()).toBe('Ready for you to start drawing, clock, Dev, Cancel turn')
  await bar.press({ key: 'cancel' })
  expect(await look()).toBe(idle)
  await ui.redraw(); await ui.press({ key: 'start' })
  await say($, 'a whale')
  expect(await look()).toBe('Keep going or share it., clock, Dev, Share, Cancel turn')
  await bar.press({ key: 'submit' })
  expect(await look()).toBe(idle)
})

test('when time runs out the latest version is submitted, or the turn is a pass', async ($, on) => {
  const { ran, timers } = world(on, [])
  const ui = await $.ui.mount(pane('dock', 90))
  await ui.press({ key: 'start' })
  timers.at(-1)!.go(); await settle(); await ui.redraw()
  expect(ran.some(r => r.includes('add'))).toBe(false)
  await ui.press({ key: 'start' })
  await say($, 'a whale')
  timers.filter(t => t.ms === config.turnMs).at(-1)!.go(); await settle(); await ui.redraw()
  expect(ran.some(r => r.includes('add'))).toBe(true)
  expect(await ui.find({ key: 'start' })).toBeUndefined() // the conga line is on show
})

test('only shapes get through the shorthand', () => {
  expect(readSketch('shape red M0 0"/><script>x</script>L9 9\nshape red M0 0L9 9Z\nshape url(x) M0 0L9 9Z\noval red 1 2 3').length).toBe(1)
})

test('an installed copy keeps the conga line in the plugin data folder, not in its own', async ($, on) => {
  const { ran } = world(on, [], [], undefined, true)
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: '/kept/conga' } }))
  const ui = await $.ui.mount(pane('dock', 90))
  await ui.press({ key: 'start' })
  expect(ran[0].at(-1)!.startsWith('/kept/conga/inked/turns/')).toBe(true)
  expect(ran[0].join(' ')).toMatch(/starter.first.txt/)
})

const typed = (text: string, more = {}) => ({ text, wait: false, origin: { kind: 'composer' }, ...more }) as any
const PAGE = '# a plan\nlimb red 40 M100 0L200 300\nshape blue spots M200 200L400 200L300 500Z\noval tan 300 300 80 60\n'

/** Stands in for the disk, Claude and the renderer. */
const world = (on: any, answers: { text?: string; shot?: object }[], names?: string[], whileDrawing = async () => {}, isInstalled = false, whileInking = async () => {}, holdsZero = false, whilePreparing = async () => {}) => {
  const asked: any[] = [], opened: any[] = [], ran: string[][] = [], words: string[] = [], chat: string[] = [], toClaude: string[] = [], notes: string[] = [], timers: { ms: number; go: () => void }[] = []
  files(on, 20_000, opened, names, isInstalled, notes)
  on('clock.now', () => ({ value: 1000 }))
  on('clock.after', (_: any, e: any) => (e.ms === 0 && !holdsZero ? { value: undefined } : new Promise(go => timers.push({ ms: e.ms, go: () => go({ value: undefined }) }))))
  on('process.run', async (_: any, e: any) => (ran.push([...e.argv]), e.argv.includes('render') && await whileInking(), e.argv.includes('prepare') && await whilePreparing(), { value: { exitCode: 0, stderr: '', stdout: JSON.stringify(!e.argv.includes('render') ? { ok: true } : answers[asked.length - 1]?.shot ?? { ok: true, totalMs: 1, joinMatch: 1 }) } }))
  on('model.complete', async (_: any, e: any) => { asked.push(e); await whileDrawing(); return { value: { isAnswered: true, text: answers[asked.length - 1]?.text ?? PAGE, usage: { output_tokens: 1 } } } })
  on('prompt.submit', (_: any, e: any) => { chat.push(e.text); return { text: e.text } })
  on('turn.start', (_: any, e: any) => ({ turnId: e.turnId }))
  on('turn.step', async function* (_: any, e: any) { toClaude.push(e.turnId); yield { kind: 'text', index: 0, text: 'I am Claude' }; return { turnId: e.turnId, index: 0, answer: 'I am Claude', toolUses: [], stopReason: 'end_turn', usage: null } })
  on('ui.toast', () => ({ value: undefined }))
  on('prompt.suggest', (_: any, e: any) => { words.push(e.text); return { isShown: true } })
  return { asked, opened, ran, words, chat, timers, toClaude, notes }
}

const band = { plugin: 'conga', component: 'AbovePrompt', requestId: 'band', surface: 'desktop', props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 90, scroll: { offset: 0, bodyRows: 10 }, view: {} } } as any

let ids = 0
/** What the app does with a message: submit it, then run its chat turn. */
const say = async ($: any, text: string, more = {}) => {
  const entered = await $.prompt.submit(typed(text, more))
  if (entered.drop) return entered.drop
  const turnId = `t${++ids}`
  await $.turn.start({ text: entered.text, turnId })
  let reply = ''
  for await (const chunk of $.turn.step({ turnId, index: 0, model: 'x', messageCount: 1 })) if (chunk.kind === 'text') reply += chunk.text
  return reply
}

test('during a turn the game answers in the chat and Claude is not asked', async ($, on) => {
  const { asked, toClaude } = world(on, [])
  expect(await say($, 'hello')).toBe('I am Claude')
  const ui = await $.ui.mount(pane('dock', 90))
  await ui.press({ key: 'start' })
  expect(await say($, 'a whale')).toMatch(/Version 1 is ready/)
  expect(asked.length).toBe(1)
  expect(asked[0].prompt).toMatch(/a whale/)
  expect(toClaude.length).toBe(1)
  expect(await say($, 'Claude, is this working?')).toBe('I am Claude')
  expect(asked.length).toBe(1)
  expect(await say($, 'bigger')).toMatch(/Version 2 is ready/)
})

test('a failed version keeps the last good picture, and only the chat says why', async ($, on) => {
  world(on, [{}, { shot: { ok: false, error: 'The page drew nothing.' } }])
  const ui = await $.ui.mount(pane('dock', 90))
  await ui.press({ key: 'start' })
  await say($, 'a whale')
  expect(await say($, 'bigger')).toMatch(/drew nothing. Version 1 is still there/)
  await ui.redraw()
  // The panel holds the picture alone; the words are in the chat.
  expect(await ui.find({ type: 'Image' })).toBeDefined()
  expect(await ui.find({ type: 'Text' })).toBeUndefined()
})
