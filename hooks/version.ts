// Keeping everyone on the same version: the server says which is newest, and an older game offers one button that updates it.
import type { EngineInterface } from 'claude-code'
import { config } from '../config'
import { clear, clearOwn, dataDir, isWorkingCopy, pluginData } from './files'
import { findChrome } from './picture'
import { ask, forget } from './server'

const parts = (v: string) => v.split('.').map(Number)
const isOlder = (a: string, b: string) => { const [x, y] = [parts(a), parts(b)], i = [0, 1, 2].find(i => x[i] !== y[i]); return i !== undefined && x[i]! < y[i]! }

/** Why the game cannot be played on this computer; empty when it can. */
export let missing = ''
export async function checkComputer($: EngineInterface) {
  const { platform } = await $.session.info().catch(() => ({ platform: undefined })), { base } = await $.session.version().catch(() => ({ base: undefined }))
  missing = platform === 'windows' || platform === 'wsl' ? config.needs.computer
    : base && isOlder(base.replace(/-.*/, ''), config.leastClaudeCode) ? config.needs.claudeCode.replace('{least}', config.leastClaudeCode)
    : await findChrome($).then(() => '', () => config.needs.chrome)
}

/** Whether this session is drawn only where the game is not played: a terminal, an editor or a phone. One that is drawn nowhere yet may be the desktop app's, before it has come up. */
export async function isElsewhere($: EngineInterface) {
  const surfaces = await $.session.surfaces().catch(() => [])
  return surfaces.length > 0 && !surfaces.includes('desktop')
}

/** What a newer version means here: nothing, an offer, or no play without it. */
export let outdated: '' | 'offer' | 'must' = ''
/** The version an update did not bring, though the server knows of it: it is not offered again, unless this one can no longer play. */
let missed = ''

