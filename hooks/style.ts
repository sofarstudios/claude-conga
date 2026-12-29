// The looks a line can have. The line decides for every drawing in it, whatever it was made in; the main line is always in the one of the settings. A line is kept once for each look it has been seen in (see `folder`), inked anew from the same sketches.
import { config } from '../config'

export type Style = {
  /** What players see it called, and what they type after /conga style. */
  name: string
  word: string
  /** How picture/page.html inks it. */
  ink: 'blacklight' | 'pen' | 'engraving' | 'print'
  /** What it is drawn on: the bare canvas, and the pane round it. */
  ground: string
  /** What the blurred drawing above a page fades into at its top: paper of this colour, or the disco room out of focus where there is none. */
  behind?: string
  /** The handwriting on the bare canvas. */
  note: string
  /** The live sketch's lines, and how strongly it is coloured in. */
  pencil: { line: string; fill: number }
  /** Added to the name of a line's folder. A new number when the ink changes, so that lines kept in the old one are inked anew. */
  folder: string
}

export const styles = {
  blackLight: { name: 'Black Light', word: 'black-light', ink: 'blacklight', ground: '#0e0820', note: '#ffffff', pencil: { line: '#cdbfff', fill: 0.4 }, folder: '-black-light-3' },
  classic: { name: 'Classic', word: 'classic', ink: 'pen', ground: '#f1e9d8', behind: '#ece4d0', note: '#55565c', pencil: { line: '#55565c', fill: 0.28 }, folder: '' },
} satisfies Record<string, Style>

/** The look of the line on show. */
export let style: Style = styles.classic

/** A look by the name the server knows it by; nothing for one this copy has not heard of. */
export const lookOf = (name: unknown): Style | undefined => (typeof name === 'string' && Object.hasOwn(styles, name) ? (styles as Record<string, Style>)[name] : undefined)

/** The look a line starts with: its own, if it is in the settings, or the one for all others. */
export const styleOf = (line: string): Style => styles[(config.styles.lines as Record<string, keyof typeof styles>)[line] ?? config.styles.others]
export function setStyle(to: Style) { style = to }

/** The look a line starts with, by the folder it is kept in: for drawings that do not say their own. Work on a line may go on after the player has left it for one with another look. */
export const styleIn = (dir: string): Style => Object.values(styles).find(s => s.folder && dir.endsWith(s.folder)) ?? styles.classic
