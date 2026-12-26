// One drawing: ask Claude for a page, then have the local script photograph it.
import type { EngineInterface } from 'claude-code'
import { config } from '../config.mjs'
import { readSketch } from '../scripts/sketch.mjs'

export type Attached = { mediaType: string; base64: string }
export type Job = { dir: string; version: number; stripHeight: number; prompt: string; html?: string; images: Attached[]; signal?: AbortSignal; onText?: (text: string) => void; onInk?: () => void; model?: string; measure?: boolean }
export type Drawn =
  | { ok: true; html: string; modelMs: number; renderMs: number; joinMatch: number; tokens: number; handoffs?: { picked?: number; of: number; out?: number }; isCut: boolean }
  | { ok: false; error: string; isCancelled?: boolean }

/** The page out of the reply, whether or not Claude wrapped it in a code fence. One that stops short is mended by the renderer. */
export function pageFrom(text: string): { html: string; isCut?: true } | { error: string } {
  const start = text.search(/<!doctype html|<html[\s>]/i)
  if (start < 0) return { error: 'Claude answered without a drawing: ' + text.trim().slice(0, 160) }
  const end = text.toLowerCase().lastIndexOf('</html>')
  if (end < start) {
    if (text.length - start < 400) return { error: 'Claude ran out of time before drawing anything. Try again.' }
    return { html: text.slice(start).replace(/\n```\s*$/, ''), isCut: true }
  }
  return { html: text.slice(start, end + 7) }
}

let home: Promise<string> | undefined

/** Where the conga line is kept: the plugin's own data folder, which outlives updates, or `data/` in a working copy that has one. */
export function dataDir($: EngineInterface): Promise<string> {
  return (home ??= findHome($))
}

async function findHome($: EngineInterface) {
  return (await findData($)) + (config.inkStyle ? '/inked' : '')
}

let working: Promise<boolean> | undefined

/** A copy the game is being made in, with its own `data/turns`; an installed game has none. Only here do the maker's things show. */
export function isWorkingCopy($: EngineInterface): Promise<boolean> {
  return (working ??= $.fs.list(`${$.plugin.root}/data/turns`).then(() => true, () => false))
}

async function findData($: EngineInterface) {
  const local = `${$.plugin.root}/data`
  if (await isWorkingCopy($)) return local
  return (await $.process.hookEnv().catch(() => ({}) as Record<string, string>)).CLAUDE_PLUGIN_DATA ?? local
}

/** A picture named in the settings or a turn: the starter comes with the game, the rest is the player's. */
export async function pictureFile($: EngineInterface, from: string) {
  return `${from.startsWith('starter/') ? $.plugin.root : await dataDir($)}/${from}`
}

/** The sketch in the reply: its readable lines, and Claude's plan. */
export function sketchFrom(text: string, isCut: boolean): { html: string; isCut?: true } | { error: string } {
  const whole = isCut ? text.slice(0, text.lastIndexOf('\n') + 1) : text
  if (readSketch(whole).length < 3) return { error: isCut ? 'Claude ran out of time before drawing anything. Try again.' : 'Claude answered without a drawing: ' + text.trim().slice(0, 160) }
  return { html: whole.split('\n').filter(row => /^\s*#/.test(row) || readSketch(row).length).join('\n'), ...(isCut && { isCut: true as const }) }
}

export async function runScript($: EngineInterface, args: string[], script = 'render.mjs'): Promise<any> {
  try {
    const run = await $.process.run(['/bin/sh', `${$.plugin.root}/scripts/run.sh`, script, ...args], { timeoutMs: config.chromeStartMs + config.renderTimeoutMs + 15_000 })
    return JSON.parse(run.stdout)
  } catch (error) {
    return { ok: false, error: 'The renderer did not run: ' + String((error as Error)?.message ?? error).slice(0, 200) }
  }
}

// One Chrome at a time: five at once made good pages miss the 10-second limit.
let lastRender: Promise<unknown> = Promise.resolve()

export async function draw($: EngineInterface, job: Job): Promise<Drawn> {
  const picture = (mediaType: string, data: string) => ({ type: 'image', source: { type: 'base64', media_type: mediaType, data } })
  const words = (text: string) => ({ type: 'text', text })

  const content: { type: string; [k: string]: unknown }[] = [
    words('The strip:'), picture('image/png', (await $.fs.read(`${job.dir}/${config.inkStyle ? 'strip-plain' : 'strip'}.png`, { as: 'bytes' })).base64),
  ]
  if (job.measure ?? config.sendEdgeMeasurements)
    content.push(words('The hand-offs to pick up, left to right, where they cross the bottom of the strip:\n' + (await $.fs.read(`${job.dir}/edges.txt`))))
  if (job.html) content.push(words('The current drawing:\n' + job.html))
  for (const image of job.images) content.push(words('An image the person attached, to reinterpret:'), picture(image.mediaType, image.base64))
  content.push(words(`The person's prompt: ${job.prompt || '(none, only the attached image)'}`))

  const asked = await $.clock.now()
  const stream = $.model.stream({
    model: job.model ?? config.model,
    effort: config.effort as 'low',
    maxTokens: config.maxTokens,
    timeoutMs: config.drawMs,
    system: (config.inkStyle ? config.sketchInstructions : config.instructions).replaceAll('{W}', `${config.full.width}`).replaceAll('{H}', `${config.full.height}`).replaceAll('{S}', `${job.stripHeight}`).replaceAll('{C}', `${config.inkStyle ? config.sketchCharacters : config.pageCharacters}`),
    prompt: [{ role: 'user', content }],
  }, job.signal ? { signal: job.signal } : undefined)
  let text = ''
  for await (const piece of stream) {
    text += piece.text
    job.onText?.(text)
  }
  const reply = await stream.result
  const modelMs = (await $.clock.now()) - asked
  if (job.signal?.aborted) return { ok: false, error: 'Cancelled.', isCancelled: true }
  // Stopped by the clock: what came is still a drawing.
  const isLate = !reply.isAnswered && reply.reason === 'aborted' && text.length > 0
  if (!reply.isAnswered && !isLate) {
    const why = reply.reason === 'api-error' ? `error ${reply.status ?? 'with no response'}, ${reply.error}` : reply.reason
    return { ok: false, error: `Claude did not answer (${why}).` }
  }
  const answer = reply.isAnswered ? reply.text : text
  const page = config.inkStyle ? sketchFrom(answer, isLate) : pageFrom(answer)
  if ('error' in page) return { ok: false, error: page.error }

  if (config.inkStyle) job.onText?.(page.html + '\n')
  job.onInk?.()
  const file = `${job.dir}/v${job.version}.${config.inkStyle ? 'txt' : 'html'}`
  await $.fs.write(file, page.html)
  const before = lastRender
  const rendering = before.then(() => runScript($, ['render', file, job.dir, `${job.version}`]))
  lastRender = rendering
  const shot = await rendering
  if (job.signal?.aborted) return { ok: false, error: 'Cancelled.', isCancelled: true }
  if (!shot.ok) return { ok: false, error: shot.error }
  const html = page.isCut ? await $.fs.read(file) : page.html // as mended
  return { ok: true, html, isCut: !!page.isCut, modelMs, renderMs: shot.totalMs, joinMatch: shot.joinMatch, tokens: reply.usage?.output_tokens ?? 0, handoffs: shot.handoffs }
}
