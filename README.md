# 🪩 Claude Conga

**[playconga.com](https://playconga.com)**

An endless drawing passed down a line of players, inside Claude Code. You see only the bottom strip of the drawing above, say what comes next, and Claude draws it. Then you share it, and the next player sees only the bottom of yours.

This is an early version. You play with other people through a small server. It gets the shapes of your drawings, the name you play under and a random key that tells players apart, never your prompts, chat or images. People looking at the line see your drawing appear while Claude draws it, and only the ones you share are kept.

## Install

It is a visual game, played in the Claude desktop app. In a terminal, `/conga` only says so.

You need the Claude desktop app with Claude Code 2.1.339 or newer, and Google Chrome (or Chromium, Edge or Brave), on a Mac or Linux. Paste this in Terminal or into Claude Code:

```
claude plugin install conga --marketplace sofarstudios/claude-conga
```

Claude Code will say it couldn't check a hook that "may approve or rewrite" tool calls. It says this about any plugin built this way. This game never approves or changes a tool call, and you can ask Claude to read the code and confirm.

Then start a new session in the desktop app and type `/conga`. When a newer version is out, the game's own button says **Update**.

To remove it with everything it keeps on your computer, type `/conga uninstall`, in the desktop app or in a terminal. It goes at once, without asking. Claude Code's own uninstall leaves your name and key behind.

To leave nothing at all, type `/conga uninstall -full`. It also removes the copy of the game that Claude Code keeps after an uninstall. If you run the game from a folder of your own, it removes what the game kept and the link in Claude Code's skills folder, and leaves your folder alone. Start a new session afterwards. Drawings you shared stay in their lines.

## Play

Type `/conga`, keep the name you are dealt or type your own, and press Play. Other players see the name while you draw. From then on you are in line, and see everything as it is drawn, except the drawing right before yours: that one is in fog. One person draws at a time; when it is your turn, press Start within 20 seconds. If you miss it you go to the back of the line, and after two in a row you are out until you press Play again. Once you share, you are back in line. Skip passes your turn when others are in line, and Leave takes you out of the line. For a line of your own, where you are first and the page is blank, type `/conga new`. There, Invite gives you a link to send; friends can also type its number, as in `/conga 5412`, and `/conga main` goes back to the main line. `/conga line` says which one you are in. Any line, the main one too, can change its look for everyone in it, with `/conga style party` or `/conga style classic`. Describe what comes next in the chat box. Keep changing it, or press Share. You have three minutes, and the clock keeps running while Claude draws. A drawing under way when time runs out is finished and shared.

There is music, which starts with the game. The speaker button turns it off and on, and the game remembers which. The rounds follow one another by themselves, each played twice. To choose for yourself, press the disco ball or type `/conga dj`: six rounds that build up, six lanes with four sounds each, and dice for a new version of a round. Whoever opens that screen first is the line's DJ until they leave it, and everyone in the line hears what they play. If they change nothing for about half a minute, the rounds follow one another again until they do. Once they leave, the place is free for the next. It plays while the game is on screen. It is made on your computer, in a hidden Chrome, and played by Claude Code. What you change lasts until you close the game; the next one starts from the same six rounds. Each drawing uses your own Claude plan.

To say something to Claude during a turn, start with "Claude".

Three things to try when it is your turn:

- `a whale wearing a tiny hat`
- `a teapot pouring out a garden`
- `her dress turns into a circus tent`

## What it runs, writes and sends

**Programs.** The game starts only these, and nothing a server sends is ever run:

- Google Chrome (or Chromium, Edge or Brave), hidden and with no network, for a few seconds to turn a sketch into a picture. It opens one page, `picture/page.html`, in a profile of its own that is deleted afterwards.
- Claude Code's own `claude plugin` commands: `marketplace update`, `update` and `list` when you press Update, and `uninstall` and `marketplace remove` when you type `/conga uninstall`.
- `ps`, for those two only, and only if Claude Code does not say where its own program is.

**Network.** One server, `https://playconga.com`, to take turns, share drawings and learn of a newer version. It gets the shapes of your drawing and your random key, never your prompts, chat, images or files. It also gets the name you play under, for others to see while you draw. While you are the DJ, it gets which sounds you picked, never sound itself, for the others in your line to hear, with your name.

**Claude.** Each drawing is one request on your own Claude plan. It holds what you typed for the drawing, what you drew with the marker, any image you attached to it, your drawing so far, and the bottom strip of the drawing above. Nothing else from the conversation is in it.

**Your chat.** Only during your turn, the game answers what you type in the chat box itself, in a line such as "Your drawing is ready.", without asking the chat's Claude. Those messages and answers stay in the chat, so Claude can see them later. The Draw button also takes what stands in the chat box, and empties it. Start with "Claude" to talk to Claude as usual. A message sent while Claude is still replying is held back with a note, and the game suggests what to type. Outside your turn, messages pass through unchanged. The game never adds, changes or approves a tool call, and never answers a permission question.

**Tools and commands.** With the desktop app's own tools it names the session after the line you are in, from your first shared drawing on, or with `/rename`; opens a session for each line you start; pins the session when you press Pin; and puts a blue dot beside it while you are in another session, when your turn has come or, if you are not in line, when somebody else has drawn. For that dot it looks at the line now and then for up to a week, and asks nothing else. After an update the desktop app loads the new version by itself. It runs no other tool or command by itself.

**Files.** It writes only to its own folder in Claude Code's plugin data: sketches, pictures, the pages Chrome opens, and a small log of how the last run went, without what you typed. Your name and key are in Claude Code's store for the plugin. It changes no settings, start-up, build or package files, and no file of the plugin itself; updating and uninstalling are done by Claude Code. Only `/conga uninstall -full` goes further: once Claude Code has uninstalled the game, it deletes the copy left in Claude Code's plugin cache, or the link to a copy of your own.

[PRIVACY.md](PRIVACY.md) says what is kept. For help, or to report a drawing that should not be there, [open an issue](https://github.com/sofarstudios/claude-conga/issues).

## How it works

| Where | What |
| --- | --- |
| `config.ts` | Every setting, and the drawing instructions |
| `hooks/` | The panel, the bar above the prompt, and the call to Claude |
| `picture/` | The page that inks a sketch and joins it to the conga line, inside a hidden Chrome |
| `starter/` | The start screen's pictures, and the sketch the first piece carries on from |

Claude draws in a shorthand of simple shapes and lines, which you watch appear as a pencil sketch. Then the game inks it: a hidden Chrome with no network, gone again after a few seconds, turns the sketch into the finished picture. No AI is used for that step.

## Work on it

`claude plugin validate .` checks it. `claude --plugin-dir .` runs the game from this folder. A working copy with a `data/turns` folder keeps its conga line in `data/`; an installed game keeps it in the plugin's data folder, so updates do not lose it. In a working copy with no conga line yet, `/conga-check` plays two pieces with the real Chrome and no Claude. To start a new line, move `line.json`, `pieces` and `tiles` out of the `inked` folder.

## Rights

© 2026 So Far Studios. All rights reserved. You may install and play the game; please do not copy, change or republish it. See [LICENSE](LICENSE).

Claude Conga is an independent game. It is not made, sponsored or endorsed by Anthropic. Claude is a trademark of Anthropic.
