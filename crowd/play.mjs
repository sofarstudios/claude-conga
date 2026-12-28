// A crowd plays Claude Conga together. One command: node crowd/play.mjs
//   --quick         no Claude: stand-in drawings on a clock twelve times as fast, under a minute, costs nothing
//   --pieces 8      stop once this many are shared        --players 8    how many different people
//   --lines 2       conga lines side by side              --seed 1       deal out the same people and troubles again
//   --at URL        play on the real server instead of a stand-in; with --quick, one started by `npm run fast` in server/
//   --exit          do not stay open afterwards
// People come and go, wait, draw, change their minds and misbehave, only ever through the server's own calls.
import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { parseArgs } from 'node:util'
import { config, draw, inkedPage, kept, starter, startPictures } from './game.mjs'
import { startHost } from './host.mjs'; import { people, troubles } from './people.mjs'; import { claudeBrain, quickBrain, usage } from './brains.mjs'

const { values: asked } = parseArgs({ options: { quick: { type: 'boolean' }, exit: { type: 'boolean' }, pieces: { type: 'string' }, players: { type: 'string' }, lines: { type: 'string' }, seed: { type: 'string' }, at: { type: 'string' } } })
const count = (name, otherwise, most) => {
  const n = Number(asked[name] ?? otherwise)
  if (Number.isInteger(n) && n >= 1 && n <= most) return n
  console.error(`--${name} must be a whole number from 1 to ${most}.`); process.exit(2)
}
const isQuick = !!asked.quick, pieces = count('pieces', 8, 500), size = count('players', isQuick ? 16 : 8, people.length), maxLines = count('lines', isQuick ? 3 : 2, 20), seed = count('seed', 1 + Math.floor(Math.random() * 9999), 1e9)
const speed = isQuick ? 12 : 1, everyOther = isQuick ? 2 : 3, ms = real => real / speed
let s = seed; const random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const pause = real => new Promise(r => setTimeout(r, ms(real))), someTime = (a, b) => pause((a + random() * (b - a)) * 1000)

const brain = isQuick ? quickBrain(random) : claudeBrain
await brain.check().catch(error => {
  console.error(`The players could not reach Claude: ${error.message}\n\nSign in with: claude auth login\nOr play without Claude: node crowd/play.mjs --quick`)
  process.exit(2)
})

const AWAY = 30_000, CHECK_IN = 10_000 // a player this quiet has left, so the game says it is still there this often
const dir = path.join(os.homedir(), '.cache/conga-crowd', new Date().toISOString().replace(/[:.]/g, '-'))
fs.mkdirSync(dir, { recursive: true })
const now = new Map(), feed = [] // what each person is up to, and what has happened
const checks = [], startedAt = Date.now(); let state = 'playing'
const base = (asked.at ?? await startHost({ turnMs: ms(config.turnMs), graceMs: ms(90_000), placeMs: ms(30_000), startMs: ms(60_000), slackMs: ms(10_000), awayMs: ms(AWAY), maxLines })).replace(/\/$/, '')
/** A real server gives each player a key and knows them by its first half; the stand-in goes by name. */
const keys = new Map(), holders = new Map(), idOf = name => keys.get(name)?.split('.')[0] ?? name
if (asked.at) for (const { name } of people.slice(0, size)) keys.set(name, (await (await fetch(base + '/keys', { method: 'POST' })).json()).key)
const say = (who, kind, text, line) => {
  const e = { n: feed.length + 1, seconds: Math.round((Date.now() - startedAt) / 1000), kind, player: who.name, line, text }
  feed.push(e); fs.appendFileSync(path.join(dir, 'events.jsonl'), JSON.stringify(e) + '\n')
  console.log(`${String(e.seconds).padStart(4)}s  ${who.name.padEnd(11)} ${text}${line ? ` (line ${line})` : ''}`)
}

