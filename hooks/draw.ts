// One drawing: ask Claude for a sketch, then have it inked.
import type { EngineInterface } from 'claude-code'
import { config } from '../config'
import { inPoints, type Marks } from './marks'
import { cutAbove, ink } from './picture'
import { readSketch, withCut, withoutCut } from './sketch'
import type { Style } from './style'

export type Attached = { mediaType: string; base64: string }
type Job = { dir: string; version: number; stripHeight: number; prompt: string; marks?: Marks; sketch?: string; images: Attached[]; signal?: AbortSignal; onText?: (text: string) => void; onInk?: (sketch: string) => void; look?: () => Style; model?: string; measure?: boolean; /** The first of its line: nothing above to carry on from. */ isFirst?: boolean }
export type Drawn =
  | { ok: true; sketch: string; modelMs: number; inkMs: number; tokens: number; isCut: boolean }
  | { ok: false; error: string; isCancelled?: boolean }

/** The sketch in the reply: its readable lines, and Claude's plan. */
function sketchFrom(text: string, isCut: boolean): { sketch: string } | { error: string } {
  const whole = isCut ? text.slice(0, text.lastIndexOf('\n') + 1) : text
  if (readSketch(whole).length < 3) return { error: isCut ? 'Claude ran out of time before drawing anything. Try again.' : 'Claude answered without a drawing: ' + text.trim().slice(0, 160) }
  return { sketch: whole.split('\n').filter(row => /^\s*#/.test(row) || readSketch(row).length).join('\n') }
}

export async function draw($: EngineInterface, job: Job): Promise<Drawn> {
  const picture = (mediaType: string, data: string) => ({ type: 'image', source: { type: 'base64', media_type: mediaType, data } })
  const words = (text: string) => ({ type: 'text', text })

  const content: { type: string; [k: string]: unknown }[] = job.isFirst ? [
    words('This is the first drawing of a new line. There is no strip and there are no hand-offs, so nothing has to be picked up: the whole canvas is bare and yours. Draw the thing whole, its top a little under the top edge, and hand over at the bottom as always.'),
  ] : [
    words('The strip:'), picture('image/png', (await $.fs.read(`${job.dir}/strip-plain.png`, { as: 'bytes' })).base64),
  ]
  if (!job.isFirst && (job.measure ?? config.sendEdgeMeasurements))
    content.push(words('The hand-offs to pick up, left to right, where they cross the bottom of the strip:\n' + (await $.fs.read(`${job.dir}/edges.txt`))))
  if (job.sketch) content.push(words('The current drawing:\n' + withoutCut(job.sketch)))
  for (const image of job.images) content.push(words('An image the person attached, to reinterpret:'), picture(image.mediaType, image.base64))
  if (job.marks?.length) content.push(words(job.sketch ? config.marker.again : config.marker.guide), words('The strokes:\n' + inPoints(job.marks)))
  content.push(words(`The person's prompt${job.isFirst ? '' : ', written while looking at the strip'}: ${job.prompt || (job.marks?.length ? '(none, only their marks)' : '(none, only the attached image)')}`))

  const below = job.isFirst ? 0 : await cutAbove($, job.dir), asked = await $.clock.now()
  const stream = $.model.stream({
    model: job.model ?? config.model,
    effort: config.effort as 'low',
    maxTokens: config.maxTokens,
    timeoutMs: config.drawMs,
    system: config.sketchInstructions.replaceAll('{W}', `${config.full.width}`).replaceAll('{H}', `${config.full.height}`).replaceAll('{S}', `${job.stripHeight}`).replaceAll('{T}', `${job.stripHeight + 15}`).replaceAll('{C}', `${config.sketchCharacters}`),
    prompt: [{ role: 'user', content }],
  }, job.signal ? { signal: job.signal } : undefined)
  let text = ''
  for await (const piece of stream) {
    text += piece.text
    job.onText?.(withCut(text, below))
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
  const drawn = sketchFrom(answer, isLate)
  if ('error' in drawn) return { ok: false, error: drawn.error }
  drawn.sketch = withCut(drawn.sketch, below)

  job.onText?.(drawn.sketch + '\n')
  job.onInk?.(drawn.sketch)
  await $.fs.write(`${job.dir}/v${job.version}.txt`, drawn.sketch)
  const inked = await ink($, drawn.sketch, job.dir, job.version, job.isFirst, job.look?.())
  if (job.signal?.aborted) return { ok: false, error: 'Cancelled.', isCancelled: true }
  if (!inked.ok) return inked
  return { ok: true, sketch: drawn.sketch, isCut: isLate, modelMs, inkMs: inked.ms, tokens: reply.usage?.output_tokens ?? 0 }
}
