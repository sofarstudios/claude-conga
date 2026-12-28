// A stand-in for the server, in memory and on this computer only. It answers the same calls as server/worker.mjs, by the same
// rules (rules.mjs is that server's own file, with `here` added), so a crowd that passes here can be sent to the real one with --at.
import http from 'node:http'; import { config, kept } from './game.mjs'; import { makeRules, Refused } from './rules.mjs'

async function body(req) {
  let text = ''
  for await (const part of req) { text += part; if (text.length > 20_000) throw new Refused(413, 'That is too big.') }
  try { return JSON.parse(text || '{}') ?? {} } catch { throw new Refused(400, 'That is not JSON.') }
}

export async function startHost(limits) {
  const rules = makeRules(limits, Date.now), sketches = new Map()
  const of = line => { if (!sketches.has(line.id)) sketches.set(line.id, []); return sketches.get(line.id) }
  const shape = line => ({ id: line.id, pieces: line.pieces, taken: line.turn?.player ?? null, height: line.pieces.reduce((h, p, i) => h + config.full.height - (i ? p.stripHeight : 0), 0) })

  function answer(method, url, said) {
    const [, a, b, c] = url.pathname.split('/'), call = `${method} /${a}`
    if (call === 'POST /turns' && !b) {
      const { player, stripHeight, isHeld } = said
      if (typeof player !== 'string' || !player || player.length > 60) throw new Refused(400, 'Who is asking?')
      if (!Number.isInteger(stripHeight) || stripHeight < 60 || stripHeight > 240) throw new Refused(400, 'The strip must be 60 to 240 high.')
      const { turn, ahead } = rules.ask(player, stripHeight, isHeld === true)
      return turn ? [200, { ticket: turn.ticket, line: turn.line.id, after: turn.after, stripHeight, msLeft: turn.endsAt - Date.now(), from: of(turn.line).at(-1) ?? null }] : [202, { ahead }]
    }
    if (call === 'DELETE /turns' && !b) { rules.quit(said.player); return [200, {}] }
    if (call === 'POST /turns' && c === 'start') { const t = rules.start(b); return [200, { msLeft: t.endsAt - Date.now() - rules.slackMs }] }
    if (call === 'POST /turns' && c === 'here') { const t = rules.here(b); return [200, { msLeft: Math.max(t.endsAt, t.heldUntil) - Date.now() }] }
    if (call === 'POST /turns' && c === 'keep') { const t = rules.keep(b); return [200, { msLeft: Math.max(t.endsAt, t.heldUntil) - Date.now() }] }
    if (call === 'POST /turns' && c === 'piece') {
      rules.find(b)
      const sketch = typeof said.sketch === 'string' ? kept(said.sketch) : ''
      if (sketch.split('\n').length < 3) throw new Refused(422, 'That is not a drawing.')
      const { line, piece } = rules.share(b)
      of(line).push(sketch)
      return [200, { piece, line: shape(line) }]
    }
    if (call === 'DELETE /turns' && b) { rules.leave(b); return [200, {}] }
    if (call === 'GET /lines') {
      rules.sweep()
      if (!b) return [200, { lines: rules.lines.map(shape), waiting: rules.queue.length }]
      const line = rules.lines.find(l => l.id === b), after = Number(url.searchParams.get('after')) || 0
      if (line && !c) return [200, shape(line)]
      if (line && c === 'sketches') return [200, { pieces: line.pieces.slice(after, after + 50).map(p => ({ ...p, sketch: of(line)[p.n - 1] })) }]
    }
    throw new Refused(404, 'Nothing here.')
  }

  const server = http.createServer(async (req, res) => {
    let status, said
    try { [status, said] = answer(req.method, new URL(req.url, 'http://localhost'), await body(req)) }
    catch (error) { status = error.status ?? 500; said = { error: error.message } }
    res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(said))
  })
  await new Promise((done, fail) => server.once('error', fail).listen(0, '127.0.0.1', done))
  return `http://127.0.0.1:${server.address().port}`
}