async function call(method, route, body) {
  const name = body?.player ?? holders.get(route.split('/')[2])
  const res = await fetch(base + route, { method, headers: { 'Content-Type': 'application/json', ...(keys.has(name) && { 'X-Conga-Key': keys.get(name) }) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(180_000) })
  const said = { status: res.status, ...(await res.json().catch(() => ({}))) }
  if (said.ticket) holders.set(said.ticket, name)
  return said
}

// What the players saw, to hold the server to afterwards.
const seen = { turns: [], receipts: [], tried: {}, longestWait: 0, failures: [] }
const expect = (what, isRight, got) => { (seen.tried[what] ??= { right: 0, wrong: [] }); if (isRight) seen.tried[what].right++; else seen.tried[what].wrong.push(got) }

const vanished = new Set(), lockedOut = new Set()

/** What a player's game does by itself all through a turn, until it is closed or loses its connection. */
async function checkIn(ticket, held, game) {
  for (;;) {
    await pause(CHECK_IN)
    if (!game.isOpen) return
    const said = await call('POST', `/turns/${ticket}/here`).catch(error => ({ status: error.message }))
    if (!game.isOpen || Date.now() > held.to - 50) return
    if (!game.isOffline) expect('Checking in keeps the turn', said.status === 200, `${held.who}: ${said.status}`)
    while (game.isOffline) await pause(1000)
  }
}

/** Someone has gone without a word: how long the next person has to wait for the line. */
async function untilFree(who, line) {
  const from = Date.now(), most = ms(AWAY + 15_000) + 500
  while (Date.now() - from < most) {
    if ((await call('GET', `/lines/${line}`)).taken !== idOf(who.name)) return expect('A line left behind is free within 45 seconds', true)
    await pause(2000)
  }
  expect('A line left behind is free within 45 seconds', false, `${who.name}, line ${line}`)
}

/** One person's visit, from walking in to walking out. */
async function visit(who, trouble, game) {
  const doing = text => now.set(who.name, text)
  say(who, 'arrived', trouble ? `arrives, and ${troubles[trouble]}` : 'arrives')
  const stripHeight = Math.round(70 + random() * 90) // it depends on how wide their panel is
  const ask = () => call('POST', '/turns', { player: who.name, stripHeight })
  const cameAt = Date.now(); let turn, last = Infinity
  for (;;) {
    if (state !== 'playing') return
    const answers = await Promise.all(trouble === 'doubleClicks' && last === Infinity ? [ask(), ask()] : [ask()]), got = answers.filter(a => a.status === 200)
    if (answers.length > 1) expect('Pressing start twice gives one turn', got.length <= 1, `${got.length} turns`)
    turn = got[0]
    if (turn) break
    const wait = answers.find(a => a.status === 202)
    // Someone who vanished and is back while the server still holds their old turn. The server gives them no way into it.
    if (!wait && answers[0].status === 409 && vanished.has(who.name)) {
      if (!lockedOut.has(who.name)) say(who, 'waiting', 'is back, but locked out by the turn they left')
      lockedOut.add(who.name); doing('locked out by their old turn'); await pause(5000); continue
    }
    if (!wait) throw new Error(`could not get a turn: ${answers[0].status} ${answers[0].error}`)
    expect('Nobody moves back in the queue', wait.ahead <= last, `${who.name} went from ${last} ahead to ${wait.ahead}`)
    if (last === Infinity) say(who, 'waiting', `waits, ${wait.ahead} ahead`)
    last = wait.ahead; doing(`waiting, ${last} ahead`)
    if (trouble === 'isImpatient') { await someTime(3, 8); return say(who, 'gone', 'wanders off') }
    await pause(5000)
  }
  seen.longestWait = Math.max(seen.longestWait, Date.now() - cameAt)
  vanished.delete(who.name)
  const { ticket, line } = turn, endsAt = Date.now() + turn.msLeft, held = { who: who.name, line, after: turn.after, from: Date.now(), to: endsAt }
  seen.turns.push(held)
  held.carriesOn = turn.from
  void checkIn(ticket, held, game)
  doing('looking at the strip')
  // Their own game makes the strip, and later the picture; the server only ever holds shorthand.
  if (!isQuick) Object.assign(turn, await startPictures(turn.from ?? starter, stripHeight))

  doing(`thinking, on line ${line}`)
  await someTime(3, 20)
  if (trouble === 'changesMind') {
    held.to = Date.now()
    const left = await call('DELETE', `/turns/${ticket}`)
    expect('A turn can be given back', left.status === 200, left.status)
    return say(who, 'gone', 'gives the turn back', line)
  }
  let idea = await brain.idea(who, turn), sketch
  say(who, 'idea', `asks for “${idea}”`, line)
  if (trouble === 'vanishes') { vanished.add(who.name); game.isOpen = false; held.to = Math.min(held.to, Date.now() + ms(AWAY - CHECK_IN) - 100); say(who, 'gone', 'vanishes without a word', line); now.delete(who.name); return untilFree(who, line) }
  if (trouble === 'dropsOut') {
    const droppedAt = Date.now()
    game.isOffline = true; doing('offline'); say(who, 'waiting', 'loses the connection', line)
    await pause(AWAY + 15_000)
    const back = await call('POST', `/turns/${ticket}/here`), next = seen.turns.find(t => t !== held && t.line === line && t.from > droppedAt)
    expect('Someone who drops out gets the turn back unless it was taken', back.status === (next ? 410 : 200), `${who.name}: ${back.status}, ${next ? `taken by ${next.who}` : 'not taken'}`)
    if (back.status !== 200) { game.isOpen = false; held.to = Math.min(held.to, droppedAt + ms(AWAY - CHECK_IN) - 100); return say(who, 'gone', next ? `is back, but ${next.who} has the line now` : 'is back, but the turn is over', line) }
    game.isOffline = false; say(who, 'waiting', 'is back, and still has the turn', line)
  }
  for (let version = 1; version <= 3; version++) {
    // Someone late has left the drawing alone, so nothing holds their turn.
    if (trouble !== 'isLate') { const kept = await call('POST', `/turns/${ticket}/keep`); if (kept.status === 200) held.to = Date.now() + kept.msLeft; else if (!sketch) return say(who, 'gone', 'ran out of time', line); else break }
    doing(`Claude is drawing “${idea}”`)
    if (isQuick) await someTime(15, 40)
    sketch = await brain.draw(turn, idea, sketch).catch(error => { if (sketch) return sketch; throw error })
    doing(`looking at “${idea}”`)
    if (isQuick) await someTime(3, 10)
    // Drawn here first, as in the game, so they see it before sharing.
    let change
    if (isQuick) change = await brain.look()
    else {
      const png = await draw(sketch, turn.strip)
      if (Date.now() < endsAt) change = await brain.look(who, idea, png)
    }
    if (!change || Date.now() > endsAt || version === 3) break
    idea = change
    say(who, 'idea', `asks for a change: “${idea}”`, line)
  }
  const share = body => call('POST', `/turns/${ticket}/piece`, body)
  sketch = `# ${idea}\n${sketch}` // Claude's plan, which can echo the prompt
  if (trouble === 'isLate') {
    doing('forgot the time'); await new Promise(r => setTimeout(r, Math.max(0, endsAt - Date.now()) + 300))
    const late = await share({ sketch })
    expect('A late piece is refused', late.status === 410, late.status)
    return say(who, 'refused', late.status === 410 ? 'shares too late and is refused' : `shares late: ${late.status}`, line)
  }
  if (trouble === 'sendsJunk') {
    for (const junk of [{}, { sketch: 'hello there' }, { sketch: '<script>alert(1)</script>\n'.repeat(9) }, { sketch: 'x'.repeat(50_000) }]) { const said = await share(junk); expect('Junk is refused', said.status >= 400 && said.status < 500, said.status) }
    say(who, 'refused', 'sends junk and is refused', line)
  }
  doing('sharing'); held.to = Math.min(held.to, Date.now())
  const answers = await Promise.all(trouble === 'doubleClicks' ? [share({ sketch }), share({ sketch })] : [share({ sketch })]), good = answers.filter(a => a.status === 200)
  if (answers.length > 1) expect('Pressing share twice adds one piece', good.length <= 1, `${good.length} pieces`)
  if (!good.length) return say(who, 'refused', `could not share: ${answers[0].error}`, line)
  seen.receipts.push({ who: who.name, line, n: good[0].piece?.n, after: turn.after, sketch: kept(sketch) })
  say(who, 'happy', `shares piece ${good[0].piece?.n}`, line)
}

// The page to watch on, drawn from what the server gives anyone who asks.
const allLines = async () => {
  const { lines = [] } = await call('GET', '/lines')
  return Promise.all(lines.map(async l => {
    const got = []
    while (got.length < l.pieces.length) { const { pieces: more = [] } = await call('GET', `/lines/${l.id}/sketches?after=${got.length}`); if (!more.length) break; got.push(...more) }
    return { ...l, pieces: got }
  }))
}
const watching = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost'), piece = url.pathname.match(/^\/ink\/([\w-]+)\/(\d+)$/), html = text => res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(text)
  try {
    if (url.pathname === '/') return void html(fs.readFileSync(new URL('./watch.html', import.meta.url)))
    if (piece) return void html(inkedPage((await call('GET', `/lines/${piece[1]}/sketches?after=${piece[2] - 1}`)).pieces[0].sketch))
    if (url.pathname !== '/watch') return void res.writeHead(404).end()
    const { lines, waiting } = await call('GET', '/lines')
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ state, isQuick, goal: pieces, shared: seen.receipts.length, lines, waiting, people: [...now].map(([name, doing]) => ({ name, doing })), checks, events: feed.slice(Number(url.searchParams.get('since')) || 0) }))
  } catch { res.writeHead(502).end() }
})
await new Promise(done => watching.listen(0, '127.0.0.1', done))
const page = `http://127.0.0.1:${watching.address().port}`
console.log(`${size} people, ${pieces} pieces, ${asked.at ? `on ${base}` : `up to ${maxLines} lines`}, ${isQuick ? 'without Claude' : 'each with Claude'}. Seed ${seed}.\nWatch: ${page}\n`)
if (process.stdout.isTTY && process.platform === 'darwin') spawn('open', [page], { stdio: 'ignore' }).on('error', () => {})

