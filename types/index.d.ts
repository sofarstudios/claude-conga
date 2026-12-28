/** `isPlaying`: whether /conga was typed in this session. Only then does the game bar show. */
export type Playing = boolean
/** `isAtLine`: they shared a drawing and are looking at the line since. */
export type AtLine = boolean

declare module 'claude-code' {
  interface PluginState {
    conga: { isPlaying: Playing; isAtLine: AtLine }
  }
}
