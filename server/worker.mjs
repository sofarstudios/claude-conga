// The server: who draws next, and the drawings so far. It keeps Claude's shorthand and nothing else, so no picture,
// prompt or chat ever reaches it. Each player's own game inks what it is given.
//
// Every room is one Durable Object, which answers one request at a time: two people cannot take the same end.
// A plain address is CONGA-0, the line everyone shares. /rooms/TACO in front of any call is the room TACO.
//
//   POST   /keys                                          a new player's own key. Everything below but GET needs it, as X-Conga-Key
//   POST   /turns                { stripHeight }          200 a turn, with the piece above as `from` (null at the start of a line)
//                                                         202 { ahead }: ask again within 30 seconds to keep the place
//                                                         With isHeld: true, a turn waits up to a minute for /start
//   POST   /turns/:ticket/start                           the clock starts: { msLeft }
//   POST   /turns/:ticket/here                            still at it, said every 10 seconds: after 30 of silence the next person may have the end
//   DELETE /turns                                          leaves the queue
//   POST   /turns/:ticket/keep                            Claude is drawing: hold the turn past its end
//   POST   /turns/:ticket/sketch { sketch, isDone }       what Claude has drawn so far, for those looking on; isDone once Claude has stopped; never saved
//   POST   /turns/:ticket/piece  { sketch }               shares it
//   DELETE /turns/:ticket                                 gives the turn back
//   GET    /lines, /lines/:id                             pieces, height, who has the end, and as `live` the drawing under way
//   POST   /rooms                                         a new room: { room: 'CONGA-5412' }
//   POST   /remove               { n, isBlocked, isUndone } the maker takes a drawing down; needs X-Conga-Admin
//   GET    /lines/:id/sketches?after=0                    the shorthand itself, 50 pieces at a time
import { DurableObject } from 'cloudflare:workers'
import { version } from '../.claude-plugin/plugin.json'; import { config } from '../config'; import { readSketch } from '../hooks/sketch'; import { makeRules, Refused } from './rules.mjs'
import { CURTAIN, makeCounter, makeKey, playerOf, randomHex } from './keys.mjs'

const EVERYONE = 'CONGA-0'
/** The same for now. This is where the two part ways. */
const rulesFor = { everyone: { maxLines: 1 }, room: { maxLines: 1 } }
const LARGEST = 20_000

/** By the hour. A household or a school shares one address, so an address gets more. */
const most = { keys: 30, rooms: 20, shares: 40, sharesFromAddress: 120 }

