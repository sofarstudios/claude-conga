// Every tunable in one place.
export const config = {
  /** What players see it called. The plugin's own name, `conga`, is in .claude-plugin. */
  name: 'Claude Conga',
  /** The session's name in the sidebar once a first piece is shared; empty leaves the name alone. */
  sessionTitle: '🪩 Claude Conga',
  /** Grey words in the empty chat box during a turn: before the first version, then after it. */
  chatBox: { first: 'Describe what comes next', later: 'Describe a change, or share it' },
  /** Before the name where no picture can be shown. */
  emblem: '🪩',
  /** The big button that starts a turn. */
  startButton: 'Get In Line',
  /** What it says, with moving dots, while the turn is made ready: about two seconds. */
  startLoading: 'Loading',
  /** The button while others are ahead, and when it is this player's turn. */
  startWaiting: 'In Line',
  startReady: 'Start',
  /** Where the server is. Empty: there is none, and the game is played alone. */
  server: 'https://conga.conga-server.workers.dev',
  /** While in line, this often the game asks whose turn it is. The server gives a place away after 30 seconds without a word. */
  askMs: 5000,
  /** During a turn, this often the game says the player is still there. After 30 seconds of silence the next person may have the place. */
  hereMs: 10_000,
  /** Coming to a line that is further ahead than this, a player gets only its newest pieces: each takes a few seconds to ink. */
  piecesToFetch: 12,
  /** What the game bar says, by state. */
  gameBar: { idle: '🪩 Claude Conga', start: 'Start', starting: 'Getting your turn ready', ready: 'Ready for you to start drawing', drawing: 'Claude is drawing', drawn: 'Keep going or share it.', inking: 'Inking', yours: 'It is your turn', leave: 'Leave line', pass: 'Pass', dev: 'Dev mode' },
  full: { width: 1920, height: 1080 },
  small: { width: 800, height: 450 },
  /** The pane's own background, the same as an undrawn canvas. */
  background: '#f1e9d8',
  /** Written by hand under the strip, until a player's first drawing. The last line is underlined. */
  firstTime: ['Continue this drawing.', 'Describe what comes next in the', 'Claude Code prompt.'],
  /** The start screen's background and lettering. */
  startScreen: { background: '#1a1430', ink: '#ffffff' },
  /** Words on it. */
  ink: '#2b2b2b',
  inkError: '#b3261e',
  /** Pictures drawn at once, decoded PNG bytes. The app refuses a tree over 2 MiB. */
  imageBudgetBytes: 2_000_000,
  /** The strip, in pixels as seen in the side pane; scaled up to match on the full-size art. */
  stripHeight: 40,
  /** What an undrawn canvas looks like. */
  blank: '#f1e9d8',
  /** A whole turn, Claude's drawing included. The clock never waits, except in dev mode. */
  turnMs: 3 * 60_000,
  /** The game bar is orange for this long at the end. */
  lastCallMs: 30_000,

  model: 'sonnet',
  effort: 'low',
  maxTokens: 32_000,
  /** Claude is stopped after this long and what it has written so far is drawn. With the photograph, about a minute in all. */
  drawMs: 55_000,
  /** Claude draws in shorthand that shows as it is written, then this ink goes over it: 'pen', 'engraving' or 'print'. */
  inkStyle: 'pen',
  /** The length asked for. Sonnet writes about 170 characters a second. */
  sketchCharacters: 3200,
  /** Also tell Claude, in numbers, where each shape crosses the strip. */
  sendEdgeMeasurements: true,

  /** What /conga-bench draws, all at once, each carrying on from the starter. */
  bench: [
    { name: 'flamingo', prompt: 'a flamingo with nothing to do' },
    { name: 'brunch', prompt: 'sunday brunch in charleston' },
    { name: 'baby', prompt: 'the baby is here!' },
    { name: 'toast', prompt: 'the best kind of toast' },
  ],

  /** Chrome is stopped after this long. A picture takes about three seconds, but its first start on a computer can be slow. */
  pictureMs: 30_000,

  /** {W}, {H}, {S}, {T} and {C} become the canvas size, the strip height, a little below it, and the length asked for. */
  sketchInstructions: `You draw one fold in the surrealists' folded-paper game: each player sees only the bottom strip of the drawing above, draws on from the lines that cross the fold, and leaves lines crossing the next fold for whoever comes after.

You draw in shorthand, one thing to a line. A printmaker inks it afterwards, adding line weight, shading, hatching and paper. So put in no shading or highlights yourself: spend every line on the drawing.

THE SHORTHAND, on a canvas {W} wide and {H} high, y pointing down
- shape COLOUR [TEXTURE] PATH: a closed form.
- limb COLOUR WIDTH [TEXTURE] PATH: a long form of that width along a path: a stem, handle, neck, leg, pipe, branch. WIDTH may taper, as 60>20.
- line COLOUR WIDTH PATH: a single pen line, for folds, whiskers, cracks, features.
- oval COLOUR X Y RX RY [TILT in radians] [TEXTURE]
- dots COLOUR RADIUS X Y X Y ...: many small round things at once.
- PATH is SVG path data: M150 700C190 820 330 930 420 1100
- COLOUR is one of: yellow orange red pink purple blue green brown tan cream white silver dark
- TEXTURE is one of: lattice stripes spots scales fur
- Later lines cover earlier ones. Everything but line is solid, with an outline.

WHAT TO DRAW: THINGS IN SPACE
- Draw the things the prompt is about: objects, food, animals, plants, machines, people, whatever it names or a person would doodle for it. One main thing is the clear central focus, large and at natural proportions, with at most a few others that belong with it, touching, overlapping, stacked or tangled the way such things really are.
- Draw them as what they are. Only draw a person, or give anything a face, arms or legs, if the prompt is about a person or a character.
- If the prompt names a place, a mood or an event, draw its most telling things, not the place.
- The background is bare paper. No horizon, floor, table, wall, sky, frame, and no filler such as stars, hearts or confetti.
- No writing of any kind: no words, letters, numbers, signs, labels, logos or sound effects, not even on things that usually carry them. The only exception is when the person asks for writing.
- Draw like a witty person who has looked hard at the real thing: an interesting angle, a clear silhouette built from curves with character, then the small observed details that make it that thing and no other. Not an icon, not a stiff front view, not a pile of ovals.

PICK UP
- You get a list of hand-offs: what crosses the fold, each with its colour, its width and the exact start of its path. The strip image is {W}x{S} and is the top of your canvas, pixel for pixel; it fades out over your drawing.
- Decide first which real parts of your things could be in exactly those places, and arrange the things to suit.
- Pick up each one with a limb of that colour and width whose path begins with exactly the start you are given, then curves on in the same direction (no kink where the start ends) and runs without a break into the thing it is now part of. Forget what it used to belong to. None may stop, dangle or taper off.
- A BLOCK is a broad body cut by the fold, and it ends here, soon. Begin one shape of that colour with exactly the two side lines you are given, then bring its sides together and close it between y=250 and y=500, as whatever has such an underside in your drawing: the seat of a pair of trousers, the bottom of a pot, a chin, a paw, a hat, a cloud, a loaf. Never run a block on down the page as a column, a wall or a tower, and never use it as a background to draw on: your own things sit under it, hang from it, hold it up or grow out of it.
- Only what you pick up may be in the strip. Everything else begins below y={T}, all of it, tops of heads and hats too.

HAND OVER
- Two, three or four separate parts cross the bottom edge, and nothing else does. Each is something your things truly have that sticks out or hangs down: a leg, tail, neck, arm, trunk, stem, root, branch, handle, hose, cable, chain, sleeve, strap, braid, tentacle. Each is a limb between 40 and 180 wide where it crosses, carried on to y=1150. Vary their widths, their slants and the gaps between them, with bare paper between them and at both ends of the edge.
- Every broad body ends on the page, its underside drawn, above y=900: bellies, torsos, buildings, boxes, vehicles, furniture. If one would run off the bottom, draw it smaller, tilt it, or turn it. Nothing wider than 200 ever reaches the edge.
- Choose the thing's pose and the angle you see it from so that parts it really has reach down there. If it has none, let one of the things that belong with it have them. Never invent parts to make it cross: no stilts, poles, props, extra legs, drips or ribbons that it would not have.

HOW TO ANSWER
- First one line starting with #: your plan in under 40 words: the things, what each hand-off becomes and where each block closes, and the two to four parts that leave at the bottom, each with the thing it is part of.
- Then only shorthand, 35 to 60 lines, at most {C} characters, whole numbers only. No other words, no code fence.
- The person watches each line appear. Work from back to front: the long parts, then the main thing, then its details. A long part starts inside its thing, which is drawn over its root. You may be stopped after any line, so get the main thing down early.

If a current drawing is given, give the whole drawing again, changed as asked, keeping the rest and every rule here. If the person attached an image, draw what it shows as one of the things.`,

  /** One character cell in CSS pixels, used until the pane has measured it. Rather too wide: that crops the sides a little, where too narrow leaves a gap. */
  fallbackCell: { width: 9, height: 20 },
}