// The door: people drift in, now and then in a rush. Anyone who has left may come back.
const before = await call('GET', '/lines'), out = people.slice(0, size).sort(() => random() - 0.5), deal = Object.keys(troubles), visits = new Set()
let arrivals = 0, crashes = 0
const onPath = () => visits.size
// A quick run goes on until every kind of trouble has come in.
while ((seen.receipts.length < pieces || (isQuick && arrivals < deal.length * everyOther)) && crashes < 5 && arrivals < pieces * 6 + 12) {
  if (out.length && onPath() < maxLines * 3) {
    const who = out.shift(), trouble = arrivals % everyOther === everyOther - 1 ? deal[Math.floor(arrivals / everyOther) % deal.length] : undefined
    const game = { isOpen: true, isOffline: false }
    arrivals++
    const going = visit(who, trouble, game).catch(error => { crashes++; seen.failures.push(`${who.name}: ${error.message}`); say(who, 'broken', `trouble: ${error.message}`) })
      .finally(async () => { game.isOpen = false; now.delete(who.name); visits.delete(going); await someTime(10, 40); out.push(who) })
    visits.add(going)
  }
  await (random() < 0.3 ? pause(500) : someTime(4, 25))
}
state = 'closing'
console.log('\nThe door closes; the last turns finish.')
await Promise.all(visits)
// Turns nobody finished are given up by the server on its own.
const patience = Date.now() + ms(config.turnMs + 90_000) + 5000; let after
do { after = await call('GET', '/lines'); if (after.lines.every(l => !l.taken)) break; await new Promise(r => setTimeout(r, 500)) } while (Date.now() < patience)

