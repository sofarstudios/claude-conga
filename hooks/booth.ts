// The DJ booth of a line: whoever opens the sound tool first is its DJ until they close it, and everyone in the line hears what they play. Then it is free for the next, first of all for someone who has the tool open already. The server only passes it on.
// What comes from it is made on a stranger's computer: guestFrom in groove.ts lets nothing through but known names and numbers.
import type { EngineInterface } from 'claude-code'
import { config } from '../config'
import { guest, guestFrom, playedNow, setGuest } from './groove'
import { changed, follow, isPlayingMusic, LOOP, moveOn } from './player'
import { call, lineDj, lineName, playerName, server } from './server'

/** Who the server says is the DJ, and whether that is this player. */
export let dj: string | undefined
let isMine = false
/** The line all of this is about, the number of the last music heard of, and whether there is a change to send. */
let where = '', rev = 0, isDirty = false
let sentAt = -Infinity, lookAt = 0, lookedAt = -Infinity, isRunning = false, isBusy = false
/** Whether the tool is open, and whether it is also on screen: one that is hidden takes no place. */
let isOpen = () => false, isSeen = () => false
/** Not before then: a server that would not have them is not asked again and again. */
let claimAt = 0
export function setBooth(open: () => boolean, seen: () => boolean) { isOpen = open; isSeen = seen }

/** Somebody else is the DJ, so nothing on the desk can be changed. */
export const isOthers = () => !!dj && !isMine
/** Somebody is the DJ, so a round stays longer before the next one comes. */
export const isHeld = () => isMine || !!guest
export const othersWords = () => config.dj.others.replace('{name}', dj ?? '')

/** After a change on the desk: it is kept and played here, and sent to the others. */
export function mixed($: EngineInterface, isQuick = false) {
  arrive($) // first, or the change would be forgotten with the line before
  changed($, isQuick)
  isDirty = true; moveAt = undefined
  watchBooth($)
}
/** The rounds moved on by themselves, so the others hear of it from the DJ. */
export function movedOn() { if (isMine) isDirty = true }
/** A DJ with the sound off hears no round end, so for the others theirs go by the clock. */
let moveAt: number | undefined
function keepMoving($: EngineInterface, now: number) {
  if (!isMine || isPlayingMusic()) return void (moveAt = undefined)
  moveAt ??= now + LOOP * config.dj.times
  if (now < moveAt) return
  moveAt = now + LOOP * config.music.times
  moveOn()
  $.ui.invalidate('ui.render')
}
/** Given up, by leaving the line or by hiding the panel for a while. Closing the app does the same after half a minute, by saying nothing more. Closing the tool is seen in `step`. */
export function leaveBooth($: EngineInterface) {
  if (isMine) void call($, 'DELETE', '/dj', undefined, where)
  empty($)
}
function empty($: EngineInterface) {
  const had = !!guest
  dj = undefined; isMine = isDirty = false; rev = 0; sentAt = lookedAt = -Infinity; lookAt = claimAt = 0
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
  if (!isMine && !isDirty && !isPlayingMusic() && !isSeen()) return void (isRunning = false)
  $.clock.after(config.dj.tickMs, () => void look($))
}
/** While the line itself is being fetched it says who the DJ is, so the music is asked for only when that is news. Otherwise by the clock. */
function isTimeToLook(now: number) {
  if (isSeen()) return now >= lookAt // they may be waiting for the place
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
    if (!isOpen()) {
      isDirty = false
      if (isMine) { // the tool was closed, so the place is free
        isMine = false; dj = undefined; sentAt = -Infinity; lookAt = now + config.dj.waitMs
        $.ui.invalidate('ui.render')
        return void (await call($, 'DELETE', '/dj', undefined, here))
      }
    } else if (isSeen() && !dj && !isMine && playerName && now >= claimAt) isDirty = true // first in gets it
    keepMoving($, now)
    if (isDirty ? now - sentAt >= config.dj.leastMs : isMine && now - sentAt >= config.dj.keepMs) {
      if (!playerName) return void (isDirty = false) // the server wants a name for the others to see
      const wasDirty = isDirty
      isDirty = false; sentAt = now
      const said = await call($, 'POST', '/dj', { groove: playedNow(), name: playerName }, here)
      if (here !== lineName) return void (said.status === 200 && call($, 'DELETE', '/dj', undefined, here)) // they left meanwhile
      if (said.status === 200) { isMine = true; dj = said.by || playerName; rev = said.rev; setGuest(undefined) }
      else if (said.status === 409) { isMine = false; dj = said.by || undefined; lookAt = 0 } // the desk shows whose it is, and what they play
      else if (said.status === 0 || said.status >= 500) isDirty = wasDirty // tried again
      else { isMine = false; claimAt = now + config.dj.noneMs } // a server that has no booth yet, or will not have this: they play for themselves
      $.ui.invalidate('ui.render')
    } else if (!isMine && isTimeToLook(now)) {
      lookAt = now + (isSeen() ? config.dj.waitMs : config.dj.lookMs); lookedAt = now
      const said = await call($, 'GET', `/dj?after=${rev}`, undefined, here)
      if (here !== lineName || isMine || isDirty) return
      if (said.status === 404) return void (lookAt = now + config.dj.noneMs)
      if (said.status !== 200) return
      const by = typeof said.by === 'string' && said.by ? said.by : undefined, wasBy = dj, had = JSON.stringify(guest)
      dj = by
      // The game was loaded anew while they were the DJ: the server knows them by their key.
      if (by && by === playerName && !guest && wasBy !== by) {
        if (isSeen()) return void (isDirty = true, dj = undefined)
        lookAt = 0
        return void (await call($, 'DELETE', '/dj', undefined, here)) // the tool is closed by now
      }
      const news = said.groove === undefined ? undefined : guestFrom(said.groove)
      if (typeof said.rev === 'number') rev = by ? said.rev : 0 // with nobody there, whoever comes next is heard from the start
      if (!by) setGuest(undefined)
      else if (said.groove !== undefined) setGuest(news)
      if (JSON.stringify(guest) !== had) follow($)
      if (wasBy !== by || JSON.stringify(guest) !== had) $.ui.invalidate('ui.render')
    }
  } finally { isBusy = false }
}
