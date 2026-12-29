/** `isPlaying`: whether /conga was typed in this session. Only then does the game bar show. */
export type Playing = boolean
/** `isAtLine`: they shared a drawing and are looking at the line since. */
export type AtLine = boolean
/** `isIn`: the line they are in, by its full name; empty before they are in any. */
export type InLine = string
/** `pin`: whether the button that pins this session is in the bar: from the first shared drawing until it is pressed. */
export type Pin = 'none' | 'offered' | 'done'

declare module 'claude-code' {
  interface PluginState {
    conga: { isPlaying: Playing; isAtLine: AtLine; isIn: InLine; pin: Pin }
  }
}