const check = (what, wrong, note = '') => checks.push({ what, isRight: !wrong.length, wrong: wrong.slice(0, 5), note })
const were = new Map((before.lines ?? []).map(l => [l.id, l.pieces.length])), spots = seen.receipts.map(r => `${r.line}/${r.n}`)
check('Every shared piece is on its line, in the player’s own place', seen.receipts.filter(r => r.n !== r.after + 1 || after.lines.find(l => l.id === r.line)?.pieces[r.n - 1]?.player !== idOf(r.who)).map(r => `${r.who}, line ${r.line} piece ${r.n}`), `${spots.length} pieces`)
check('No piece is lost, doubled or uninvited', new Set(spots).size === spots.length && (asked.at || after.lines.reduce((n, l) => n + l.pieces.length - (were.get(l.id) ?? 0), 0) === spots.length) ? [] : ['the counts differ'])
const clash = []
for (const a of seen.turns) for (const b of seen.turns) if (a !== b && a.line === b.line && b.from >= a.from && b.from < a.to - 50) clash.push(`${a.who} and ${b.who}, line ${a.line}`)
check('Two people never hold the same end', clash, `${seen.turns.length} turns`)
check('Every end is free again once all have gone', after.lines.filter(l => l.taken).map(l => `line ${l.id}, ${l.taken}`))
check('Each line is as tall as its pieces', after.lines.filter(l => l.pieces.length && l.height !== l.pieces.reduce((h, p, i) => h + config.full.height - (i ? p.stripHeight : 0), 0)).map(l => `line ${l.id}`))
for (const [what, { right, wrong }] of Object.entries(seen.tried)) check(what, wrong.map(String), `${right + wrong.length} tried`)
const held = await allLines(), sketchAt = (line, n) => held.find(l => l.id === line)?.pieces[n - 1]?.sketch
check('Each drawing is kept as it was sent, without the player’s words', seen.receipts.filter(r => sketchAt(r.line, r.n) !== r.sketch).map(r => `${r.who}, line ${r.line} piece ${r.n}`))
check('Everyone carries on from the newest piece', seen.turns.filter(t => (t.after ? sketchAt(t.line, t.after) : null) !== t.carriesOn).map(t => `${t.who}, line ${t.line}`))
check('Nothing broke', seen.failures)
check(`${pieces} pieces were shared`, spots.length >= pieces ? [] : [`only ${spots.length}`])

