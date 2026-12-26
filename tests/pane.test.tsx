import { config } from '../config.mjs'
import Bar from '../hooks/bar'
import { expect, test } from 'claude-code/testing'
import { pageFrom, sketchFrom } from '../hooks/draw'
import { readSketch } from '../scripts/sketch.mjs'
import { coverBox, tileBox, tilesToLoad } from '../hooks/layout'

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

for (const [where, hasTool] of [['in the app', true], ['in a terminal', false]] as const)
  test(`the session is named once, after a first piece is shared, ${where}`, async ($, on) => {
    world(on, [], [])
    const tool: string[] = [], command: string[] = []
    on('ui.close', () => ({ value: undefined }))
    on('tool.call', (_: any, e: any) => { if (!hasTool) return { deny: 'no such tool' }; tool.push(e.title); return { result: 'ok' } })
    on('command.run', { command: 'rename' }, (_: any, e: any) => { command.push(e.args); return { text: 'ok' } })
    const open = () => $.command.run({ command: 'conga', args: '' } as any)
    expect((await open()).text).toBe(undefined)
    await settle()
    const ui = await $.ui.mount(pane('dock', 90))
    await ui.press({ key: 'start' }); await say($, 'a whale')
    expect([...tool, ...command]).toEqual([]) // not before a first piece is shared
    const above = await $.ui.mount(band)
    for (let game = 0; game < 2; game++) {
      if (game) { await above.redraw(); await above.press({ key: 'open' }); await ui.redraw(); await ui.press({ key: 'start' }); await say($, 'a whale'); await above.redraw() }
      await above.press({ key: 'submit' }); await settle()
    }
    expect(tool).toEqual(hasTool ? ['🪩 Claude Conga'] : [])
    expect(command).toEqual(hasTool ? [] : ['🪩 Claude Conga'])
  })

test('the panel opens on just a Start button, and the first piece carries on from the starter', async ($, on) => {
  const { asked, ran } = world(on, [], [])
  const ui = await $.ui.mount(pane('dock', 90))
  expect((await ui.findAll({ type: 'Image' })).map((i: any) => i.props.alt)).toEqual(['Paper', 'Disco ball'])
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

test('the empty chat box says what to do, only during a turn', async ($, on) => {
  const { words, timers } = world(on, [])
  const guess = () => $.prompt.suggest({ text: 'run the tests' })
  await guess()
  const ui = await $.ui.mount(pane('dock', 90))
  await ui.press({ key: 'start' })
  timers.find(t => t.ms === 200)!.go(); await settle()
  await guess()
  await say($, 'a whale')
  await guess()
  expect(words).toEqual(['run the tests', 'Describe what comes next', 'Describe what comes next', 'Describe a change, or share it'])
})

test('the game bar follows the drawing', async ($, on) => {
  let bar: any
  const seen: string[] = []
  const look = async () => {
    await bar.redraw()
    const { label, isDrawing } = (await bar.find({ key: 'bar' })).props.props
    seen.push(label + (isDrawing ? '...' : ''))
  }
  world(on, [], undefined, look)
  const ui = await $.ui.mount(pane('dock', 90))
  await ui.press({ key: 'start' })
  bar = await $.ui.mount(band)
  await look()
  await say($, 'a whale')
  await look()
  expect(seen).toEqual(['Ready for you to start drawing', 'Claude is drawing...', 'Keep going or share it.'])
})

test('Dev gives the chat back and stops the clock, then the game carries on', async ($, on) => {
  const { asked, ran, timers } = world(on, [])
  const ui = await $.ui.mount(pane('dock', 90))
  await ui.press({ key: 'start' })
  await say($, 'a whale')
  const bar = await $.ui.mount(band)
  await bar.press({ key: 'dev' })
  expect(await say($, 'fix the bar')).toBe('I am Claude')
  timers.find(t => t.ms === config.turnMs)!.go(); await settle()
  expect(ran.some(r => r.includes('add'))).toBe(false)
  await bar.redraw(); await bar.press({ key: 'dev' })
  expect(await say($, 'bigger')).toMatch(/Version 2 is ready/)
  expect(asked.length).toBe(2)
  timers.filter(t => t.ms === config.turnMs).at(-1)!.go(); await settle()
  expect(ran.some(r => r.includes('add'))).toBe(true)
})

test('a drawing stopped by the clock keeps its whole lines', () => {
  const kept = sketchFrom(PAGE + 'limb green 30 M10 10L50', true) as any
  expect(kept.isCut).toBe(true)
  expect(kept.html).toBe(PAGE.trim())
  expect('error' in sketchFrom('limb red 4', true)).toBe(true)
})

test('only shapes get through the shorthand', () => {
  expect(readSketch('shape red M0 0"/><script>x</script>L9 9\nshape red M0 0L9 9Z\nshape url(x) M0 0L9 9Z\noval red 1 2 3').length).toBe(1)
})

test('the sketch shows in the panel until the ink is on', async ($, on) => {
  const seen: { svgs: number; label?: string }[] = []
  let ui: any
  const sketches = async () => (await ui.findAll({ type: 'Svg' })).filter((s: any) => s.props.alt === "Claude's sketch so far").length
  world(on, [], [], undefined, false, async () => {
    await settle(); await ui.redraw()
    const bar: any = await (await $.ui.mount(band)).find({ type: 'Client' })
    seen.push({ svgs: await sketches(), label: bar?.props.props.label })
  })
  ui = await $.ui.mount(pane('dock', 90))
  await ui.press({ key: 'start' })
  await say($, 'a whale')
  expect(seen).toEqual([{ svgs: 1, label: 'Inking' }])
  await ui.redraw()
  expect(await sketches()).toBe(0)
})

test('an installed copy keeps the conga line in the plugin data folder, not in its own', async ($, on) => {
  const { ran } = world(on, [], [], undefined, true)
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: '/kept/conga' } }))
  const ui = await $.ui.mount(pane('dock', 90))
  await ui.press({ key: 'start' })
  expect(ran[0].at(-1)!.startsWith('/kept/conga/inked/turns/')).toBe(true)
  expect(ran[0].join(' ')).toMatch(/starter.first.txt/)
})

