import { config } from '../config'
import { expect, test } from 'claude-code/testing'
import { readSketch } from '../hooks/sketch'

const pane = (placement: 'dock' | 'full', bodyColumns: number) => ({
  plugin: 'conga', component: 'Pane', requestId: 'conga', surface: 'desktop',
  props: { title: 'Claude Conga', isFocused: false, bodyColumns, placement, scroll: { offset: 0, bodyRows: 40 }, view: {} },
}) as const

/** The mark on a turn made ready ahead, kept from one test to the next when a world is told to. */
let ready = ''
/** How many pieces of the shared line this computer has. */
let held = 0
const three = [1, 2, 3].flatMap(i => [`000${i}-full.png`, `000${i}-small.png`])
const files = (on: any, bytes: number, opened: any[], names = three, isInstalled = false, seen: { jobs: any[]; read: string[]; wrote: string[]; server?: string }) => {
  on('fs.list', (_: any, e: any) => { if (isInstalled && e.path.endsWith('/data/turns')) throw new Error('no such folder'); return listed })
  const listed = ({ value: names.map(name => ({ name, kind: 'file', size: bytes, isLink: false, mtimeMs: 0 })) })
  on('fs.exists', (_: any, e: any) => ({ value: held > 0 || !e.path.endsWith('line.json') }))
  for (const change of ['fs.copy', 'fs.rename', 'fs.remove']) on(change, (_: any, e: any) => { if (change === 'fs.remove' && e.path.endsWith('/ready')) ready = ''; return { value: undefined } })
  on('fs.stat', () => ({ value: { kind: 'file', size: 1, mtimeMs: 0, isLink: false } }))
  on('fs.read', (_: any, e: any) => (seen.read.push(e.path), { value: e.path.endsWith('/plugin.json') ? '{"version":"0.1.2"}' : e.path.endsWith('server.txt') ? seen.server ?? 'none' : e.path.endsWith('/ready') ? ready : e.path.endsWith('page.html') ? '/*GIVEN*/null' : e.path.endsWith('line.json') && !names.length ? JSON.stringify({ pieces: Array(held || 1).fill({}), height: 1080 }) : e.as !== 'bytes' ? 'limb red 9 M0 0L9 9' : { base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' } }))
  on('fs.write', (_: any, e: any) => {
    seen.wrote.push(e.path)
    if (e.path.endsWith('/ready')) ready = e.data ?? e.text ?? e.content
    if (e.path.endsWith('/page.html')) seen.jobs.push(JSON.parse(e.data ?? e.text ?? e.content))
    return { value: undefined }
  })
  on('ui.open', (_: any, e: any) => { opened.push(e); return { value: { isPlaced: true } } })
}

const settle = async () => { for (let i = 0; i < 300; i++) await Promise.resolve() }

test('the panel opens on just a Start button, and the first piece carries on from the starter', async ($, on) => {
  const { asked, jobs, read } = world(on, [], [])
  const ui = await $.ui.mount(pane('dock', 90))
  expect((await ui.findAll({ type: 'Image' })).map((i: any) => i.props.alt)).toEqual(['Claude Conga'])
  expect((await ui.findAll({ type: 'Button' })).map((b: any) => b.props.label)).toEqual(['Get In Line'])
  await ui.press({ key: 'start' })
  expect(jobs[0].job).toBe('start')
  expect(read.some(f => f.endsWith('/starter/first.txt'))).toBe(true)
  expect(await say($, 'a whale')).toMatch(/Your drawing is ready/)
  expect(asked[0].promptMessages[0].content.filter((c: any) => c.type === 'image').length).toBe(1)
})

test('Share shows the whole conga line with nothing over it, and Start leads to the next turn', async ($, on) => {
  const { jobs, read, opened } = world(on, [], ['0001.png', '0002.png', ...three])
  on('ui.close', () => ({ value: undefined }))
  await $.command.run({ command: 'conga', args: '' } as any)
  const ui = await $.ui.mount(pane('dock', 90))
  await ui.press({ key: 'start' })
  await say($, 'a whale')
  const above = await $.ui.mount(band)
  await above.press({ key: 'submit' })
  await ui.redraw(); await above.redraw()
  expect(jobs.at(-1)!.job).toBe('join')
  expect(read.some(f => f.endsWith('/v1-full.png'))).toBe(true)
  expect((await ui.findAll({ type: 'Button' })).length).toBe(0)
  expect((await ui.findAll({ type: 'Image' })).length).toBe(3)
  expect(await ui.find({ type: 'Text' })).toBeUndefined()
  await above.press({ key: 'open' })
  await ui.redraw()
  expect(opened.length).toBe(2) // by /conga, then by Start
  await ui.press({ key: 'start' }); await ui.redraw()
  expect(jobs.at(-1)!.job).toBe('start')
  expect(read.some(f => f.endsWith('/pieces/0002.png'))).toBe(true)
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
  await bar.redraw()
  expect(await bar.find({ key: 'bar' })).toBeUndefined() // the start screen is up, and has the button
  await ui.redraw(); await ui.press({ key: 'start' })
  await say($, 'a whale')
  expect(await look()).toBe('Keep going or share it., clock, Dev, Share, Cancel turn')
  await bar.press({ key: 'submit' })
  expect(await look()).toBe(idle)
})

test('a turn is made ready while the start screen shows', async ($, on) => {
  const { timers, jobs } = world(on, [])
  await $.ui.mount(pane('dock', 90))
  timers.filter(t => t.ms === 500).at(-1)!.go(); for (let i = 0; i < 20 && !ready; i++) await settle()
  expect([jobs.length, ready !== '']).toEqual([1, true])
})

test('a session that woke up uses the turn made ready before, and Start on the start screen gets in line', async ($, on) => {
  const { jobs, opened, timers } = world(on, [], undefined, false, true)
  on('ui.close', () => ({ value: undefined }))
  await $.command.run({ command: 'conga', args: '' } as any)
  const bar = await $.ui.mount(band), ui = await $.ui.mount(pane('dock', 90))
  const label = async () => { await settle(); await bar.redraw(); return (await bar.find({ key: 'open' }))!.props.label }
  await ui.post({ isStill: false }, { in: 'pulse' })
  await settle(); await bar.redraw()
  expect([await bar.find({ key: 'bar' }), await bar.find({ key: 'open' })]).toEqual([undefined, undefined]) // the panel has the button
  timers.filter(t => t.ms === 1600).at(-1)!.go() // the panel was hidden, so nothing more is heard from it
  expect(await label()).toBe('Start')
  await ui.post({ isStill: false }, { in: 'pulse' })
  await ui.redraw(); await ui.press({ key: 'start' }); await settle(); await bar.redraw(); await ui.redraw()
  expect(await bar.find({ key: 'cancel' })).toBeDefined()
  expect([jobs.length, opened.length, ready]).toEqual([0, 1, ''])
})

test('when time runs out the latest version is submitted, or the turn is a pass', async ($, on) => {
  const { jobs, timers } = world(on, [])
  const ui = await $.ui.mount(pane('dock', 90))
  await ui.press({ key: 'start' })
  timers.at(-1)!.go(); await settle(); await ui.redraw()
  expect(jobs.some(j => j.job === 'join')).toBe(false)
  await ui.press({ key: 'start' })
  await say($, 'a whale')
  timers.filter(t => t.ms === config.turnMs).at(-1)!.go(); await settle(); await ui.redraw()
  expect(jobs.some(j => j.job === 'join')).toBe(true)
  expect(await ui.find({ key: 'start' })).toBeUndefined() // the conga line is on show
})

test('a player gives a name before their first turn, and is never asked again', async ($, on) => {
  const kept: any = { name: undefined }
  world(on, [], undefined, false, false, undefined, kept)
  const ui = await $.ui.mount(pane('dock', 90))
  const shown = async (alt: string) => (await ui.findAll({ type: 'Svg' })).some((s: any) => s.props.alt === alt)
  expect(await shown('Your Name')).toBe(true)
  await ui.pointer({ type: 'down', x: 1, y: 0, button: 'left', in: 'name' } as any); await settle(); await ui.redraw()
  expect(await shown('Your Name')).toBe(false) // gone at a click
  expect(await ui.find({ type: 'Input' })).toBeUndefined() // the app's own field brings a button of its own
  expect(await ui.find({ key: 'start' })).toBeUndefined()
  const type = async (...keys: string[]) => { for (const key of keys) await ui.key({ key, in: 'name' }); await settle(); await ui.redraw() }
  await type('space', 'D', 'o')
  expect(await ui.find({ key: 'start' })).toBeUndefined()
  await type('x', 'backspace', 't')
  await ui.press({ key: 'start' }); await settle()
  expect(kept.name).toBe('Dot')
  const bar = await $.ui.mount(band)
  await bar.press({ key: 'cancel' }); await ui.redraw()
  expect([await ui.find({ key: 'name' }), !!(await ui.find({ key: 'start' }))]).toEqual([undefined, true])
})

test('only shapes get through the shorthand', () => {
  expect(readSketch('shape red M0 0"/><script>x</script>L9 9\nshape red M0 0L9 9Z\nshape url(x) M0 0L9 9Z\noval red 1 2 3').length).toBe(1)
})

test('an installed copy keeps the conga line in the plugin data folder, not in its own', async ($, on) => {
  const { wrote } = world(on, [], [], true)
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: '/kept/conga' } }))
  on('http.fetch', () => ({ value: { status: 200, ok: true, headers: {}, text: '{"ticket":"t1","stripHeight":100,"msLeft":60000,"from":null}' } }))
  const ui = await $.ui.mount(pane('dock', 90))
  await ui.press({ key: 'start' })
  expect(wrote.length > 0 && wrote.every(f => f.startsWith('/kept/conga/inked/'))).toBe(true)
})