const no = (status, error) => Response.json({ error }, { status })
/** One object looks after the keys for every room. The space keeps its name from ever being a room's. */
const keeper = env => env.ROOMS.get(env.ROOMS.idFromName('the keeper'))
let known
/** The secret that signs keys, and who is shut out: asked for again every 30 seconds. */
async function facts(env) {
  if (!known || Date.now() - known.at > 30_000) known = { ...await keeper(env).facts(), at: Date.now() }
  return known
}
/** The newest game, which older ones offer to update to, and the oldest that can still play here: raise it when a change to the server would break them. */
const VERSIONS = { newest: version, least: '0.1.2' }
const isSame = async (a, b) => { // takes as long whether they nearly match or not
  const [x, y] = await Promise.all([a, b].map(t => crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))))
  return new Uint8Array(x).reduce((d, v, i) => d | (v ^ new Uint8Array(y)[i]), 0) === 0
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), address = req.headers.get('cf-connecting-ip') ?? 'here'
    const isWrite = req.method !== 'GET' && req.method !== 'HEAD'
    if (req.method === 'GET' && url.pathname === '/version') return Response.json(VERSIONS)
    if (req.method === 'POST' && url.pathname === '/keys') {
      if (!await keeper(env).may('keys', address, most.keys)) return no(429, 'Too many new players from here just now. Try again in an hour.')
      return Response.json({ key: await makeKey((await facts(env)).secret) })
    }
    const inRoom = url.pathname.match(/^\/rooms\/([^/]+)(\/.*)$/), name = inRoom ? inRoom[1].toUpperCase() : EVERYONE
    if (!/^[A-Z0-9-]{3,20}$/.test(name)) return no(400, 'A room name is 3 to 20 letters, numbers or dashes.')
    const room = env.ROOMS.get(env.ROOMS.idFromName(name)), path = inRoom ? inRoom[2] : url.pathname
    if (req.method === 'POST' && path === '/remove') {
      if (!env.ADMIN || !await isSame(req.headers.get('x-conga-admin') ?? '', env.ADMIN)) return no(404, 'Nothing here.')
      const { n, isBlocked, isUndone } = await req.json().catch(() => ({})), done = await room.remove(n, isUndone === true)
      if (!done) return no(404, isUndone ? 'That drawing was not taken down.' : 'There is no such drawing, or it is down already.')
      if (isBlocked || isUndone) { await keeper(env).block(done.player, !isUndone); known = undefined; if (isBlocked) await room.drop(done.player) }
      return Response.json(done)
    }
    let player = ''
    if (isWrite) {
      const { secret, blocked } = await facts(env)
      player = await playerOf(req.headers.get('x-conga-key'), secret)
      if (!player) return no(401, 'This copy of the game has no key. Update Claude Conga and try again.')
      if (blocked.includes(player)) return no(403, 'You can no longer draw here.')
      if (path === '/rooms' && !inRoom && req.method === 'POST') {
        if (!await keeper(env).may('rooms', player, most.rooms)) return no(429, 'That is a lot of new lines. Try again in an hour.')
        for (let i = 0; i < 20; i++) {
          const made = `CONGA-${1000 + Math.floor(Math.random() * 9000)}`
          if (await env.ROOMS.get(env.ROOMS.idFromName(made)).claim()) return Response.json({ room: made })
        }
        return no(503, 'No room number is free just now. Try again.')
      }
      if (path.endsWith('/piece') && !(await keeper(env).may('shares', player, most.shares) && await keeper(env).may('shares', address, most.sharesFromAddress))) return no(429, 'That is a lot of drawings. Try again in an hour.')
    }
    url.pathname = path
    const passed = new Request(url, req)
    passed.headers.set('x-player', player) // set here every time, so what a caller puts there counts for nothing
    return room.fetch(passed)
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
  id: line.id, pieces: line.pieces, taken: line.turn?.player ?? null, edits: line.edits ?? 0,
  height: line.pieces.reduce((h, p, i) => h + config.full.height - (i ? p.stripHeight : 0), 0),
})

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.sql.exec('CREATE TABLE IF NOT EXISTS sketches (line TEXT, n INTEGER, sketch TEXT, PRIMARY KEY (line, n))')
    this.sql.exec('CREATE TABLE IF NOT EXISTS removed (line TEXT, n INTEGER, sketch TEXT, PRIMARY KEY (line, n))')
    this.sql.exec('CREATE TABLE IF NOT EXISTS keeping (name TEXT PRIMARY KEY, value TEXT)') // only the keeper's is used
    this.count = makeCounter(Date.now)
    this.sql.exec('CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, json TEXT)')
    this.live = new Map() // drawings under way, by ticket: only in memory, as they are nobody's until shared
    this.saved = this.sql.exec('SELECT json FROM state').toArray()[0]?.json
    const speed = Number(env.SPEED) || 1, kind = ctx.id.equals(env.ROOMS.idFromName(EVERYONE)) ? 'everyone' : 'room' // SPEED: a fast clock, for a quick crowd
    this.rules = makeRules({ turnMs: config.turnMs / speed, graceMs: 90_000 / speed, placeMs: 30_000 / speed, startMs: 60_000 / speed, slackMs: 10_000 / speed, awayMs: 30_000 / speed, ...rulesFor[kind] }, Date.now, this.saved && JSON.parse(this.saved))
  }

  async fetch(req) {
    try {
      const said = await body(req) // the only wait: from here on nobody else is served until this is done and saved
      const [status, answer] = this.answer(req.method, new URL(req.url), said, req.headers.get('x-player') ?? '')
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

  /** For the keeper: the secret that signs keys, made once, and who is shut out. */
  facts() {
    this.sql.exec("INSERT OR IGNORE INTO keeping VALUES ('secret', ?)", randomHex(32))
    const rows = this.sql.exec('SELECT name, value FROM keeping').toArray()
    return { secret: rows.find(r => r.name === 'secret').value, blocked: rows.filter(r => r.name.startsWith('blocked ')).map(r => r.value) }
  }
  block(player, isBlocked) {
    if (isBlocked) this.sql.exec('INSERT OR IGNORE INTO keeping VALUES (?, ?)', `blocked ${player}`, player)
    else this.sql.exec('DELETE FROM keeping WHERE name = ?', `blocked ${player}`)
  }
  may(what, who, most) { return this.count(what, who, most) }

  /** Hangs a curtain over a drawing, or takes it off again. `edits` tells every game to fetch the line anew. */
  remove(n, isUndone) {
    const line = this.rules.lines[0], at = n === 'last' ? line?.pieces.length : n, piece = Number.isInteger(at) && line?.pieces[at - 1]
    if (!piece) return null
    const from = isUndone ? 'removed' : 'sketches', kept = this.sql.exec(`SELECT sketch FROM ${from} WHERE line = ? AND n = ?`, line.id, at).toArray()[0]?.sketch
    if (!kept || kept === CURTAIN) return null
    if (isUndone) this.sql.exec('DELETE FROM removed WHERE line = ? AND n = ?', line.id, at)
    else this.sql.exec('INSERT OR REPLACE INTO removed VALUES (?, ?, ?)', line.id, at, kept)
    this.sql.exec('UPDATE sketches SET sketch = ? WHERE line = ? AND n = ?', isUndone ? kept : CURTAIN, line.id, at)
    line.edits = (line.edits ?? 0) + 1
    this.save()
    return { n: at, player: piece.player }
  }
  /** Ends whatever turn or place a player has. */
  drop(player) {
    this.rules.quit(player)
    for (const line of this.rules.lines) if (line.turn?.player === player) { this.live.delete(line.turn.ticket); this.rules.leave(line.turn.ticket) }
    this.save()
  }

  answer(method, url, said, player) {
    const { rules } = this, [, a, b, c] = url.pathname.split('/'), call = `${method} /${a}`
    if (call === 'POST /turns' && !b) return this.takeTurn(said, player)
    if (call === 'DELETE /turns' && !b) { rules.quit(player); return [200, {}] }
    if (a === 'turns' && b && rules.find(b).player !== player) throw new Refused(403, 'That is not your turn.')
    if (call === 'POST /turns' && c === 'start') { const t = rules.start(b); return [200, { msLeft: t.endsAt - Date.now() - rules.slackMs }] }
    if (call === 'POST /turns' && c === 'here') { const t = rules.here(b); return [200, { msLeft: Math.max(t.endsAt, t.heldUntil) - Date.now() }] }
    if (call === 'POST /turns' && c === 'keep') { const t = rules.keep(b); return [200, { msLeft: Math.max(t.endsAt, t.heldUntil) - Date.now() }] }
    if (call === 'POST /turns' && c === 'sketch') {
      const turn = rules.here(b)
      this.live.clear() // there is one line, so one drawing under way
      this.live.set(turn.ticket, { sketch: rowsOf(said.sketch).join('\n'), isDone: said.isDone === true })
      return [200, {}]
    }
    if (call === 'POST /turns' && c === 'piece') return this.takePiece(b, said)
    if (call === 'DELETE /turns' && b) { rules.leave(b); return [200, {}] }
    if (call === 'GET /lines') {
      rules.sweep()
      if (!b) return [200, { lines: rules.lines.map(shape), waiting: rules.queue.length }]
      const line = rules.lines.find(l => l.id === b)
      if (line && !c) return [200, { ...shape(line), live: line.turn && this.live.has(line.turn.ticket) ? { ...this.live.get(line.turn.ticket), stripHeight: line.turn.stripHeight } : null }]
      if (line && c === 'sketches') {
        const rows = this.sql.exec('SELECT n, sketch FROM sketches WHERE line = ? AND n > ? ORDER BY n LIMIT 50', b, Number(url.searchParams.get('after')) || 0).toArray()
        return [200, { pieces: rows.map(({ n, sketch }) => ({ ...line.pieces[n - 1], sketch })) }]
      }
    }
    throw new Refused(404, 'Nothing here.')
  }

  takeTurn({ stripHeight, isHeld }, player) {
    if (!player) throw new Refused(401, 'Who is asking?')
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