test('an installed game has no Dev button and no made-up count', async ($, on) => {
  world(on, [], [], undefined, true)
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: '/kept/conga' } }))
  const ui = await $.ui.mount(pane('dock', 90)), bar = await $.ui.mount(band)
  expect(JSON.stringify(await ui.findAll({ type: 'Text' }))).not.toMatch(/ahead of you/)
  await ui.press({ key: 'start' }); await bar.redraw()
  expect((await bar.findAll({ type: 'Button' })).map((b: any) => b.props.label)).toEqual(['Cancel turn'])
})

test('the start button is three eighths of the panel wide, and a wide button in shape', async ($, on) => {
  world(on, [])
  const ui = await $.ui.mount(pane('dock', 90))
  const button: any = await ui.find({ key: 'start' })
  const face = JSON.stringify(button).match(/viewBox=\\*"0 0 (\d+) (\d+)/)!
  const { width } = config.fallbackCell
  expect(Number(face[1])).toBe(Math.round(90 * width * 0.375))
  expect(Number(face[2])).toBe(Math.round((90 * width * 0.375) / 4))
  expect(await ui.find({ type: 'Svg', props: { alt: 'Welcome to Claude Conga' } } as any)).toBeDefined()
  expect(await ui.find({ type: 'Image', props: { alt: 'Disco ball' } } as any)).toBeDefined()
  // The count sits just under the button.
  const rows = 40, tall = Number(face[2]) / config.fallbackCell.height
  const under: any = (await ui.findAll({ type: 'Box' })).find((b: any) => b.props.position === 'absolute' && b.props.top > rows / 2)
  expect(JSON.stringify(under)).toMatch(/27 ahead of you/)
  expect(under.props.top).toBeGreaterThan((rows + tall) / 2)
  expect(under.props.top).toBeLessThan((rows + tall) / 2 + 2)
})

test('the turn is made ready while the start screen shows, and used if it still fits', async ($, on) => {
  const { ran, timers } = world(on, [])
  const prepared = () => ran.filter(r => r.includes('prepare')).length
  const readyAhead = async () => { timers.filter(t => t.ms === 500).at(-1)!.go(); await settle() }
  let ui = await $.ui.mount(pane('dock', 90))
  await readyAhead()
  expect(prepared()).toBe(1)
  await ui.redraw(); await readyAhead()
  expect(prepared()).toBe(1) // once is enough
  await ui.press({ key: 'start' }); await settle(); await ui.redraw()
  expect(ran.at(-1)!.join(' ')).toMatch(/mv .*\/ahead\/pieces-0003-png-\d+ .*\/turns\/1000$|mv .*\/ahead\/.* .*\/turns\/1000$/)
  expect(prepared()).toBe(1)
  expect(await ui.find({ type: 'Image' })).toBeDefined()
  await (await $.ui.mount(band)).press({ key: 'cancel' })
  await ui.redraw(); await readyAhead()
  expect(prepared()).toBe(2)
  // A panel of another width needs another strip.
  await ui.unmount()
  ui = await $.ui.mount(pane('dock', 140))
  await ui.press({ key: 'start' }); await settle()
  expect(prepared()).toBe(3)
  expect(ran.at(-1)!.join(' ')).toMatch(/prepare .*\/turns\/1000$/)
})

test('a turn runs edge to edge, measured before or not, and is measured again', async ($, on) => {
  const real = { width: 8.759, height: 20 } // what the desktop app has
  let kept: unknown
  world(on, [])
  on('store.get', () => ({ value: kept }))
  on('store.set', (_: any, e: any) => { kept = e.value; return { value: undefined } })
  const ui = await $.ui.mount(pane('dock', 83))
  await ui.press({ key: 'start' }); await settle(); await ui.redraw()
  const widths = async () => {
    await ui.redraw()
    const picture: any = await ui.find({ type: 'Image' })
    return (picture.props.rows * real.height * 16) / 9 - 83 * real.width
  }
  expect(await widths()).toBeGreaterThan(0)
  const rulers = await ui.findAll({ type: 'Client' })
  expect(rulers.length).toBe(2)
  expect(rulers.every((r: any) => 'loadedAt' in r.props.props)).toBe(true)
})

test('the start button blinks, then says it is loading until the turn is ready', async ($, on) => {
  let ready = () => {}
  const { timers, ran } = world(on, [], undefined, undefined, false, undefined, false, () => new Promise<void>(go => { ready = go }))
  const ui = await $.ui.mount(pane('dock', 90))
  const look = async () => {
    await ui.redraw()
    const face = JSON.stringify(await ui.find({ key: 'start' }))
    return [face.includes('#7d3519') ? 'pressed' : 'orange', face.includes('Loading<') ? 'Loading' + '.'.repeat(face.split('fill-opacity=\\"1\\"').length - 1) : 'Get In Line'].join(' ')
  }
  const seen = [await look()]
  await ui.press({ key: 'start' }); await settle()
  seen.push(await look())
  timers.find(t => t.ms === 150)!.go(); await settle()
  seen.push(await look())
  timers.filter(t => t.ms === 350).at(-1)!.go(); await settle()
  seen.push(await look())
  expect(seen).toEqual(['orange Get In Line', 'pressed Get In Line', 'orange Loading.', 'orange Loading..'])
  await ui.press({ key: 'start' }); await settle()
  expect(ran.length).toBe(1) // a second press meanwhile does nothing
  ready()
  await settle(); await ui.redraw()
  expect(await ui.find({ key: 'start' })).toBeUndefined()
})

for (const works of [true, false])
  test(`the clock never waits, and time running out mid-drawing ${works ? 'shares what Claude was drawing' : 'is a pass if that drawing fails'}`, async ($, on) => {
    let bar: any, refused = ''
    const paused: unknown[] = []
    const w: any = world(on, works ? [] : [{ shot: { ok: false, error: 'The page drew nothing.' } }], undefined, async () => {
      await bar.redraw(); paused.push((await bar.find({ key: 'bar' })).props.props.pausedMs)
      w.timers.find((t: any) => t.ms === config.turnMs).go(); await settle()
      expect(w.ran.some((r: any) => r.includes('add'))).toBe(false) // not cut off
      refused = await say($, 'one more thing')
    }, false, undefined, true)
    const ui = await $.ui.mount(pane('dock', 90))
    await ui.press({ key: 'start' })
    bar = await $.ui.mount(band)
    expect(await say($, 'a whale')).toMatch(works ? /Version 1 is ready/ : /drew nothing/)
    w.timers.find((t: any) => t.ms === 0)?.go(); await settle(); await ui.redraw()
    expect(refused).toMatch(/Time is up/)
    expect(paused).toEqual([null])
    expect(w.ran.some((r: any) => r.includes('add'))).toBe(works)
    expect(!!(await ui.find({ key: 'start' }))).toBe(!works)
    expect(w.timers.filter((t: any) => t.ms === config.turnMs).length).toBe(1)
  })

test('the bar turns orange only for the last 30 seconds', async () => {
  const colors = (left: number, pausedMs: number | null = null) => {
    const el = (type: any) => type
    const seen: string[] = []
    const surface: any = { state: 1, elements: { Box: el('Box'), Text: el('Text') } }
    const walk = (n: any) => { if (Array.isArray(n)) return n.forEach(walk); if (n?.props?.color) seen.push(n.props.color); if (n?.props?.children) walk(n.props.children); if (n?.children) walk(n.children) }
    walk(Bar({ endsAt: Date.now() + left, pausedMs, lastCallMs: config.lastCallMs, label: 'x', isDrawing: false } as any, surface))
    return [...new Set(seen)]
  }
  expect(colors(31_500)).toEqual(['inactive'])
  expect(colors(29_500)).toEqual(['claude'])
  expect(colors(20_000, 20_000)).toEqual(['inactive'])
})

test('after sharing, the view goes to the new piece at the end', async ($, on) => {
  const { timers, notes } = world(on, [])
  const ui = await $.ui.mount(pane('dock', 90))
  await ui.press({ key: 'start' })
  await say($, 'a whale')
  await (await $.ui.mount(band)).press({ key: 'submit' })
  await settle(); await ui.redraw()
  // Of the pictures, those at the end are loaded first, before the view has moved.
  expect(notes.at(-1)).toMatch(/loaded[^0]*0003/)
  expect(notes.some(n => n.includes('landed'))).toBe(false)
  timers.filter(t => t.ms === 100).at(-1)!.go(); await settle()
  expect(notes.at(-1)).toMatch(/landed/)
})

test('full screen stacks the whole conga line', async ($, on) => {
  files(on, 20_000, [])
  on('clock.after', () => ({ value: undefined }))
  const ui = await $.ui.mount(pane('full', 200))
  expect((await ui.findAll({ type: 'Image' })).length).toBe(3)
})

test('over budget, only the pictures in view hold pixels', async ($, on) => {
  files(on, 900_000, [])
  const ui = await $.ui.mount(pane('full', 200))
  expect((await ui.findAll({ type: 'Image' })).length).toBe(2)
})

test('height always decides the fit, for any pane and cell', async () => {
  for (let body = 30; body < 320; body += 7)
    for (const cell of [{ width: 7, height: 18 }, { width: 8, height: 20 }, { width: 9.6, height: 24 }]) {
      const b = tileBox(body, cell)
      expect(b.columns <= 255 && b.rows <= 255).toBe(true)
      expect((b.columns * cell.width) / (b.rows * cell.height) >= 16 / 9).toBe(true)
      if (!b.isCapped) expect((b.rows * cell.height * 16) / 9 >= body * cell.width - 1e-6).toBe(true)
    }
})

test('the paper covers the start screen, whatever its shape', async () => {
  for (let body = 30; body < 200; body += 7)
    for (let high = 5; high < 120; high += 5)
      for (const cell of [{ width: 7, height: 18 }, { width: 8.76, height: 20 }]) {
        const b = coverBox(body, high, cell, config.paper), tall = b.rows * cell.height, wide = (tall * config.paper.width) / config.paper.height
        expect(b.columns * cell.width >= wide && b.columns <= 255).toBe(true)
        expect(tall >= high * cell.height - 1e-6 && wide >= body * cell.width - 1e-6).toBe(true)
      }
})

test('scrolling swaps which pictures are loaded, inside the budget', async () => {
  const tiles = Array.from({ length: 40 }, (_, i) => ({ id: `${i}`, bytes: 300_000 }))
  const top = tilesToLoad(tiles, 0.5, 1_900_000), low = tilesToLoad(tiles, 30.5, 1_900_000)
  expect(top.size).toBe(6)
  expect(low.has('30')).toBe(true)
  expect(low.has('0')).toBe(false)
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

test('a prompt whose image cannot be read is refused, not drawn without it', async ($, on) => {
  const { asked, chat } = world(on, [])
  const ui = await $.ui.mount(pane('dock', 90))
  await ui.press({ key: 'start' })
  expect(await say($, 'my cat', { attachments: [{ type: 'image', id: 'gone' }] })).toMatch(/could not read/)
  expect(asked.length).toBe(0)
  expect(chat.length).toBe(0)
})

test('a prompt typed over an answer of Claude is refused, not lost inside it', async ($, on) => {
  const { asked, chat } = world(on, [])
  const ui = await $.ui.mount(pane('dock', 90))
  await ui.press({ key: 'start' })
  expect(await say($, 'a whale', { turnId: 'claude-turn' })).toMatch(/still replying/)
  expect(chat.length).toBe(0)
  expect(asked.length).toBe(0)
})

test('Cancel asks first once something was drawn, then the chat is normal', async ($, on) => {
  world(on, [])
  const ui = await $.ui.mount(pane('dock', 90))
  await ui.press({ key: 'start' })
  await say($, 'a whale')
  const above = await $.ui.mount(band)
  await above.press({ key: 'cancel' }); await above.redraw()
  expect((await above.find({ key: 'bar' }))!.props.props.label).toMatch(/Throw this drawing away/)
  await above.press({ key: 'keep' }); await above.redraw()
  await above.press({ key: 'cancel' }); await above.redraw()
  await above.press({ key: 'discard' })
  await ui.redraw()
  expect(await ui.find({ key: 'start' })).toBeDefined()
  expect(await say($, 'a whale')).toBe('I am Claude')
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

test('the page is found in a reply, and a cut-off one is refused', async () => {
  const page = '<!doctype html><html><body></body></html>'
  expect(pageFrom('```html\n' + page + '\n```')).toEqual({ html: page })
  expect(sketchFrom('```\n' + PAGE + '```', false)).toEqual({ html: PAGE.trim() })
  expect('error' in pageFrom('<!doctype html><html><body>')).toBe(true)
  expect('error' in pageFrom('I cannot draw that')).toBe(true)
})
