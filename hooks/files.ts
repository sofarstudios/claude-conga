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

/** Removes a folder and all in it. What will not go is left. */
export async function clear($: EngineInterface, dir: string): Promise<void> {
  await Promise.all((await $.fs.list(dir).catch(() => [])).map(f => (f.kind === 'dir' ? clear($, `${dir}/${f.name}`) : $.fs.remove(`${dir}/${f.name}`).catch(() => {}))))
  await $.fs.remove(dir).catch(() => {})
}
