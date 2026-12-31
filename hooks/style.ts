// The looks a line can have. The line decides for every drawing in it, whatever it was made in; until someone changes it, it has the one of the settings. A line is kept once for each look it has been seen in (see `folder`), inked anew from the same sketches.
import { config } from '../config'

export type Style = {
  /** What players see it called, and what they type after /conga style. */
  name: string
  word: string
  /** How picture/page.html inks it. */
  ink: 'party' | 'pen' | 'engraving' | 'print'
  /** What it is drawn on: the bare canvas, and the pane round it. */
  ground: string
  /** Drawn on paper, which has a texture: see starter/paper.svg. Otherwise the disco room is out of focus behind the page. */
  isPaper?: boolean
  /** The handwriting on the bare canvas. */
  note: string
  /** The player's own marker on it. */
  marker: string
  /** The live sketch's lines, and how strongly it is coloured in. */
  pencil: { line: string; fill: number }
  /** Its own colours, for those Claude draws in: the depth of a body, the light at its edge, and what that shifts to across the page. The live sketch is in the light ones. Without them it is drawn in those of hooks/sketch.ts. */
  lights?: Record<string, readonly [string, string, string]>
  /** How big its pictures are in the side panel, if not as in the settings. Flat colours take little room, so they can be sharp. */
  small?: { width: number; height: number }
  /** Added to the name of a line's folder. A new number when the ink changes, so that lines kept in the old one are inked anew. */
  folder: string
}

/** No tan and no olive: what is earthy elsewhere is coral, rose and wine here, and green is emerald. */
const lights = {
  yellow: ['#b03a00', '#ffe01a', '#ffa200'], orange: ['#9c1637', '#ff7a14', '#ff3d6e'], red: ['#7a0040', '#ff1f4b', '#ff1f9a'], pink: ['#8a0d86', '#ff45b5', '#c04dff'],
  purple: ['#34109c', '#a44dff', '#5a6bff'], blue: ['#06279c', '#1a9dff', '#00e0ff'], green: ['#00505c', '#0cf296', '#00e6d0'], brown: ['#5a0f4a', '#ff5c3d', '#d62a9a'],
  tan: ['#99204f', '#ff8b6e', '#ff5ca8'], cream: ['#d8449c', '#fff0a6', '#ffc4ea'], white: ['#5a6ad0', '#f4f8ff', '#bcd9ff'], silver: ['#2c3c9e', '#8fe6ff', '#ab90ff'], dark: ['#160a4e', '#5546ff', '#a22af0'],
} as const

export const styles = {
  party: { name: 'Party', word: 'party', ink: 'party', ground: '#0e0820', note: '#ffffff', marker: '#ffffff', pencil: { line: '#e3d9ff', fill: 0.55 }, folder: '-party-2', small: { width: 1280, height: 720 }, lights },
  classic: { name: 'Classic', word: 'classic', ink: 'pen', ground: '#f1e9d8', isPaper: true, note: '#55565c', marker: '#17171a', pencil: { line: '#55565c', fill: 0.28 }, folder: '' },
} satisfies Record<string, Style>

/** The look of the line on show. */
export let style: Style = styles.classic

/** The server, and games up to 0.1.4, have an older word for Party. Only here is it known. */
const OLD = 'blackLight'
export const wordFor = (look: Style) => (look === styles.party ? OLD : look.word)
/** A look by the name the server knows it by; nothing for one this copy has not heard of. */
export const lookOf = (name: unknown): Style | undefined => Object.values(styles).find(look => look.word === (name === OLD ? 'party' : name))

/** The look a line starts with: its own, if it is in the settings, or the one for all others. */
export const styleOf = (line: string): Style => styles[(config.styles.lines as Record<string, keyof typeof styles>)[line] ?? config.styles.others]
export function setStyle(to: Style) { style = to }

/** The look a line starts with, by the folder it is kept in: for drawings that do not say their own. Work on a line may go on after the player has left it for one with another look. */
export const styleIn = (dir: string): Style => Object.values(styles).find(s => s.folder && dir.endsWith(s.folder)) ?? styles.classic
