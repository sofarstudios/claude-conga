// Where the game keeps things.
import type { EngineInterface } from 'claude-code'

let home: Promise<string> | undefined

/** Where the conga line is kept: the plugin's own data folder, which outlives updates, or `data/` in a working copy that has one. */
export function dataDir($: EngineInterface): Promise<string> {
  return (home ??= findData($).then(data => `${data}/inked`))
}

let line: string | undefined
/** Where the conga line on show is: the one drawn alone, or one of those shared with other people. */
export async function lineDir($: EngineInterface): Promise<string> { return line ?? dataDir($) }
export function setLine(dir: string) { line = dir }

let working: Promise<boolean> | undefined

/** A copy the game is being made in, with its own `data/turns`; an installed game has none. Only here do the maker's things show. */
export function isWorkingCopy($: EngineInterface): Promise<boolean> {
  return (working ??= $.fs.list(`${$.plugin.root}/data/turns`).then(() => true, () => false))
}

async function findData($: EngineInterface) {
  const local = `${$.plugin.root}/data`
  if (await isWorkingCopy($)) return local
  return (await $.process.hookEnv().catch(() => ({}) as Record<string, string>)).CLAUDE_PLUGIN_DATA ?? local
}

/** Claude Code's own folder for this copy of the game's files, whole; nothing when it is not plainly that. */
export async function pluginData($: EngineInterface): Promise<string | undefined> {
  const { CLAUDE_PLUGIN_DATA: at } = await $.process.hookEnv().catch(() => ({}) as Record<string, string>)
  return at && /^\/.+\/plugins\/data\/conga[\w.-]*$/.test(at) ? at : undefined
}

/** Removes one of Claude Code's own folders for the game, only where it is the folder itself: one that is a link, or is reached through a link of another name, is left. True once it is gone. */
export async function clearOwn($: EngineInterface, dir: string): Promise<boolean> {
  const at = await $.fs.stat(dir, { resolve: true }).catch(() => undefined)
  const own = /\/plugins\/(?:data|cache)\/.+$/.exec(dir)?.[0]
  if (at && own && !at.isLink && at.realPath?.endsWith(own)) await clear($, dir)
  return !(await $.fs.exists(dir).catch(() => true))
}

/** Removes a folder and all in it. A link in it goes, and what it leads to stays. What will not go is left. */
export async function clear($: EngineInterface, dir: string): Promise<void> {
  await Promise.all((await $.fs.list(dir).catch(() => [])).map(f => (f.kind === 'dir' ? clear($, `${dir}/${f.name}`) : $.fs.remove(`${dir}/${f.name}`).catch(() => {}))))
  await $.fs.remove(dir).catch(() => {})
}
