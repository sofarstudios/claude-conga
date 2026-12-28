// Each copy of the game has a key of its own, given by this server the first time it is needed. It proves which player is calling,
// so nobody can pass for someone else, and one player can be shut out. It cannot prove that a drawing came from the game:
// whatever the game knows, a person who reads its code knows too.
//   key = <player>.<signature>. The player's part is public; the signature is not.
const hex = bytes => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('')
const signer = secret => crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])

export const randomHex = bytes => hex(crypto.getRandomValues(new Uint8Array(bytes)))

export async function makeKey(secret) {
  const player = 'k' + randomHex(12)
  return `${player}.${hex(await crypto.subtle.sign('HMAC', await signer(secret), new TextEncoder().encode(player)))}`
}

/** The player a key belongs to, or nothing if this server never gave it out. */
export async function playerOf(key, secret) {
  const [, player, signature] = /^(k[0-9a-f]{24})\.([0-9a-f]{64})$/.exec(key ?? '') ?? []
  if (!player) return
  const bytes = Uint8Array.from(signature.match(/../g), pair => parseInt(pair, 16))
  return await crypto.subtle.verify('HMAC', await signer(secret), bytes, new TextEncoder().encode(player)) ? player : undefined
}

/** Counts in memory only, by the hour: `may('share', who, 30)` is false once they have had 30. */
export function makeCounter(now, hour = 3_600_000) {
  const seen = new Map()
  return (what, who, most) => {
    if (seen.size > 5000) for (const [k, times] of seen) if (now() - times.at(-1) > hour) seen.delete(k)
    const at = `${what} ${who}`, times = (seen.get(at) ?? []).filter(t => now() - t < hour)
    if (times.length >= most) return false
    seen.set(at, [...times, now()])
    return true
  }
}

/** What hangs in place of a drawing that was taken down. */
export const CURTAIN = [
  'shape red M0 130L1920 130L1920 1080L0 1080Z', 'shape brown M0 100L1920 100L1920 170L0 170Z',
  ...[240, 480, 720, 960, 1200, 1440, 1680].map(x => `line dark 6 M${x} 170C${x - 30} 480 ${x + 30} 780 ${x} 1080`),
  'dots yellow 14 120 135 360 135 600 135 840 135 1080 135 1320 135 1560 135 1800 135',
].join('\n')
