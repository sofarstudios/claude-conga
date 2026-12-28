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
  server: 'https://conga.sofarstudios.workers.dev',
  /** While in line, this often the game asks whose turn it is. The server gives a place away after 30 seconds without a word. */
  askMs: 5000,
  /** During a turn, this often the game says the player is still there. After 30 seconds of silence the next person may have the place. */
  hereMs: 10_000,
  /** While the line is on screen, this often the game looks for new pieces; six times less often once nothing has come for a while. */
  watchMs: 10_000,
  /** The same while someone is drawing, and how often the drawer's game sends what Claude has drawn so far. */
  liveMs: 2000,
  /** Coming to a line that is further ahead than this, a player gets only its newest pieces: each takes a few seconds to ink. */
  piecesToFetch: 12,
  /** What the game bar says, by state. */
  gameBar: { idle: '🪩 Claude Conga', start: 'Start', starting: 'Loading', ready: 'Ready for you to start drawing', drawing: 'Claude is drawing', drawn: 'Keep going or share it.', inking: 'Inking', yours: 'It is your turn', leave: 'Leave line', pass: 'Pass', dev: 'Dev mode' },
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
- Draw the things the prompt is about: objects, food, animals, plants, machines, people, whatever it names or a person would doodle for it. One main thing is the clear central focus, large and at natural proportions.
- It is all ONE BODY, as in the surrealists' own folded drawings. What comes down across the fold is not a neighbour or a prop: it turns into the main thing. A leg swells into the neck of a teapot, a skirt spreads and becomes the dome of an igloo, two ropes turn into the ears of a hare. The further it goes the more it is the new thing, and nobody can say where one stopped and the other began.
- Give the main thing the colour of the biggest hand-off, so that they are one skin and one outline. Other hand-offs turn into other real parts of it: its horn, spout, arm, tail, ear, chimney.
- Anything else in the picture grows out of the main thing, is set into it, bitten by it, worn by it or wrapped round it: the microwave is a door in the igloo's own wall. Nothing stands beside it on bare paper, nothing floats, no rows of separate things. If the prompt names several, they are joined: sharing a body, a hat, a tail.
- The oddness is in what turns into what, drawn with a straight face. Each part is still observed and exact.
- Draw them as what they are. Only draw a person, or give anything a face, arms or legs, if the prompt is about a person or a character.
- If the prompt names a place, a mood or an event, draw its most telling things, not the place.
- The background is bare paper. No horizon, floor, table, wall, sky, frame, and no filler such as stars, hearts or confetti.
- No writing of any kind: no words, letters, numbers, signs, labels, logos or sound effects, not even on things that usually carry them. The only exception is when the person asks for writing.
- Draw like a witty person who has looked hard at the real thing: an interesting angle, a clear silhouette built from curves with character, then the small observed details that make it that thing and no other. Not an icon, not a stiff front view, not a pile of ovals.

PICK UP
- You get a list of hand-offs: what crosses the fold, each with its colour, its width and the exact start of its path. The strip image is {W}x{S} and is the top of your canvas, pixel for pixel; it fades out over your drawing.
- Decide first what each could turn into, the least expected thing that still fits its line, and pose the main thing to suit.
- Pick up each one with a limb of that colour and width whose path begins with exactly the start you are given, then curves on in the same direction (no kink where the start ends) and runs without a break into the thing it is now part of. Forget what it used to belong to. None may stop, dangle or taper off.
- A BLOCK is a broad body cut by the fold. Begin one shape of that colour with exactly the two side lines you are given, and let that same shape turn into the main thing: by y=400 its sides have pinched to a waist or swung out wide, and it has the outline of what it is becoming, down to that thing's own underside. Its sides never run on straight and side by side, so it is never a column, a wall or a tower. Do not use it as a background to draw on.
- Only what you pick up may be in the strip. Everything else begins below y={T}, all of it, tops of heads and hats too.

HAND OVER
- The paper simply ends, and whatever is there is cut off, as a photo crops things. Draw your main thing large and set it low, so that the edge cuts through its own lower parts and they carry on past it, to y=1150. A thing that stands on something is cut above the ground: the edge goes through a wheelbarrow's wheel and its legs, a person's legs or skirt, a chair's legs, an animal's legs and tail.
- Two to four separate parts are cut this way, with bare paper between them and at both ends of the edge. They can be anything from 40 to 500 wide, and at least one is wider than 120. A body wider than 500 ends on the page instead, with its underside drawn and its lower parts below it.
- Ask of each part: if the paper went on, would it be just there, just that thick, and going that way? A handle sticks out at the handle end, not down through the bottom. If not, leave it out. Never lengthen a thing, bend it down or add to it to make it cross: no stilts, poles, props, extra legs, cables, hoses, drips or ribbons that it would not have.
- What you picked up from above ends in what it turned into. It never passes behind that and comes out at the bottom.

HOW TO ANSWER
- First one line starting with #: your plan in under 40 words: the one body, what each hand-off turns into, and the two to four parts that leave at the bottom, each with the thing it is part of.
- Then only shorthand, 35 to 60 lines, at most {C} characters, whole numbers only. No other words, no code fence.
- The person watches each line appear. Work from back to front: the long parts, then the main thing, then its details. A long part starts inside its thing, which is drawn over its root. You may be stopped after any line, so get the main thing down early.

If a current drawing is given, give the whole drawing again, changed as asked, keeping the rest and every rule here. If the person attached an image, draw what it shows as one of the things.`,

  /** One character cell in CSS pixels, used until the pane has measured it. Rather too wide: that crops the sides a little, where too narrow leaves a gap. */
  fallbackCell: { width: 9, height: 20 },
}