export async function checkVersion($: EngineInterface) {
  const was = outdated
  if (await isWorkingCopy($)) return false
  const { newest, least } = await ask($, 'GET', '/version', undefined, undefined, {})
  if (typeof newest !== 'string' || typeof least !== 'string') return false // the server is away, or knows no better
  const { version } = JSON.parse(await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`))
  outdated = isOlder(version, least) ? 'must' : isOlder(version, newest) && newest !== missed ? 'offer' : ''
  if (outdated && missed !== newest) wanted = newest
  return outdated !== was
}
let wanted = ''

/** The version this computer just moved up to, until the player gets in line; empty the rest of the time. */
export let updatedTo = ''
export const endUpdateNews = () => { updatedTo = '' }
/** Whether this is a newer version than the one last played here. A copy from before versions were kept has only the player's name. */
export async function noticeUpdate($: EngineInterface) {
  const { version } = JSON.parse(await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`)), played = await $.store.get('version') as string | undefined
  if (played ? isOlder(played, version) : await $.store.get('name') ?? await $.store.get('shownName')) updatedTo = version
}
/** Only a session where the game is played counts, so the news is not used up by one where nobody sees it. */
export async function playedVersion($: EngineInterface) {
  const { version } = JSON.parse(await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`))
  await $.store.set('version', version)
}

/** The Claude Code that is running, which may not be on the path of an app. */
async function program($: EngineInterface) {
  const named = await $.env.get('CLAUDE_CODE_EXECPATH').catch(() => undefined)
  if (named) return named
  const { CLAUDE_PID } = await $.process.hookEnv().catch(() => ({}) as Record<string, string>)
  const said = CLAUDE_PID ? await $.process.run(['ps', '-o', 'comm=', '-p', CLAUDE_PID]).catch(() => undefined) : undefined
  return said?.stdout.trim().startsWith('/') ? said.stdout.trim() : 'claude'
}

/** Where an installed copy came from; nothing for one that runs from a folder of its own. */
function installedFrom($: EngineInterface) {
  const [, market, plugin] = /\/plugins\/cache\/([^/]+)\/([^/]+)\/[^/]+\/?$/.exec($.plugin.root) ?? []
  return { market, plugin }
}

/** Set once the game is uninstalled: this session still has it loaded, and it must leave nothing new behind. */
export let isGone = false

/** What follows /conga to take everything away: -full, --full or full, with the long dash a Mac makes of two as well. */
export const isFull = (words: string) => /^uninstall\s+[-\u2013\u2014]*full$/.test(words)

/** The link in Claude Code's skills folder that this copy runs from, if that is how it got here. Only ever a link, and only one that leads to this copy. */
async function linkHere($: EngineInterface, data: string | undefined) {
  if (!data) return
  const link = data.replace(/\/plugins\/data\/[^/]+$/, '/skills/conga')
  const [at, root] = await Promise.all([link, $.plugin.root].map(path => $.fs.stat(path, { resolve: true }).catch(() => undefined)))
  return at?.isLink && at.realPath && at.realPath === root?.realPath ? link : undefined
}

/** For a copy that was not installed: all it kept, and the link it runs from. The folder it is in is somebody's own, so nothing in it is touched. */
async function removeCopy($: EngineInterface): Promise<string> {
  const data = await pluginData($), link = await linkHere($, data)
  const folder = (await $.fs.stat($.plugin.root, { resolve: true }).catch(() => undefined))?.realPath ?? $.plugin.root // by its own name: the link is about to go
  isGone = true
  const isCleared = !data || await clearOwn($, data)
  await forget($)
  const isUnlinked = !!link && await $.fs.remove(link).then(() => true, () => false) // last: Claude Code may let go of the game at once
  return `Claude Conga is gone: your name, your key, your music and what you have seen${isCleared ? ', with the drawings in its data folder' : ''}${isUnlinked ? ', and its link in Claude Code' : ''}. Start a new session to finish.${isCleared ? '' : ` Some files could not be removed from ${data}.`} The game's own folder was not touched: ${folder}${isUnlinked ? '' : '. While it is there, the game can come back'}`
}

/** Takes the game off this computer with all it kept: Claude Code's own uninstaller leaves what the game remembers. In full, also the copy of the game that uninstaller leaves behind. */
export async function uninstallGame($: EngineInterface, isAll = false): Promise<string> {
  const { market, plugin } = installedFrom($)
  if (!market || !plugin) {
    if (isAll) return removeCopy($)
    await forget($)
    return 'Claude Conga has forgotten you: your name, your key and what you have seen. The game and your saved drawings are still here: /conga uninstall -full removes the rest. Type /conga to start as a new player.'
  }
  const claude = await program($), data = await dataDir($), all = isAll ? await pluginData($) : undefined
  const run = async (...args: string[]) => { const { exitCode, stdout, stderr } = await $.process.run([claude, 'plugin', ...args], { timeoutMs: 60_000 }); return exitCode === 0 ? '' : (stderr || stdout).trim().slice(0, 200) }
  const trouble = await run('uninstall', `${plugin}@${market}`)
  if (trouble) return `Claude Conga could not be uninstalled: ${trouble}`
  isGone = true
  await clear($, data)
  await forget($)
  const left = await run('marketplace', 'remove', market)
  if (isAll) {
    const cache = $.plugin.root.replace(/\/[^/]+\/?$/, ''), kept: string[] = []
    for (const dir of [all, cache]) if (dir && !await clearOwn($, dir)) kept.push(dir)
    await $.fs.remove(cache.replace(/\/[^/]+$/, '')).catch(() => {}) // the marketplace's folder, which only goes when it is empty
    return `Claude Conga is gone: the game, your name, your key, your music and your drawings. Start a new session to finish. Drawings you shared stay in their lines.${kept.length ? ` Some files could not be removed from ${kept.join(' and ')}.` : ''}${left ? ` Its marketplace could not be removed: ${left}` : ''}`
  }
  return `Claude Conga is uninstalled, and your name, key and drawings are gone from this computer. Drawings you shared stay in their lines.${left ? ` Its marketplace could not be removed: ${left}` : ''}`
}

/** Fetches the new version with Claude Code's own updater. The desktop app sees that and loads it by itself; a command for it would only show up in the chat. Gives back what to tell the player when it is not simply there. */
export async function updateGame($: EngineInterface, isInApp: boolean): Promise<string | undefined> {
  const { market, plugin } = installedFrom($)
  if (!market || !plugin) return 'This copy of the game was not installed from its home, so it cannot update itself. Install it again to get the newest version.'
  const claude = await program($)
  for (const args of [['marketplace', 'update', market], ['update', `${plugin}@${market}`]]) {
    const { exitCode, stdout, stderr } = await $.process.run([claude, 'plugin', ...args], { timeoutMs: 90_000 })
    if (exitCode !== 0) return `Claude Conga could not update: ${(stderr || stdout).trim().slice(0, 200)}`
  }
  const { stdout } = await $.process.run([claude, 'plugin', 'list', '--json'])
  const now = (JSON.parse(stdout) as { id: string; version: string }[]).filter(p => p.id === `${plugin}@${market}`)
  if (!now.some(p => !isOlder(p.version, wanted))) {
    missed = wanted
    if (outdated === 'offer') outdated = ''
    return 'The new version is not out everywhere yet. Try again later.'
  }
  // This ends the running copy. Where a session cannot do that, this one is still here a little later.
  if (!isInApp) await $.command.run({ command: 'reload-plugins' }).catch(() => {})
  await $.clock.sleep(isInApp ? config.reloadMs : 2000)
  if (outdated === 'offer') outdated = ''
  return 'Claude Conga is updated. Start a new session to play.'
}