test('with a server, a player waits in line, takes the turn when it comes, and shares only shapes', async ($, on) => {
  const { jobs, timers } = world(on, [], [], false, false, 'http://conga.test'), calls: string[] = [], bodies: any[] = []
  on('ui.close', () => ({ value: undefined }))
  let ahead = 1, letStart = () => {}, live: any = null
  const starting = new Promise<void>(go => { letStart = go })
  const pieces = [{ n: 1, stripHeight: 100 }]
  on('http.fetch', async (_: any, e: any) => {
    const call = `${e.init?.method ?? 'GET'} ${e.url.replace('http://conga.test', '')}`, answer = (status: number, said: any) => ({ value: { status, ok: status < 300, headers: {}, text: JSON.stringify(said) } })
    if (call === 'POST /keys') return answer(200, { key: 'a key' })
    if (!call.startsWith('GET')) expect(e.init.headers['X-Conga-Key']).toBe('a key')
    calls.push(call); bodies.push(e.init?.body && JSON.parse(e.init.body))
    if (call.endsWith('/start')) await starting
    if (call.endsWith('/turns')) return ahead ? answer(202, { ahead }) : answer(200, { ticket: 't1', stripHeight: 100, msLeft: 60_000, from: 'limb red 9 M0 0L9 9' })
    if (call.endsWith('/lines/1')) return answer(200, { pieces, live, taken: live && 'someone' })
    if (call.includes('/sketches')) return answer(200, { pieces: pieces.map(p => ({ ...p, sketch: 'limb red 9 M0 0L9 9' })) })
    return answer(200, { msLeft: config.turnMs })
  })
  {
    await $.command.run({ command: 'conga', args: '5412' } as any)
    const ui = await $.ui.mount(pane('dock', 90)), bar = await $.ui.mount(band)
    await ui.press({ key: 'start' }); await settle(); await bar.redraw()
    expect(((await bar.find({ key: 'bar' }))!.props.props as any).label).toBe('1 person is ahead of you.')
    await ui.redraw()
    expect(await ui.find({ key: 'start' })).toBe(undefined) // only words while they wait
    ahead = 0
    timers.filter(t => t.ms === config.askMs).at(-1)!.go(); await settle(); await bar.redraw()
    await bar.press({ key: 'take' }); await settle(); await bar.redraw()
    expect([await bar.find({ key: 'take' }), await bar.find({ key: 'leave' })]).toEqual([undefined, undefined]) // nothing to press while it starts
    letStart(); await settle()
    expect(calls).toContain('POST /rooms/CONGA-5412/turns/t1/start')
    timers.filter(t => t.ms === config.hereMs).at(-1)!.go(); await settle()
    expect(calls.at(-1)).toBe('POST /rooms/CONGA-5412/turns/t1/here')
    await say($, 'a whale'); await bar.redraw()
    await bar.press({ key: 'submit' }); await settle()
    expect(bodies.filter((_, i) => calls[i].endsWith('/t1/sketch')).at(-1).isDone).toBe(true) // for those looking on
    const sent = bodies[calls.indexOf('POST /rooms/CONGA-5412/turns/t1/piece')].sketch
    expect(sent).toMatch(/limb red 40/)
    expect(sent.includes('a plan')).toBe(false)
    expect(jobs.at(-1)!.job).toBe('add')
    // Someone else shares while the line is on screen: their piece is fetched and shown.
    const next = async (ms: number) => { // the next look at the server, once the last one is over
      const waits = () => timers.filter(t => [config.watchMs, config.liveMs, config.drawingMs].includes(t.ms))
      const last = waits().at(-1)!, count = waits().length
      expect(last.ms).toBe(ms)
      last.go()
      for (let i = 0; i < 20 && waits().length === count; i++) await settle()
      await ui.redraw()
    }
    await ui.post({ isStill: false }, { in: 'pulse' }); await ui.redraw(); for (let i = 0; i < 10; i++) await settle()
    const before = jobs.length
    pieces.push({ n: 2, stripHeight: 100 })
    await next(config.watchMs)
    expect(jobs.length).toBeGreaterThan(before)
    // While someone else draws, their sketch shows in pencil under the line; once shared it goes.
    live = { sketch: 'limb red 9 M0 0L9 9', stripHeight: 100 }; held = pieces.length
    await next(config.watchMs)
    expect(await ui.find({ key: 'sketch' })).toBeDefined()
    const inks = jobs.filter(j => j.job === 'draw').length
    await next(config.drawingMs)
    expect(jobs.filter(j => j.job === 'draw').length).toBe(inks)
    live = { ...live, isDone: true }
    await next(config.drawingMs); for (let i = 0; i < 5; i++) await settle()
    expect(jobs.filter(j => j.job === 'draw').length).toBe(inks + 1) // Claude has stopped drawing, so it is inked, once
    await next(config.liveMs)
    expect(jobs.filter(j => j.job === 'draw').length).toBe(inks + 1)
    live = null; pieces.push({ n: 3, stripHeight: 100 })
    await next(config.liveMs)
    expect(await ui.find({ key: 'sketch' })).toBe(undefined)
    held = 0
    // Back on the start screen, nobody is looking, so the server is not asked.
    await bar.redraw(); await bar.press({ key: 'open' }); await settle(); await ui.redraw()
    const asked = calls.length
    await next(config.watchMs)
    expect(calls.length).toBe(asked)
  }
})

