// The DJ booth of a line: whoever changes the music first is its DJ until they leave the line, and everyone in it hears what they play. The server only passes it on.
// What comes from it is made on a stranger's computer: guestFrom in groove.ts lets nothing through but known names and numbers.
import type { EngineInterface } from 'claude-code'
import { config } from '../config'
import { guest, guestFrom, playedNow, setGuest } from './groove'
import { changed, follow, isPlayingMusic } from './player'
import { call, lineDj, lineName, playerName, server } from './server'

/** Who the server says is the DJ, and whether that is this player. */
export let dj: string | undefined
let isMine = false
/** The line all of this is about, the number of the last music heard of, and whether there is a change to send. */
let where = '', rev = 0, isDirty = false
let sentAt = -Infinity, lookAt = 0, lookedAt = -Infinity, isRunning = false, isBusy = false
let isDeskUp = () => false
export function setBooth(isUp: () => boolean) { isDeskUp = isUp }

/** Somebody else is the DJ, so nothing on the desk can be changed. */
export const isOthers = () => !!dj && !isMine
/** The rounds stay as they were chosen, instead of following one another. */
export const isHeld = () => isMine || !!guest
export const othersWords = () => config.dj.others.replace('{name}', dj ?? '')

/** After a change on the desk: it is kept and played here, and sent to the others. */
export function mixed($: EngineInterface, isQuick = false) {
  arrive($) // first, or the change would be forgotten with the line before
  changed($, isQuick)
  isDirty = true
  watchBooth($)
}
/** Given up, by leaving the line or closing the panel. Closing the app does the same after half a minute, by saying nothing more. */
export function leaveBooth($: EngineInterface) {
  if (isMine) void call($, 'DELETE', '/dj', undefined, where)
  empty($)
}
function empty($: EngineInterface) {
  const had = !!guest
  dj = undefined; isMine = isDirty = false; rev = 0; sentAt = lookedAt = -Infinity; lookAt = 0
  setGuest(undefined)
  if (had) follow($)
}

/** In another line than before nothing is known yet. */
function arrive($: EngineInterface) { if (where !== lineName) { empty($); where = lineName } }

/** Runs while there is a DJ to be or music to follow, and ends by itself. */
export function watchBooth($: EngineInterface) {
  if (isRunning) return
  isRunning = true
  void look($)
}
async function look($: EngineInterface) {
  await step($).catch(() => {})
  if (!isMine && !isDirty && !isPlayingMusic() && !isDeskUp()) return void (isRunning = false)
  $.clock.after(config.dj.tickMs, () => void look($))
}
/** While the line itself is being fetched it says who the DJ is, so the music is asked for only when that is news. Otherwise by the clock. */
function isTimeToLook(now: number) {
  const told = lineDj?.where === where && now - lineDj.at < config.dj.lookMs * 1.5 ? lineDj : undefined
  if (!told || !lookAt) return now >= lookAt
  return told.at > lookedAt && (told.by !== dj || (!!told.by && !!told.rev && told.rev !== rev))
}
async function step($: EngineInterface) {
  if (isBusy || !(await server($))) return
  arrive($)
  const now = await $.clock.now(), here = where
  isBusy = true
  try {
    if (isDirty ? now - sentAt >= config.dj.leastMs : isMine && now - sentAt >= config.dj.keepMs) {
      if (!playerName) return void (isDirty = false) // the server wants a name for the others to see
      const wasDirty = isDirty
      isDirty = false; sentAt = now
      const said = await call($, 'POST', '/dj', { groove: playedNow(), name: playerName }, here)
      if (here !== lineName) return void (said.status === 200 && call($, 'DELETE', '/dj', undefined, here)) // they left meanwhile
      if (said.status === 200) { isMine = true; dj = said.by || playerName; rev = said.rev; setGuest(undefined) }
      else if (said.status === 409) { isMine = false; dj = said.by || undefined; lookAt = 0 } // the desk shows whose it is, and what they play
      else if (said.status === 0 || said.status >= 500) isDirty = wasDirty // tried again
      else isMine = false // a server that has no booth yet, or will not have this: they play for themselves
      $.ui.invalidate('ui.render')
    } else if (!isMine && isTimeToLook(now)) {
      lookAt = now + config.dj.lookMs; lookedAt = now
      const said = await call($, 'GET', `/dj?after=${rev}`, undefined, here)
      if (here !== lineName || isMine || isDirty) return
      if (said.status === 404) return void (lookAt = now + config.dj.noneMs)
      if (said.status !== 200) return
      const by = typeof said.by === 'string' && said.by ? said.by : undefined, wasBy = dj, had = JSON.stringify(guest)
      dj = by
      // The game was loaded anew while they were the DJ: the server knows them by their key.
      if (by && by === playerName && !guest && wasBy !== by) return void (isDirty = true, dj = undefined)
      const news = said.groove === undefined ? undefined : guestFrom(said.groove)
      if (typeof said.rev === 'number') rev = by ? said.rev : 0 // with nobody there, whoever comes next is heard from the start
      if (!by) setGuest(undefined)
      else if (said.groove !== undefined) setGuest(news)
      if (JSON.stringify(guest) !== had) follow($)
      if (wasBy !== by || JSON.stringify(guest) !== had) $.ui.invalidate('ui.render')
    }
  } finally { isBusy = false }
}
