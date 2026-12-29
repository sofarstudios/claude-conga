# Privacy

Claude Conga is made by So Far Studios. Last changed December 29, 2026.

## What stays on your computer

- What you type and any image you attach. They go to Claude, through your own Claude plan, to make your drawing. We never receive them.
- The finished pictures.

## What our server gets

- **Your drawings, as shapes and lines.** While Claude draws, people looking at the same line can see your drawing appear. That unfinished version is held in memory only. Drawings you share are kept with the line, with no set end date.
- **The name you play under.** The game deals you one, which you can keep or change once. Players in the same line see it while you draw. Our server lets go of it when your turn is over and does not keep it with your drawings. Please do not use your real name. A name entered in version 0.1.3 or older was never sent, and still is not: you are asked again.
- **A random key.** The server gives your copy of the game a key the first time you get in line. Half of it is your player number, which is kept with each drawing you share. The other half is secret and proves the number is yours. Neither says who you are.

Shared drawings and their player numbers are public: anyone can look at a line if they know its number, and the main line is open to everyone. Please do not ask for drawings of private things.

We refuse names with offensive words, and can take a name away; then we keep that name on a list so that nobody can use it. We can also take a drawing down and stop a player number from drawing again. A drawing taken down is hidden from everyone, and we keep a copy in case it was a mistake.

The server runs on Cloudflare, which handles your internet address in order to answer you. Our server uses it to count how many keys and drawings come from one place in an hour. That count is held in memory only and is not saved.

## What we do not do

No accounts, no ads, no tracking, and nothing is sold. We do not use drawings to build a profile of you.

## Questions

Open an issue at https://github.com/sofarstudios/claude-conga/issues. Issues are public, so leave out anything private.

To remove everything the game keeps on your computer, type `/conga uninstall`; it goes at once, without asking. `/conga uninstall -full` also removes the copy of the game that Claude Code keeps. Drawings you shared stay in their lines.

While you are the DJ, with the DJ screen open, the server passes on which sounds you picked and the name you play under to the others in your line. It never gets sound itself, and it does not keep this once the line goes quiet.