const facts = { seed, isQuick, seconds: Math.round((Date.now() - startedAt) / 1000), visits: arrivals, lockedOut: [...lockedOut], turns: seen.turns.length, pieces: spots.length, longestWaitSeconds: isQuick ? null : Math.round(seen.longestWait / 1000), claude: isQuick ? null : usage, checks }
fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(facts, null, 1))
state = 'done'
const isGood = checks.every(c => c.isRight)
console.log('\n' + checks.map(c => `${c.isRight ? '✓' : '✗'} ${c.what}${c.note ? ` (${c.note})` : ''}${c.isRight ? '' : `: ${c.wrong.join('; ')}`}`).join('\n'))
if (lockedOut.size) console.log(`\nWorth knowing: ${[...lockedOut].join(' and ')} left mid-turn, came back, and could not play until the old turn ran out.`)
const never = deal.slice(Math.floor(arrivals / everyOther))
if (never.length) console.log(`\nToo short a run for: ${never.map(t => troubles[t]).join('; ')}.`)
console.log(`\n${arrivals} visits, ${seen.turns.length} turns, ${spots.length} pieces in ${facts.seconds} seconds.${isQuick ? '' : ` Longest wait ${facts.longestWaitSeconds}s. Claude was asked ${usage.calls} times.`}\nKept in ${dir}`)
process.exitCode = isGood ? 0 : 1
if (asked.exit) process.exit()
console.log(`Still showing at ${page}. Ctrl-C to close.`)
