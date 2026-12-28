// The server: who draws next, and the drawings so far. It keeps Claude's shorthand and nothing else, so no picture,
// prompt or chat ever reaches it. Each player's own game inks what it is given.
//
// Every room is one Durable Object, which answers one request at a time: two people cannot take the same end.
// A plain address is CONGA-0, the line everyone shares. /rooms/TACO in front of any call is the room TACO.
//
//   POST   /turns                { player, stripHeight }  200 a turn, with the piece above as `from` (null at the start of a line)
//                                                         202 { ahead }: ask again within 30 seconds to keep the place
//                                                         With isHeld: true, a turn waits up to a minute for /start
//   POST   /turns/:ticket/start                           the clock starts: { msLeft }
//   POST   /turns/:ticket/here                            still at it, said every 10 seconds: after 30 of silence the next person may have the end
//   DELETE /turns                { player }               leaves the queue
//   POST   /turns/:ticket/keep                            Claude is drawing: hold the turn past its end
//   POST   /turns/:ticket/sketch { sketch }               what Claude has drawn so far, for those looking on; never saved
//   POST   /turns/:ticket/piece  { sketch }               shares it
//   DELETE /turns/:ticket                                 gives the turn back
//   GET    /lines, /lines/:id                             pieces, height, who has the end, and as `live` the drawing under way
//   POST   /rooms                                         a new room: { room: 'CONGA-5412' }
//   GET    /lines/:id/sketches?after=0                    the shorthand itself, 50 pieces at a time
import { DurableObject } from 'cloudflare:workers'
import { config } from '../config'; import { readSketch } from '../hooks/sketch'; import { makeRules, Refused } from './rules.mjs'

const EVERYONE = 'CONGA-0'
/** The same for now. This is where the two part ways. */
const rulesFor = { everyone: { maxLines: 1 }, room: { maxLines: 1 } }
const LARGEST = 20_000

export default {
  async fetch(req, env) {
    if (req.method === 'POST' && new URL(req.url).pathname === '/rooms') {
      for (let i = 0; i < 20; i++) {
        const room = `CONGA-${1000 + Math.floor(Math.random() * 9000)}`
        if (await env.ROOMS.get(env.ROOMS.idFromName(room)).claim()) return Response.json({ room })
      }
      return Response.json({ error: 'No room number is free just now. Try again.' }, { status: 503 })
    }
    const url = new URL(req.url), inRoom = url.pathname.match(/^\/rooms\/([^/]+)(\/.*)$/), name = inRoom ? inRoom[1].toUpperCase() : EVERYONE
    if (!/^[A-Z0-9-]{3,20}$/.test(name)) return Response.json({ error: 'A room name is 3 to 20 letters, numbers or dashes.' }, { status: 400 })
    if (inRoom) url.pathname = inRoom[2]
    return env.ROOMS.get(env.ROOMS.idFromName(name)).fetch(new Request(url, req))
  },
}

async function body(req) {
  const text = await req.text()
  if (text.length > LARGEST) throw new Refused(413, 'That is too big.')
  let said
  try { said = JSON.parse(text || '{}') } catch { throw new Refused(400, 'That is not JSON.') }
  if (!said || typeof said !== 'object') throw new Refused(400, 'That is not an object.')
  return said
}

/** Only lines the shorthand knows are kept: comments, which can echo the prompt, go no further. */
const rowsOf = sketch => (typeof sketch === 'string' ? sketch.split('\n').filter(row => readSketch(row).length) : [])

