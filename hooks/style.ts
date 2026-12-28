// The looks a room can have. A line is kept once for each look it has been seen in (see `folder`), inked anew from the same sketches.
import { config } from '../config'

export type Style = {
  /** What players see it called. */
  name: string
  /** How picture/page.html inks it. */
  ink: 'blacklight' | 'pen' | 'engraving' | 'print'
  /** What it is drawn on: the bare canvas, and the pane round it. */
  ground: string
  /** The handwriting on the bare canvas. */
  note: string
  /** The live sketch's lines, and how strongly it is coloured in. */
  pencil: { line: string; fill: number }
  /** Added to the name of a line's folder. */
  folder: string
}

export const styles = {
  blackLight: { name: 'Black Light', ink: 'blacklight', ground: '#0e0820', note: '#ffffff', pencil: { line: '#cdbfff', fill: 0.4 }, folder: '-black-light' },
  classic: { name: 'Classic', ink: 'pen', ground: '#f1e9d8', note: '#55565c', pencil: { line: '#55565c', fill: 0.28 }, folder: '' },
} satisfies Record<string, Style>

/** The look of the line on show. */
export let style: Style = styles.classic

/** A look by the name the server knows it by; nothing for one this copy has not heard of. */
export const lookOf = (name: unknown): Style | undefined => (typeof name === 'string' && Object.hasOwn(styles, name) ? (styles as Record<string, Style>)[name] : undefined)
export const keyOf = (look: Style) => Object.keys(styles).find(key => (styles as Record<string, Style>)[key] === look)!
/** The one after it, round and round. */
export const nextLook = (look: Style): Style => { const all = Object.values(styles) as Style[]; return all[(all.indexOf(look) + 1) % all.length]! }

/** The look a room starts with: its own, if it is in the settings, or the one for all others. */
export const styleOf = (room: string): Style => styles[(config.styles.rooms as Record<string, keyof typeof styles>)[room] ?? config.styles.others]
export function setStyle(to: Style) { style = to }

/** The look a line starts with, by the folder it is kept in: for drawings that do not say their own. Work on a line may go on after the player has left it for one with another look. */
export const styleIn = (dir: string): Style => Object.values(styles).find(s => s.folder && dir.endsWith(s.folder)) ?? styles.classic
