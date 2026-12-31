/** `isPlaying`: whether /conga was typed in this session. Only then does the game bar show. */
export type Playing = boolean
/** `isAtLine`: they shared a drawing and are looking at the line since. */
export type AtLine = boolean
/** `isIn`: the line they are in, by its full name; empty before they are in any. */
export type InLine = string
/** `title`: the name the game last gave this session in the sidebar; empty while it has given none. */
export type Title = string
/** `pin`: whether the button that pins this session is in the bar: from the first shared drawing until the session is pinned, and again once it is unpinned. */
export type Pin = 'none' | 'offered' | 'done'
/** `isOurs`: the game opened this session itself, for a line, so it is only for playing. */
export type Ours = boolean
/** `place`: which round of the music is on and how often it has gone round, such as "2 1"; empty before any. */
export type Place = string

declare module 'claude-code' {
  interface PluginState {
    conga: { isPlaying: Playing; isAtLine: AtLine; isIn: InLine; pin: Pin; title: Title; isOurs: Ours; place: Place }
  }
}
