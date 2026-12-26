// Every tunable in one place. Read by the mod and by the local scripts.
export const config = {
  /** What players see it called. The plugin's own name, `conga`, is in .claude-plugin. */
  name: 'Claude Conga',
  /** The session's name in the sidebar once a first piece is shared; empty leaves the name alone. */
  sessionTitle: '🪩 Claude Conga',
  /** Grey words in the empty chat box during a turn: before the first version, then after it. */
  chatBox: { first: 'Describe what comes next', later: 'Describe a change, or share it' },
  /** The headline on the start screen. */
  headline: 'Welcome to Claude Conga',
  /** Before the headline where no picture can be shown. */
  emblem: '🪩',
  /** The big button that starts a turn. */
  startButton: 'Get In Line',
  /** What it says, with moving dots, while the turn is made ready: about two seconds. */
  startLoading: 'Loading',
  /** Under the button. MADE UP, to see how it looks, so only a working copy shows it. Players get the real count once there is one. */
  inLine: '27 ahead of you',
  /** What the game bar says, by state. */
  gameBar: { idle: '🪩 Claude Conga', start: 'Start', ready: 'Ready for you to start drawing', drawing: 'Claude is drawing', drawn: 'Keep going or share it.', inking: 'Inking', dev: 'Dev mode' },
  full: { width: 1920, height: 1080 },
  small: { width: 800, height: 450 },
  colors: 128,
  /** The pane's own background, the same as an undrawn canvas. */
  background: '#f1e9d8',
  /** Written by hand under the strip, until a player's first drawing. The last line is underlined. */
  firstTime: ['Continue this drawing.', 'Describe what comes next in the', 'Claude Code prompt.'],
  /** The start screen's background and lettering. */
  startScreen: { background: '#000000', ink: '#ffffff' },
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
  /** The length asked for. Sonnet writes about 170 characters a second. */
  pageCharacters: 6500,
  /**
   * Claude draws in shorthand that shows as it is written, then this ink goes over it: 'pen', 'engraving' or 'print'.
   * Empty is the first way: Claude writes a page of code. Each way keeps its own conga line.
   */
  inkStyle: 'pen',
  sketchCharacters: 3200,
  /** Also tell Claude, in numbers, where each shape crosses the strip. */
  sendEdgeMeasurements: true,

  /** What /conga-bench draws, all at once, each carrying on from a piece already shared. */
  bench: [
    { name: 'flamingo', from: 'starter/first.png', prompt: 'a flamingo with nothing to do' },
    { name: 'brunch', from: 'pieces/0003.png', prompt: 'sunday brunch in charleston' },
    { name: 'baby', from: 'pieces/0005.png', prompt: 'the baby is here!' },
    { name: 'toast', from: 'pieces/0006.png', prompt: 'the best kind of toast' },
  ],

  /** A drawing's code is stopped after this long. */
  renderTimeoutMs: 10_000,
  /** Before that, Chrome has this long to start: the first time on a computer can be slow. */
  chromeStartMs: 25_000,
  settleMs: 300,

  /** {W}, {H}, {S} and {C} become the canvas size, the strip height and the page length. */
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
- A BLOCK is a broad body cut by the fold. Pick it up with one shape of that colour, its two sides beginning with exactly the lines you are given, then let it become the body of your own thing, whatever that is. Anything listed inside it is carried on too, or closed off neatly.

HAND OVER
- The paper simply ends, and whatever is there is cut off, as a photo crops things. Draw your things as they really are, at their natural size, with the main thing reaching the bottom edge, and let the edge cut through it. Carry its shapes on to y=1150.
- Never alter, stretch, prop up or add to a thing to make it cross: no stilts, poles, extra legs, drips, tubes, ropes or ribbons that it would not have.
- Two kinds of cut are good. A broad body cut straight through, such as a wall, a hull or a belly: one big plain block is enough by itself, since its two sides are what the next player picks up. Or two or more separate parts the thing truly has. Never a single thin line alone, never nothing, and always bare paper at both ends of the edge.

HOW TO ANSWER
- First one line starting with #: your plan in under 40 words: the things, what each hand-off becomes, and what leaves at the bottom with the thing it is part of.
- Then only shorthand, 35 to 60 lines, at most {C} characters, whole numbers only. No other words, no code fence.
- The person watches each line appear. Work from back to front: the long parts, then the main thing, then its details. A long part starts inside its thing, which is drawn over its root. You may be stopped after any line, so get the main thing down early.

If a current drawing is given, give the whole drawing again, changed as asked, keeping the rest and every rule here. If the person attached an image, draw what it shows as one of the things.`,

  instructions: `You draw one fold in the surrealists' folded-paper game: each player sees only the bottom strip of the drawing above, draws on from the lines that cross the fold, and leaves lines crossing the next fold for whoever comes after.

Return one self-contained HTML page, and nothing else. It is photographed once at {W}x{H} pixels.

WHAT TO DRAW: THINGS IN SPACE
- Draw the things the prompt is about, in open space: objects, food, animals, plants, machines, people, whatever it names or a person would doodle for it. One main thing is the clear central focus, large and at natural proportions, with at most a few others that belong with it, touching, overlapping, stacked or tangled the way such things really are. All your effort goes into them.
- Draw them as what they are. Only draw a person, or give anything a face, arms or legs, if the prompt is about a person or a character. Do not turn objects into characters or build a body out of them.
- If the prompt names a place, a mood or an event, draw its most telling things, not the place.
- No writing of any kind: no words, letters, numbers, signs, labels, logos or sound effects, not even on things that usually carry them. The only exception is when the person asks for writing.
- The background is only paper: one plain colour, or one soft fade that starts at the paper colour you are given. Nothing is drawn on it. No horizon, floor, table, wall, wallpaper, sky, landscape, frame or shadow on the ground, and no filler such as dots, hearts, stars or confetti.

PICK UP
- You get a list of hand-offs: what crosses the fold, with exact x, width, colour and direction. The strip image is {W}x{S} and is the top of your canvas, pixel for pixel. It is laid over your drawing and fades out downwards, so do not retrace it.
- Decide first which real parts of your things could be in exactly those places, and arrange the things to suit. Two yellow lines may be the handles of a basket, the stream from a teapot, the stalks of a flower, the prongs of a fork.
- Start each at y=0 at its x, width, colour and direction and run it without a break into the thing it is now part of. Forget what it used to belong to. None may stop, dangle or taper off.

HAND OVER
- The paper simply ends, and whatever is there is cut off, as a photo crops things. Draw your things as they really are, at their natural size, with the main thing reaching the bottom edge, and let the edge cut through it.
- Never alter, stretch, prop up or add to a thing to make it cross: no stilts, poles, extra legs, drips, tubes, ropes or ribbons that it would not have.
- Two kinds of cut are good. A broad body cut straight through, such as a wall, a hull or a belly: one big plain block is enough by itself, since its two sides are what the next player picks up. Or two or more separate parts the thing truly has. Never a single thin line alone, never nothing, and always bare paper at both ends of the edge.

HOW IT LOOKS
- Unless the prompt names a style, draw like a witty person with an ink pen and a few flat colours: confident dark outlines that vary in weight, an interesting angle, and closely observed details, hatching and pattern on the things themselves. Not clip art, not an icon, not a stiff front view.

You have under a minute, so write compact code:
- At most {C} characters for the whole page, nearly all of it on the things.
- One canvas and one short script, one statement to a line, in this order: one comment line, helpers, paper, the long parts, the main thing, then finer detail. The comment is your plan in under 40 words: the things, what each hand-off becomes, and what leaves at the bottom with the thing it is part of. A long part starts inside its thing, which is painted over its root, so nothing begins in empty space.
- The script may be stopped after any line and must still show a picture, so never wrap the drawing in a function or a load event.
- Prefer long curved Path2D strings over many small shapes.

If a current drawing is given, change it as asked, keep the rest, and keep to every rule here and the same length. If the person attached an image, draw what it shows as one of the things, in the drawing's own manner.

Page rules: html and body have no margin and no scrollbars. No network, no external files, no <img>, no data: URLs, no text explaining the page. Draw at once, and use no unseeded randomness.`,

  /** One character cell in CSS pixels, used until the pane has measured it. Rather too wide: that crops the sides a little, where too narrow leaves a gap. */
  fallbackCell: { width: 9, height: 20 },
}
