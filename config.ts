// Every tunable in one place.
export const config = {
  /** What players see it called. The plugin's own name, `conga`, is in .claude-plugin. */
  name: 'Claude Conga',
  /** /conga: the hint after it, the words suggested as it is typed, and what it says to a word it does not know. */
  command: {
    /** In the app's list of commands. The desktop app shows neither the hint nor the suggestions, so the words are here too. */
    about: 'Play Claude Conga. Add main for the main line, new for your own line, or a line number like 5412',
    hint: '[main, new, style or line number]',
    words: { main: 'Go to the main line', new: 'Start your own line' },
    help: 'Use /conga main for the main line, /conga new for a line of your own, /conga line to see which line you are in, /conga dj to make the music, or /conga 5412 for a line with a number. /conga uninstall -full removes the game and everything it kept.',
    /** All that /conga does anywhere but in the desktop app, and what the list of commands says there. */
    desktopOnly: { about: 'Claude Conga is played in the Claude desktop app', text: 'Claude Conga is a visual game. Open the Claude desktop app and type /conga there' },
    /** Said in the chat when the bar's button turns the sound on or off. */
    sound: { on: 'Sound is on. To DJ, type `/conga dj`', off: 'Sound is off. To DJ, type `/conga dj`' },
    /** The look of a line, the main one too: whoever changes it does so for everyone there. */
    style: {
      how: 'Type /conga style party or /conga style classic',
      row: 'Show this line in {name}',
      done: '{line} is changing to {name}.',
      no: 'The style could not be changed.',
    },
  },
  /** The session's name in the sidebar once a first piece is shared; empty leaves the name alone. */
  sessionTitle: '🪩 Claude Conga',
  /** The same in a private line. /conga new opens such a session for the new line, where the app lets it; `ask` is the first message there, which the game in that session knows and answers itself, and `background` is for Claude should the game not be there. */
  lineSession: {
    title: '🪩 Claude Conga Line {number}',
    /** The session in the main line is called this once there are others beside it. */
    main: '🪩 Claude Conga Main',
    ask: 'Open Claude Conga line {number}, which is new.',
    background: 'The person made this line of the drawing game Claude Conga, a plugin, by typing its command. The plugin opens the line here by itself, so there is no work to do. If you read this, the plugin has not loaded: use no tools, and answer only with this sentence: Type /conga {number} to open the line.',
    made: 'Line {number} is open in a session of its own. You can find it in the sidebar.',
    ready: 'Line {number} is ready.',
    here: 'This is line {number}, and it is yours. Press Invite to bring friends.',
    /** How long the app has to show the panel there by itself once they come, before the game opens it again. */
    comeMs: 1200,
  },
  /** What the game says to words typed in a session it opened itself, outside a turn: Claude is not asked. `claude` comes after each. */
  hush: { start: 'Click Start to begin your turn.', next: "You're next. Hold that thought!", queued: 'You are {n} in line. Hold that thought!', watching: 'Press Play to draw.', claude: 'To talk to Claude, start with "Claude".' },
  /** Goes to Claude with whatever is typed while the panel is up in any other session. The player does not see it. */
  quiet: 'The person has the drawing game Claude Conga open beside this chat. If the message is about the game or small talk, answer in one short sentence and start no work. If it asks for work, do it as usual, but keep what you say brief. Do not mention this note.',
  /** Grey words in the empty chat box during a turn: before the first version, then after it. */
  chatBox: { first: 'Describe what comes next', later: 'Describe a change, or share it' },
  /** What it says, with moving dots, while the turn is made ready: about two seconds. */
  startLoading: 'Loading',
  /** The same button when the server knows a newer version. */
  startUpdate: 'Update',
  startUpdating: 'Updating',
  /** Beside it in the game bar, while the panel is closed. */
  needsUpdate: 'Claude Conga needs to be updated.',
  /** How often the closed game asks whether there is one. */
  versionMs: 10 * 60_000,
  /** How long the desktop app gets to load a new version by itself before the player is told to start a new session. */
  reloadMs: 20_000,
  /** The same button, over one of these, on a computer that cannot play yet. */
  startAgain: 'Try Again',
  needs: { computer: 'Claude Conga needs a Mac or Linux.', claudeCode: 'Needs Claude Code {least} or newer. Update it and restart.', chrome: 'Needs Google Chrome. Get it at google.com/chrome' },
  /** Open sessions load a newly installed plugin from this version on. Claude's drawing cannot be watched before 2.1.333. The same number is in plugin.json. */
  leastClaudeCode: '2.1.339',
  /** In the empty field above it. A player gives a name once, before their first turn. Others see it while they draw, and the game bar says so. */
  nameField: 'Your Name',
  /** The headline over the name field, in handwriting. */
  nameHead: 'Your Name',
  /** In the bar for as long as the field is there. */
  nameSeen: 'Grab a name. Other players will see it',
  /** In the field after the server refused a name, in red; the bar has the longer words. */
  nameNo: 'Name Not Accepted',
  /** How long it says so, before it goes back to nameField. */
  nameNoMs: 2500,
  nameRefused: 'That name is not available. Try another',
  nameLeast: 3,
  /** The game bar's button in any line but everyone's, and the two rows it puts in the chat. The link opens the website, which passes the number on. */
  invite: 'Invite',
  invited: { tell: 'Tell your friends to type `/conga {number}` in Claude Code.', link: "Don't have Claude Conga? Share [this link]({link})." },
  inviteCopied: 'Link copied',
  /** To Play while Claude is in the middle of an answer in the same chat. */
  chatBusy: 'Claude is still answering in this chat. Press Play when it is done',
  /** Where they are in line, after who is drawing. {n} is their place, as in 2nd. */
  place: 'You are {n} in line.',
  /** In place of how many are ahead, while the player's own turn in another window holds up this one. */
  elsewhere: 'You have a turn open in another window',
  /** When a drawing was shared, but the line could not be fetched to show it in. */
  notShown: 'Your drawing is shared, but the line could not be shown just now',
  /** When a drawing is sent too late: the turn is over, and the next person may be drawing. */
  tooLate: 'The line has moved on, so your drawing was not shared',
  /** How long news stays in the game bar. */
  newsMs: 6000,
  /** The bar's button once it is this player's turn, and how long they have to press it. The server goes by this too. */
  startReady: 'Start',
  startMs: 20_000,
  /** Not pressed in time, they are behind the others in line. After this many in a row they are out of it, and the first screen says why. */
  missesOut: 2,
  missed: 'You missed your turn, so you are at the back of the line',
  missedOut: 'You missed two turns. Press Play to join again',
  /** With nothing of a line on this computer yet, Play says Loading until its first drawing is there, but no longer than this. */
  firstLookMs: 8000,
  /** How wide a picture is in most panels, until the panel says. */
  usualWidth: 1117,
  /** Where the server is. Empty: there is none, and the game is played alone. */
  server: 'https://playconga.com',
  /** The server's first address, still good. What a computer keeps for the server is filed under it, so that a move loses nobody's key or drawings. */
  serverFiledAs: 'https://conga.sofarstudios.workers.dev',
  /** While in line, this often the game asks whose turn it is. The server gives a place away after 30 seconds without a word. */
  askMs: 5000,
  /** During a turn, this often the game says the player is still there. After 30 seconds of silence the next person may have the place. */
  hereMs: 10_000,
  /** During a turn, this often a window notes on this computer that it is still open. After `goneMs` without a note another window may pick its turn up. */
  heldMs: 4000,
  goneMs: 15_000,
  /** While the line is on screen, this often the game looks for new pieces; six times less often once nothing has come for a while. A private line is asked after more often, as its look can change. */
  watchMs: 10_000,
  watchOwnMs: 5000,
  /** While they are in another session it only looks whether somebody else has drawn, for the blue dot beside this one: so many times every so often, then ever less for about a week, and no more after that or once the dot is there. The server cannot tell it by itself without a connection held open, and those cost money. `goneMs` after the bar was last on screen they are elsewhere. `turnMs`: how often it looks whether they are, once their turn has come. */
  away: { goneMs: 15_000, turnMs: 3000, every: [[60_000, 10], [300_000, 10], [900_000, 90], [3_600_000, 144]] },
  /** The same while someone is drawing, and how often the drawer's game sends what Claude has drawn so far. */
  liveMs: 2000,
  /** And how often it looks while Claude is drawing, so that the finished drawing is inked at once. */
  drawingMs: 1000,
  /** How long a shared drawing takes to slide to its place at the end of the line. */
  slideMs: 700,
  /** Before it moves, everything it needs is put in place under the screen as it was, which goes after `coverMs`: the app takes a moment to unpack new pictures. */
  slideWaitMs: 350,
  coverMs: 200,
  /** Coming to a line that is further ahead than this, a player gets only its newest pieces: each takes a few seconds to ink. */
  piecesToFetch: 12,
  /** What the game bar says, by state, always with the ball in front. */
  gameBar: { ball: '🪩', idle: 'Claude Conga', updated: 'Claude Conga updated to {version}', start: 'Open', starting: 'Loading', drawing: 'Drawing', someone: '{name} is drawing', drawn: 'Keep going or share it.', inking: 'Inking', sharing: 'Sharing', unshared: 'Your drawing is not shared yet', yours: 'Your turn {name}!', leave: 'Leave', skip: 'Skip', dev: 'Dev mode' },
  full: { width: 1920, height: 1080 },
  small: { width: 800, height: 450 },
  /** What a picture that dissolves into view goes by: it takes 0.7 of this, or 0.45 to go. */
  goMs: 950,
  /** The first button of all, and what the bar says while it is there. */
  playButton: 'Play',
  playBar: 'Press Play to join the conga line',
  /** What /conga line says. {line} is what they would type. */
  here: 'You are in {line}',
  /** What the bar says over the line to whoever draws after the one drawing now, whose page is in fog for them. */
  noPeeking: "You're next. No peeking!",
  /** How long the fog takes to roll over a drawing they had been watching. */
  fogMs: 1800,
  /** Buttons over the line once a drawing is shared. Pin puts the session with the pinned ones in the sidebar, is there until it is pinned, and comes back if it is unpinned. */
  pinButton: 'Pin',
  /** What it then says in the chat. */
  pinned: 'Pinned to your favorites. You can find it under Pinned in the sidebar.',
  pinFailed: 'This session could not be pinned',
  /** What /conga line says where there is no server. */
  alone: 'You are playing alone',
  /** The DJ of a line keeps the place by saying every `keepMs` that they are there; the server lets go after 30 seconds. Changes go out at most every `leastMs`, and the others ask every `lookMs`, or every `waitMs` with the sound tool open, for the place may be free. When the DJ has done nothing while their round went round `times` times, the rounds follow one another again, for everyone; the DJ stays the DJ, and what they do next counts again. */
  dj: { times: 4, others: '{name} is the DJ until they leave the DJ screen', by: 'DJ {name}', tickMs: 1100, leastMs: 2000, keepMs: 10_000, lookMs: 10_000, waitMs: 2000, noneMs: 300_000 },
  /** The music. `isOn` is whether a new player hears it from /conga on; after that it is as they last left it. `mix` is the desk it goes through, 40 is an echo and a room as they were made. A new sound takes about 2.5 seconds to make and comes in on the next bar, another round when the one before has gone round; `aheadMs` is what it takes to hand it to the app, what played before goes `crossMs` after that, and `lagMs` is how long the app takes to be heard, so that the dancer keeps time. A round goes round `times` times, and then the next one comes, or later while there is a DJ, see `dj`; `inOne` of these go in one file, for between two files there may be a short silence. The panel says twice a second that it is on screen: `goneMs` after it is taken to be away, the music stops. What anyone changes lasts until the game is closed. */
  music: { isOn: true, mix: { bpm: 120, depth: 80, filter: 100, delay: 30, reverb: 40 }, gain: 0.6, times: 2, inOne: 6, aheadMs: 250, crossMs: 90, lagMs: 200, goneMs: 1000 },
  /** How the beams on the start screen go with the kick: how much brighter at most (1 is full), how long they take to get there, and how fast they sink back. */
  lights: { peak: 0.45, riseMs: 160, fadeMs: 320 },
  /** How blurred the drawing above is during a turn, in the picture's own pixels: more hides more. */
  haze: 80,
  /** Written by hand under the strip, until a player's first drawing. The last line is underlined. */
  firstTime: ['Continue this drawing.', 'Describe what comes next in the', 'Claude Code prompt.'],
  /** The same, for whoever is first in a line: there is nothing to carry on from. */
  firstHere: ['This conga line is brand new.', 'Type a prompt to get', 'the drawing started.'],
  /** The same, over the fog, once the turn is theirs and only waits for them to press Start. */
  startNote: ['Click Start', 'to begin your turn.'],
  /** The start screen's background and lettering. */
  startScreen: { background: '#1a1430', ink: '#ffffff', button: { orange: '#e2683a' } },
  /** Pictures drawn at once, decoded PNG bytes. The app refuses a tree over 2 MiB. */
  imageBudgetBytes: 2_000_000,
  /** The strip, in pixels as seen in the side pane; scaled up to match on the full-size art. The server takes no more than 240 of the art's own, so in a picture under 480 wide it is a little less. */
  stripHeight: 60,
  /** What a sketch in flat colours lies on, for measuring only: far from every colour Claude draws in. What players see is in hooks/style.ts. */
  blank: '#f1e9d8',
  /** A whole turn, Claude's drawing included. The clock never waits, except in dev mode. */
  turnMs: 3 * 60_000,
  /** The end of a turn in the game bar: orange, then red with other words, then bold with an alert. */
  lastCall: { orangeMs: 60_000, redMs: 30_000, alertMs: 10_000, words: 'Hurry up and finish', alert: '🚨' },
  /** The same for the time in which to press Start: only orange. */
  startCall: { orangeMs: 10_000, redMs: 0, alertMs: 0, words: '', alert: '' },

  model: 'sonnet',
  effort: 'low',
  maxTokens: 32_000,
  /** Claude is stopped after this long and what it has written so far is drawn. With the photograph, about a minute in all. */
  drawMs: 55_000,
  /** Which look each line has, by its name in hooks/style.ts. Claude draws in the same shorthand for all of them. */
  styles: { lines: { 'CONGA-0': 'classic' }, others: 'classic' as const },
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
- A limb's two ends are cut off square, so hide them: well inside a shape of the same colour, under a shape drawn later, or off the page. An arm's root goes under the body, its other end under the hand.

THE GAME IS THE JOIN
What crosses the fold becomes what the player asked for. Two grey legs come down and the prompt is "a rabbit": the legs are its ears, its head hangs right under them, same grey, one outline. That is the whole trick, and nothing matters more.
1. Look at the strip with the player's words in mind; they were looking at it when they wrote them. If a word could mean something already there ("her turban", "the hose"), it does.
2. Choose the parts of the asked-for thing that the hand-offs can be, by their shape, place and direction: ears, horns, masts, handles, necks, sleeves, chimneys, hair. Then pose and place the thing so that those parts fall where the hand-offs are. The thing fits the hand-offs, never the other way round.
3. Draw it straight on from them, in their colours. Its body begins soon after the fold, by y=350.

PICKING UP
- You get the strip, which is the top {S} of your canvas, and a list of the hand-offs that cross its bottom edge. The strip stays as it is; your drawing takes over at its edge.
- Pick up each one with a limb of its colour and width that begins with exactly the path given, every point of it, and flows on the same way with no kink into the part it has become.
- A BLOCK is a broad body cut by the fold. Pick it up with one shape of its colour that begins with exactly its two side lines and carries on into the body of the thing. Do not close it off and start again underneath.
- Pick up every one. If one has no part to be, let it curve in and end inside the thing.
- Everything else begins below y={T}.

THE DRAWING
- One thing, big, whole and easy to recognise at a glance, with natural proportions and a clear silhouette. Then the few details that make it that thing and no other. Other things in the prompt are held, worn or carried by it.
- Bare paper around it: no ground, sky, scenery or filler. A face or arms only on people, animals and characters. No writing unless asked for.
- Strangers of any age see this: nothing sexual, gory, cruel or hateful, and no mocking of real people. If asked, draw the nearest harmless thing instead.

HANDING OVER
- The bottom edge cuts through the lower part of your thing, as a photo would, and what it cuts runs on past y=1150. That is all the next player sees, so pose and crop the thing where its own separate shapes cross the edge: a wizard's two legs under his hem and the staff he leans on, an elephant's legs, a cart's wheels, a tree's roots.
- Two to four such shapes, 60 to 400 wide with bare paper between them, are best. One may be a real companion that stands on the same ground, as young toadstools beside a big one.
- They must be true. Ask of each: would anyone who knows this thing expect it just there? If it is one mass down to the ground, as a statue's robe, a ball gown or a tower, let it cross as that one mass, up to 700 wide. Never cut one mass into strips, and never make up trailing cloth, scarf ends, ropes, poles, drips or longer tails and handles to have more to hand over.

HOW TO ANSWER
- First one line starting with #, under 40 words: what each hand-off becomes, and which parts leave at the bottom.
- Then only shorthand, 20 to 40 lines, at most {C} characters, whole numbers only. No other words, no code fence.
- The person watches each line appear. Work from back to front: the long parts, then the main thing, then its details. A long part starts inside its thing, which is drawn over its root. You may be stopped after any line, so get the main thing down early.

If a current drawing is given, give the whole drawing again, changed as asked, keeping the rest and every rule here. If the person attached an image, draw what it shows as one of the things.`,

  /** The marker for the page: how thick it is, on the canvas, the button that has Claude draw to it, and what Claude is told. */
  marker: {
    thick: 13,
    button: 'Draw',
    guide: `The person also drew on the page with a marker, by hand and in a hurry. Each stroke is given as points in canvas coordinates.
- The marks say where things are: the place, size, pose, tilt and proportions of the main shapes. Work out which part of the thing each stroke stands for, then draw that part there, to within about 40 px. A big belly, a small head far to the left or one long arm is what they want: keep it, even where natural proportions or a central place would be different.
- They are a rough plan, not lines of your drawing. Draw the thing properly over them, with everything it needs that they left out, and do not copy the wobble, the gaps or the marks themselves.
- What runs off the bottom in their marks is what you hand over.
- Strip hand-offs are still picked up exactly, and led into the nearest fitting part of what they planned.
- Leave the space they left empty.
- With no words, the marks are the prompt: decide what they look most like, together with the strip, and draw that.
- In the # line, say first which part each main stroke became.`,
    /** The same, over a drawing that is there already. */
    again: `The person also drew over the current drawing with a marker, by hand and in a hurry, to show what should change. Each stroke is given as points in canvas coordinates, the same as those of the drawing.
- Find what each stroke is, from its shape, from what of the drawing lies under or beside it, and from their words. An outline on bare paper is a new part or thing: draw it there, that big, to within about 40 px, and join it properly to what it belongs to. A line that starts at a part and leads away from it is that part, longer or in a new pose. A new outline round or across a part is the shape that part should have. A part crossed out or scribbled over is to go.
- They are a rough plan, not lines of your drawing: draw what they mean properly, in the drawing's own colours and manner, and do not copy the wobble or the marks themselves.
- Everything they did not mark or mention stays exactly as it is, line for line, and the strip's hand-offs are still picked up.
- With no words, the marks are the whole request.
- In the # line, say first what each main stroke changed.`,
  },

  /** One character cell in CSS pixels, used until the pane has measured it. Rather too wide: that crops the sides a little, where too narrow leaves a gap. */
  fallbackCell: { width: 9, height: 20 },
}
