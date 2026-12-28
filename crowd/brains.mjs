// How a player thinks and draws: with Claude, or a quick stand-in that costs nothing.
import { spawn } from 'node:child_process'; import os from 'node:os'
import { config, kept, palette, readSketch, textures } from './game.mjs'; import { ideas } from './people.mjs'

const words = text => ({ type: 'text', text }), picture = data => ({ type: 'image', source: { type: 'base64', media_type: 'image/png', data } })
export const usage = { calls: 0, tokens: 0 }

/** One question to Claude on the player's own plan, with no tools, settings or memory. Out of time, it gives what was written. */
export function askClaude({ model, effort, system, content, ms }) {
  return new Promise((resolve, reject) => {
    const run = spawn(process.env.CONGA_CLAUDE ?? 'claude', ['-p', '--model', model, ...(effort ? ['--effort', effort] : []), '--tools', '', '--setting-sources', '', '--strict-mcp-config', '--no-session-persistence',
      '--system-prompt', system, '--input-format', 'stream-json', '--output-format', 'stream-json', '--include-partial-messages', '--verbose'], { cwd: os.tmpdir(), stdio: ['pipe', 'pipe', 'pipe'] })
    let text = '', rest = '', err = '', result, isCut = false
    const timer = setTimeout(() => { isCut = true; run.kill() }, ms)
    run.on('error', e => { clearTimeout(timer); reject(new Error(e.code === 'ENOENT' ? 'Claude Code is not installed here.' : e.message)) })
    run.stdin.on('error', () => {})
    run.stderr.on('data', d => (err += d))
    run.stdout.setEncoding('utf8').on('data', d => {
      rest += d; const rows = rest.split('\n'); rest = rows.pop()
      for (const row of rows) {
        let m; try { m = JSON.parse(row) } catch { continue }
        if (m.type === 'stream_event' && m.event?.delta?.type === 'text_delta') text += m.event.delta.text
        if (m.type === 'result') result = m
      }
    })
    run.on('close', () => {
      clearTimeout(timer)
      usage.calls++; usage.tokens += result?.usage?.output_tokens ?? 0
      if (isCut) return resolve({ text, isCut })
      if (!result || result.is_error) return reject(new Error(String(result?.result ?? err ?? '').trim().slice(0, 300) || 'Claude did not answer.'))
      resolve({ text: text || result.result, isCut })
    })
    run.stdin.end(JSON.stringify({ type: 'user', message: { role: 'user', content } }) + '\n')
  })
}

const oneLine = text => text.trim().split('\n')[0].replace(/^["'“]|["'”]$/g, '').slice(0, 200)
const role = who => `You play a person in a party drawing game, folded paper style. You are ${who.name}, ${who.who}. You see only the bottom strip of the last person's drawing, and you tell an artist what to draw next, carrying on from it. There is nobody to talk to: what you type is only ever an instruction for the drawing. Let your character show in what you choose to have drawn, not in chat. No remarks, no jokes to the artist, no describing or guessing at what is already there.`

export const claudeBrain = {
  /** Fails, with the reason, if Claude cannot be reached. */
  check: () => askClaude({ model: 'haiku', system: 'Reply with the word yes.', content: [words('Ready?')], ms: 30_000 }),
  idea: async (who, turn) => oneLine((await askClaude({ model: 'haiku', system: role(who), ms: 30_000, content: [words('The strip you can see:'), picture(turn.plain), words('What should be drawn next? Name the thing to draw, in 2 to 12 words, such as: a walrus riding a tiny bicycle. Reply with only that, on one line.')] })).text),
  /** Undefined to share, or the change they ask for. */
  look: async (who, idea, png) => {
    const said = oneLine((await askClaude({ model: 'haiku', system: role(who), ms: 30_000, content: [words(`You asked for: ${idea}\nHere is what the artist drew:`), picture(png), words('Most people are happy and share it. Reply with only SHARE, or with CHANGE: and the one thing to draw differently, in 2 to 12 words.')] })).text)
    return said.match(/^change:\s*(.+)/i)?.[1]
  },
  /** The same question the game itself asks, in hooks/draw.ts. */
  draw: async (turn, prompt, current) => {
    const fill = { W: config.full.width, H: config.full.height, S: turn.stripHeight, T: turn.stripHeight + 15, C: config.sketchCharacters }
    const { text, isCut } = await askClaude({ model: config.model, effort: config.effort, ms: config.drawMs, system: config.sketchInstructions.replace(/\{([WHSTC])\}/g, (_, k) => fill[k]),
      content: [words('The strip:'), picture(turn.plain), words('The hand-offs to pick up, left to right, where they cross the bottom of the strip:\n' + turn.edges), ...(current ? [words('The current drawing:\n' + current)] : []), words(`The person's prompt: ${prompt}`)] })
    const sketch = kept(isCut ? text.slice(0, text.lastIndexOf('\n') + 1) : text)
    if (readSketch(sketch).length < 3) throw new Error('Claude answered without a drawing.')
    return sketch
  },
}

/** Makes a creature of some sort on long legs, and the next one hangs from those legs. No pictures are needed for that. */
export function quickBrain(random) {
  const pick = all => all[Math.floor(random() * all.length)], between = (a, b) => Math.round(a + random() * (b - a)), colours = Object.keys(palette)
  return {
    check: async () => {},
    idea: async () => pick(ideas),
    look: async () => (random() < 0.25 ? 'bigger, and another colour' : undefined),
    draw: async turn => {
      const x = between(650, 1270), y = between(480, 620), main = pick(colours), other = pick(colours), tall = turn.stripHeight, out = []
      // A leg's last part is straight, from 800 to 1150, so where it crosses the fold is known.
      for (const [, colour, width, a, b] of (turn.from ?? '').matchAll(/^limb (\w+) (\d+) .* (-?\d+) 800L(-?\d+) 1150$/gm)) {
        const at = h => Math.round(+a + ((b - a) * (h - 800)) / 350)
        out.push(`limb ${colour} ${width} M${at(1080 - tall)} 0L${at(1080)} ${tall}C${at(1080 + tall)} ${tall * 2 + 60} ${x} 260 ${x} ${y}`)
      }
      const rx = between(230, 400), ry = between(170, 260), legs = between(2, 4)
      for (let i = 0; i < legs; i++) { const at = Math.round(x - rx * 0.7 + (rx * 1.4 * i) / (legs - 1)), knee = at + between(-160, 160); out.push(`limb ${other} ${between(45, 110)} ${pick(textures)} M${at} ${y}C${at} ${y + 150} ${knee} 720 ${knee} 800L${knee + between(-60, 60)} 1150`) }
      out.push(`oval ${main} ${x} ${y} ${rx} ${ry} ${(random() * 0.6 - 0.3).toFixed(2)} ${pick(textures)}`, `oval ${pick(colours)} ${x + rx} ${y - 90} 120 100`, `dots dark 14 ${x + rx + 20} ${y - 110} ${x + rx + 70} ${y - 105}`, `line dark 9 M${x + rx + 5} ${y - 60}q45 40 90 0`)
      return out.join('\n')
    },
  }
}