const typed = (text: string, more = {}) => ({ text, wait: false, origin: { kind: 'composer' }, ...more }) as any
const PAGE = '# a plan\nlimb red 40 M100 0L200 300\nshape blue spots M200 200L400 200L300 500Z\noval tan 300 300 80 60\n'

/** Stands in for the disk, Claude and Chrome. */
const world = (on: any, answers: { text?: string; error?: string }[], names?: string[], isInstalled = false, isKept = false, server?: string, kept: Record<string, unknown> = {}) => {
  if (!isKept) ready = ''
  const asked: any[] = [], opened: any[] = [], toClaude: string[] = [], timers: { ms: number; go: () => void }[] = [], seen = { jobs: [] as any[], read: [] as string[], wrote: [] as string[], server }
  files(on, 20_000, opened, names, isInstalled, seen)
  if (!('name' in kept)) kept.name = 'Dot'
  on('store.get', (_: any, e: any) => ({ value: kept[e.key] }))
  on('store.set', (_: any, e: any) => { kept[e.key] = e.value; return { value: undefined } })
  on('store.delete', (_: any, e: any) => { delete kept[e.key]; return { value: undefined } })
  on('clock.now', () => ({ value: 1000 }))
  on('clock.after', (_: any, e: any) => (e.ms === 0 ? { value: undefined } : new Promise(go => timers.push({ ms: e.ms, go: () => go({ value: undefined }) }))))
  on('process.run', () => {
    const error = seen.jobs.at(-1).job === 'draw' && answers[asked.length - 1]?.error
    return { value: { exitCode: 0, stderr: '', stdout: `CONGA${JSON.stringify(error ? { ok: false, error } : { ok: true, files: {} })}CONGA` } }
  })
  on('model.complete', async (_: any, e: any) => { asked.push(e); return { value: { isAnswered: true, text: answers[asked.length - 1]?.text ?? PAGE, usage: { output_tokens: 1 } } } })
  on('prompt.submit', (_: any, e: any) => ({ text: e.text }))
  on('turn.start', (_: any, e: any) => ({ turnId: e.turnId }))
  on('turn.step', async function* (_: any, e: any) { toClaude.push(e.turnId); yield { kind: 'text', index: 0, text: 'I am Claude' }; return { turnId: e.turnId, index: 0, answer: 'I am Claude', toolUses: [], stopReason: 'end_turn', usage: null } })
  on('ui.toast', () => ({ value: undefined }))
  on('prompt.suggest', () => ({ isShown: true }))
  return { asked, opened, timers, toClaude, ...seen }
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
  expect(await say($, 'a whale')).toMatch(/Your drawing is ready/)
  expect(asked.length).toBe(1)
  expect(asked[0].prompt).toMatch(/a whale/)
  expect(toClaude.length).toBe(1)
  expect(await say($, 'Claude, is this working?')).toBe('I am Claude')
  expect(asked.length).toBe(1)
  expect(await say($, 'bigger')).toMatch(/Your drawing is ready/)
})

