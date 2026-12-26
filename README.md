# 🪩 Claude Conga

An endless drawing passed down a line of players, inside Claude Code. You see only the bottom strip of the drawing above, say what comes next, and Claude draws it. Then you share it, and the next player sees only the bottom of yours.

This is an early version. Everything stays on your own computer: there is no server yet, so you play both sides.

## Install

You need Claude Code, Google Chrome (or Chromium, Edge or Brave) and Node 18 or newer, on a Mac or Linux.

In a terminal session of Claude Code:

```
/plugin install conga --marketplace sofarstudios/claude-conga
```

From a shell:

```
claude plugin install conga --marketplace sofarstudios/claude-conga
```

In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with `sofarstudios/claude-conga`, then Add plugin.

## Play

Type `/conga` and press Get In Line. Describe what comes next in the chat box. Keep changing it, or press Share. You have three minutes, and the clock keeps running while Claude draws. A drawing under way when time runs out is finished and shared. Each drawing uses your own Claude plan.

To say something to Claude during a turn, start with "Claude".

## How it works

| Where | What |
| --- | --- |
| `config.mjs` | Every setting, and the drawing instructions |
| `hooks/` | The panel, the bar above the prompt, and the call to Claude |
| `scripts/` | Inks a sketch in a sealed Chrome and joins it to the conga line |
| `starter/` | The picture the first piece carries on from, and the start screen's paper |

Claude draws in a shorthand of simple shapes and lines, which you watch appear as a pencil sketch. Then the game inks it: a throwaway Chrome with no network, stopped after ten seconds at most, turns the sketch into the finished picture. No AI is used for that step.

## Work on it

```
claude plugin validate .
claude plugin test .
node scripts/smoke.mjs
```

The last one plays two pieces with a real browser and no Claude. `claude --plugin-dir .` runs the game from this folder. A working copy with a `data/turns` folder keeps its conga line in `data/`; an installed game keeps it in the plugin's data folder, so updates do not lose it. `sh scripts/run.sh line.mjs reset <data folder>` archives a conga line and starts a new one.

## Rights

© 2026 So Far Studios. All rights reserved. You may install and play the game; please do not copy, change or republish it.

The disco ball icon is from [Noto Emoji](https://github.com/googlefonts/noto-emoji) by Google, under the SIL Open Font License 1.1 (`licenses/noto-emoji.txt`).
