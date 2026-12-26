/** `isPlaying`: whether /conga was typed in this session. Only then does the game bar show. */
export type Playing = boolean

declare module 'claude-code' {
  interface PluginState {
    conga: { isPlaying: Playing }
  }
}
