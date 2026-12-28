# 🪩 Claude Conga

An endless drawing passed down a line of players, inside Claude Code. You see only the bottom strip of the drawing above, say what comes next, and Claude draws it. Then you share it, and the next player sees only the bottom of yours.

This is an early version. You play with other people through a small server. It gets the shapes of your drawings and a random player number, never your prompts, chat or images. People looking at the line see your drawing appear while Claude draws it, and only the ones you share are kept.

## Install

You need Claude Code and Google Chrome (or Chromium, Edge or Brave), on a Mac or Linux. In Claude Code, paste:

```
/plugin install conga --marketplace sofarstudios/claude-conga
```

From a shell:

```
claude plugin install conga --marketplace sofarstudios/claude-conga
```

## Play

Type `/conga` and press Get In Line. One person draws at a time; when it is your turn, press Start within a minute. `/conga new` makes a line of your own, and friends join it by its number, as in `/conga 5412`. Describe what comes next in the chat box. Keep changing it, or press Share. You have three minutes, and the clock keeps running while Claude draws. A drawing under way when time runs out is finished and shared. Each drawing uses your own Claude plan.

To say something to Claude during a turn, start with "Claude".

## How it works

| Where | What |
| --- | --- |
| `config.ts` | Every setting, and the drawing instructions |
| `hooks/` | The panel, the bar above the prompt, and the call to Claude |
| `picture/` | The page that inks a sketch and joins it to the conga line, inside a hidden Chrome |
| `server/` | The server: whose turn it is, and the drawings so far. Runs on Cloudflare |
| `starter/` | The start screen's picture, and the sketch the first piece carries on from |

Claude draws in a shorthand of simple shapes and lines, which you watch appear as a pencil sketch. Then the game inks it: a hidden Chrome with no network, gone again after a few seconds, turns the sketch into the finished picture. No AI is used for that step.

## Work on it

```
claude plugin validate .
claude plugin test .
```

In `server/`, `npm install` then `npm run dev` runs a server on this computer; a working copy uses it when `data/server.txt` holds its address, and plays alone when that says `none`.

`claude --plugin-dir .` runs the game from this folder. A working copy with a `data/turns` folder keeps its conga line in `data/`; an installed game keeps it in the plugin's data folder, so updates do not lose it. In a working copy with no conga line yet, `/conga-check` plays two pieces with the real Chrome and no Claude. To start a new line, move `line.json`, `pieces` and `tiles` out of the `inked` folder.

## Bring a crowd

`crowd/` tests playing together. It needs Node 22.13 or newer, which players do not.

```
node crowd/play.mjs
```

Each person is played by Claude: they arrive, wait, look at the strip, ask for something in their own way, and share, change their mind, vanish or misbehave. A page shows the lines growing, with Back, Pause and Next to step through the pieces. At the end it checks that no piece was lost, no end was held twice, and nothing a player typed was kept. This uses your Claude plan: about two short questions and one or two drawings for each piece, eight pieces unless you say otherwise.

`node crowd/play.mjs --quick` does the same in under a minute, without Claude or Chrome, so every drawing is much the same creature. The crowd plays on a stand-in server made for the run; `--at <address>` sends it to a real one. The other choices are at the top of `crowd/play.mjs`. A log and report of each run are kept in `~/.cache/conga-crowd`.

## Rights

© 2026 So Far Studios. All rights reserved. You may install and play the game; please do not copy, change or republish it.