test('a failed version keeps the last good picture, and only the chat says why', async ($, on) => {
  world(on, [{}, { error: 'The page drew nothing.' }])
  const ui = await $.ui.mount(pane('dock', 90))
  await ui.press({ key: 'start' })
  await say($, 'a whale')
  expect(await say($, 'bigger')).toMatch(/drew nothing. Your last drawing is still there/)
  await ui.redraw()
  // The panel holds the picture alone; the words are in the chat.
  expect(await ui.find({ type: 'Image' })).toBeDefined()
  expect(await ui.find({ type: 'Text' })).toBeUndefined()
})

test('an old copy offers Update in place of Get In Line, and a computer that cannot play says why', async ($, on) => {
  const { timers } = world(on, [], [], true)
  on('ui.close', () => ({ value: undefined }))
  let platform = 'windows'
  on('session.info', () => ({ value: { platform } }) as any)
  on('http.fetch', (_: any, e: any) => ({ value: { status: 200, ok: true, headers: {}, text: e.url.endsWith('/version') ? '{"newest":"99.0.0","least":"0.0.1"}' : '{"pieces":[]}' } }))
  await $.command.run({ command: 'conga', args: '' } as any)
  const ui = await $.ui.mount(pane('dock', 90)), label = async () => (await ui.find({ key: 'start' }))!.props.label
  expect(await label()).toBe('Try Again')
  platform = 'macos'
  await ui.press({ key: 'start' }); await settle(); await ui.redraw()
  expect(await label()).toBe('Update')
  // The same in the bar, once the panel is no longer heard from.
  const bar = await $.ui.mount(band)
  timers.filter(t => t.ms === 1600).at(-1)!.go()
  await settle(); await bar.redraw()
  expect([(await bar.find({ key: 'open' }))?.props.label, ((await bar.find({ key: 'bar' }))?.props.props as any)?.label]).toEqual(['Update', 'Claude Conga needs to be updated.'])
})
