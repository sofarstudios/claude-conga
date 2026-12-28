// Whose turn it is. From the crowd's rules.mjs, and the same rules; this one can also be saved and picked up again,
// because Cloudflare puts a quiet room to sleep and forgets what it held in memory.
//   limits: { turnMs, graceMs, placeMs, startMs, slackMs, awayMs, maxLines }
export class Refused extends Error { constructor(status, message) { super(message); this.status = status } }

/** Finished turns are remembered this long, so that a late share is told why it was refused. */
const REMEMBER_MS = 10 * 60_000

export function makeRules(limits, now, saved) {
  const lines = saved?.lines ?? [], queue = (saved?.queue ?? []).map(player => ({ player, seenAt: now() })), turns = new Map()
  for (const t of saved?.turns ?? []) {
    const line = lines.find(l => l.id === t.line), turn = { ...t, line, seenAt: now() }
    turns.set(turn.ticket, turn)
    if (turn.state === 'open') line.turn = turn
  }
  const close = (turn, state) => { turn.state = state; turn.closedAt = now(); if (turn.line.turn === turn) turn.line.turn = undefined }
  const isOver = turn => turn.state !== 'open' && turn.state !== 'away'

  /**
   * Takes back the ends of turns nobody finished, and the places of people who stopped asking.
   * Someone drawing checks in with `here`. After awayMs of silence their end is free for the next person, but the turn
   * is only `away`: until somebody takes the end, or time runs out, they can come back to it.
   */
  function sweep() {
    const at = now()
    for (const turn of turns.values()) {
      if (!isOver(turn) && at > Math.max(turn.endsAt, turn.heldUntil)) close(turn, 'expired')
      else if (turn.state === 'open' && !turn.isHeld && at - turn.seenAt > limits.awayMs) { turn.state = 'away'; turn.line.turn = undefined }
      else if (isOver(turn) && at - turn.closedAt > REMEMBER_MS) turns.delete(turn.ticket)
    }
    for (let i = queue.length - 1; i >= 0; i--) if (at - queue[i].seenAt > limits.placeMs) queue.splice(i, 1)
  }

  /**
   * A turn on a free end, or a place in the queue: { turn } or { ahead }. Asking again keeps the place.
   * With `isHeld` the turn waits for `start`, but not for long: they may have wandered off while they were in line.
   */
  function ask(player, stripHeight, isHeld = false) {
    sweep()
    if (lines.some(l => l.turn?.player === player)) throw new Refused(409, 'You already have a turn.')
    let place = queue.find(p => p.player === player)
    if (!place) queue.push(place = { player })
    place.seenAt = now()
    const ahead = queue.indexOf(place), ends = lines.filter(l => !l.turn), canOpen = limits.maxLines - lines.length
    if (ahead >= ends.length + canOpen) return { ahead }
    // Someone else's drawing if there is one, a new line rather than their own, and the line that has waited longest.
    let line = ends.filter(l => l.pieces.at(-1)?.player !== player).sort((a, b) => a.idleSince - b.idleSince)[0]
    if (!line && canOpen > 0) lines.push(line = { id: String(lines.length + 1), pieces: [], idleSince: now() })
    line ??= ends[0]
    queue.splice(ahead, 1)
    for (const t of turns.values()) if (t.state === 'away' && (t.line === line || t.player === player)) close(t, t.player === player ? 'left' : 'passed')
    const turn = line.turn = { ticket: crypto.randomUUID(), player, line, stripHeight, after: line.pieces.length, state: 'open', isHeld, seenAt: now(), endsAt: now() + (isHeld ? limits.startMs : limits.turnMs), heldUntil: 0 }
    turns.set(turn.ticket, turn)
    return { turn }
  }

  function find(ticket) {
    sweep()
    const turn = turns.get(ticket)
    if (!turn) throw new Refused(404, 'No such turn.')
    if (isOver(turn)) throw new Refused(410, { shared: 'That turn was already shared.', passed: 'You were away, so the next person has your place.' }[turn.state] ?? 'That turn is over.')
    if (turn.state === 'away') { // back before anyone took the end
      if (lines.some(l => l.turn?.player === turn.player)) throw new Refused(409, 'You already have a turn.')
      turn.state = 'open'; turn.line.turn = turn; quit(turn.player)
    }
    turn.seenAt = now()
    return turn
  }
  /** Still at it. Any other call about the turn says so too. */
  const here = find

  /** They pressed Start, so the clock runs. A little is added for the trip here, so that a piece shared at the last second counts. */
  function start(ticket) {
    const turn = find(ticket)
    if (turn.isHeld) { turn.isHeld = false; turn.endsAt = now() + limits.turnMs + limits.slackMs }
    return turn
  }
  /** Leaves the queue. */
  function quit(player) { const i = queue.findIndex(p => p.player === player); if (i >= 0) queue.splice(i, 1) }

  /** Claude is drawing: a drawing asked for in time may finish a little late. */
  function keep(ticket) {
    const turn = find(ticket)
    if (now() <= turn.endsAt) turn.heldUntil = now() + limits.graceMs
    return turn
  }
  function leave(ticket) { close(find(ticket), 'left') }
  function share(ticket) {
    const turn = find(ticket), { line, player, stripHeight } = turn
    line.pieces.push({ n: line.pieces.length + 1, stripHeight, player })
    line.idleSince = now()
    close(turn, 'shared')
    return { line, piece: line.pieces.at(-1) }
  }

  /** Everything but when each person was last heard from, so that waiting or checking in alone changes nothing worth saving. */
  const save = () => ({ lines: lines.map(({ turn, ...line }) => line), queue: queue.map(p => p.player), turns: [...turns.values()].map(({ seenAt, ...t }) => ({ ...t, line: t.line.id })) })

  return { slackMs: limits.slackMs, lines, queue, sweep, ask, start, quit, find, here, keep, leave, share, save }
}