const shape = line => ({
  id: line.id, pieces: line.pieces, taken: line.turn?.player ?? null,
  height: line.pieces.reduce((h, p, i) => h + config.full.height - (i ? p.stripHeight : 0), 0),
})

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.sql.exec('CREATE TABLE IF NOT EXISTS sketches (line TEXT, n INTEGER, sketch TEXT, PRIMARY KEY (line, n))')
    this.sql.exec('CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, json TEXT)')
    this.live = new Map() // drawings under way, by ticket: only in memory, as they are nobody's until shared
    this.saved = this.sql.exec('SELECT json FROM state').toArray()[0]?.json
    const speed = Number(env.SPEED) || 1, kind = ctx.id.equals(env.ROOMS.idFromName(EVERYONE)) ? 'everyone' : 'room' // SPEED: a fast clock, for a quick crowd
    this.rules = makeRules({ turnMs: config.turnMs / speed, graceMs: 90_000 / speed, placeMs: 30_000 / speed, startMs: 60_000 / speed, slackMs: 10_000 / speed, awayMs: 30_000 / speed, ...rulesFor[kind] }, Date.now, this.saved && JSON.parse(this.saved))
  }

  async fetch(req) {
    try {
      const said = await body(req) // the only wait: from here on nobody else is served until this is done and saved
      const [status, answer] = this.answer(req.method, new URL(req.url), said)
      return Response.json(answer, { status })
    } catch (error) {
      if (!(error instanceof Refused)) console.error(error)
      return Response.json({ error: error instanceof Refused ? error.message : 'Something broke.' }, { status: error.status ?? 500 })
    } finally { this.save() }
  }

  /** Takes this room's number for someone new; false if it is anyone's already. */
  claim() {
    if (this.sql.exec('SELECT 1 FROM state').toArray().length) return false
    this.save()
    return true
  }

  save() {
    const json = JSON.stringify(this.rules.save())
    if (json !== this.saved) this.sql.exec('INSERT OR REPLACE INTO state VALUES (1, ?)', json)
    this.saved = json
  }

  answer(method, url, said) {
    const { rules } = this, [, a, b, c] = url.pathname.split('/'), call = `${method} /${a}`
    if (call === 'POST /turns' && !b) return this.takeTurn(said)
    if (call === 'DELETE /turns' && !b) { rules.quit(said.player); return [200, {}] }
    if (call === 'POST /turns' && c === 'start') { const t = rules.start(b); return [200, { msLeft: t.endsAt - Date.now() - rules.slackMs }] }
    if (call === 'POST /turns' && c === 'here') { const t = rules.here(b); return [200, { msLeft: Math.max(t.endsAt, t.heldUntil) - Date.now() }] }
    if (call === 'POST /turns' && c === 'keep') { const t = rules.keep(b); return [200, { msLeft: Math.max(t.endsAt, t.heldUntil) - Date.now() }] }
    if (call === 'POST /turns' && c === 'sketch') {
      const turn = rules.here(b)
      this.live.clear() // there is one line, so one drawing under way
      this.live.set(turn.ticket, rowsOf(said.sketch).join('\n'))
      return [200, {}]
    }
    if (call === 'POST /turns' && c === 'piece') return this.takePiece(b, said)
    if (call === 'DELETE /turns' && b) { rules.leave(b); return [200, {}] }
    if (call === 'GET /lines') {
      rules.sweep()
      if (!b) return [200, { lines: rules.lines.map(shape), waiting: rules.queue.length }]
      const line = rules.lines.find(l => l.id === b)
      if (line && !c) return [200, { ...shape(line), live: line.turn && this.live.has(line.turn.ticket) ? { sketch: this.live.get(line.turn.ticket), stripHeight: line.turn.stripHeight } : null }]
      if (line && c === 'sketches') {
        const rows = this.sql.exec('SELECT n, sketch FROM sketches WHERE line = ? AND n > ? ORDER BY n LIMIT 50', b, Number(url.searchParams.get('after')) || 0).toArray()
        return [200, { pieces: rows.map(({ n, sketch }) => ({ ...line.pieces[n - 1], sketch })) }]
      }
    }
    throw new Refused(404, 'Nothing here.')
  }

  takeTurn({ player, stripHeight, isHeld }) {
    if (typeof player !== 'string' || !player || player.length > 60) throw new Refused(400, 'Who is asking?')
    if (!Number.isInteger(stripHeight) || stripHeight < 60 || stripHeight > 240) throw new Refused(400, 'The strip must be 60 to 240 high.')
    const { turn, ahead } = this.rules.ask(player, stripHeight, isHeld === true)
    if (!turn) return [202, { ahead }]
    const from = this.sql.exec('SELECT sketch FROM sketches WHERE line = ? AND n = ?', turn.line.id, turn.after).toArray()[0]?.sketch ?? null
    return [200, { ticket: turn.ticket, line: turn.line.id, after: turn.after, stripHeight, msLeft: turn.endsAt - Date.now(), from }]
  }

  takePiece(ticket, { sketch }) {
    this.rules.find(ticket)
    const kept = rowsOf(sketch)
    if (kept.length < 3) throw new Refused(422, 'That is not a drawing.')
    const { line, piece } = this.rules.share(ticket)
    this.sql.exec('INSERT INTO sketches VALUES (?, ?, ?)', line.id, piece.n, kept.join('\n'))
    return [200, { piece, line: shape(line) }]
  }
}
