# You Require

A darts app, named after what the caller says when you're on a finish.

Score against friends, or against a computer that plays to your own average. Learn your outs, practise with proper drills, and see how you're getting on.

**Play**

- 501, 301, 701 or any other start, with legs, sets, double in, master out and head starts
- Cricket (normal, cut-throat or no points), Round the clock, Shanghai, Halve it, Killer and High score
- One to eight players, any mix of people and computer players
- Type the whole visit or enter each dart, and swap between the two whenever you like
- Undo as far back as you want, and pick up where you left off if the phone closes the app
- A caller that reads out every score and tells you what you require, if you turn it on in **Players > Settings**

**Outs**

- *Call your out*: you get a number and pick a dart, it tells you what you hit, and you pick again
- *Beat the clock*, *What's left?* and *Dodge the bogeys*
- All 162 finishes on one wall, coloured by how well you know them. Tap one for the route and what to do when you hit the single

**Train**

- Twelve drills, including Bob's 27, Catch 40, the 121 and the JDC Challenge, each with your best, your last go and a par for your average
- Ready-made sessions, and advice on whether scoring or finishing is holding you back
- Coaching notes, with links to where they came from

**Players**

- Three-dart average over your last 5, 10, 20 or all matches, first nine, checkout percentage, highest checkout, 180s, 140+, 100+, best leg, best doubles, head to head and more

## Put it on your phone

1. Open the site in Safari.
2. Tap **Share**, then **Add to Home Screen**.
3. Open it from the Home Screen, then add yourself.

Do it in that order. On an iPhone, Safari and the Home Screen app keep separate storage, so anything saved in Safari doesn't carry over.

## Host it on GitHub Pages

**Settings > Pages > Deploy from a branch > main, / (root)**. There's nothing to build.

## How the computer plays to your average

It doesn't roll dice for a score. It picks a target, throws at a full-size board, and the dart scatters round the target in a bell curve. How widely it scatters was worked out by playing thousands of legs and seeing what average came out, so asking for 47 gets you a player who averages 47, hits about 13% of doubles and now and then finds a 140. It has good and bad legs like anybody else.

It copies your average over the same number of matches your profile shows. Until you've thrown 90 darts, your own estimate fills the gap.

The same model marks the outs trainer, sets par on the drills and gives the "usual" figures in the training advice. Those come from simulation, not from a survey of real players.

## Good to know

- Everything is saved on one device, in the browser. Nothing is uploaded and nothing syncs. Deleting the app from the Home Screen can delete it all, so save a backup first (**Players > Backup**).
- 140+ means 140 to 179 and 100+ means 100 to 139, as on TV. A bust counts as three darts thrown for nothing.
- When you type whole visits it asks how many darts were at a double, but only when it can't work it out. Turn that off in **Players > Settings** and your checkout percentage becomes a guess.
- The caller uses the phone's own voice. On an iPhone it plays even when the phone's on silent, so music from another app may stop while it's talking.
- Treble 20 and per-double figures need matches entered dart by dart. First nine and best leg only count legs that start from 501, so a quick 301 doesn't flatter them.
- Updates itself. It looks for a new version whenever it's opened and switches to it. If you've already started tapping, it offers the update on the Play screen instead, so it never interrupts a match. The version date is at the bottom of **Players**.

## Where things are

| File | What it does |
| --- | --- |
| `board.js` | The dartboard, and where a thrown dart lands |
| `outs.js` | Checkout routes, and the solver that finds the best target from any score |
| `bot.js` | The computer player's standard and what it aims at |
| `games.js` | The rules of every game |
| `stats.js` | Averages and everything else on a profile |
| `drills.js` | The drills, sessions and training advice |
| `quiz.js` | Questions and marking for the outs trainer |
| `store.js` | Saving, backups and checking what's read back in |
| `caller.js` | What the caller says, and getting phones to say it |
| `ui.js`, `play.js`, `trainer.js`, `practice.js`, `profile.js`, `app.js` | The screens |
| `sw.js` | Offline support and updates |
| `files.json` | The files kept for offline use |
| `test/` | Checks on the rules, the sums, every checkout route and the computer's average |

Run the tests with `npm test`. They need Node 20 or later and nothing else.

To change a checkout route, edit `CARD` near the top of `outs.js`. The first route on a line is the one it shows. To add a drill, copy one in `drills.js`.

Phones pick up changes by themselves, so there's no version number to raise. If you add a file, put it in `files.json` too, or it won't be there when there's no signal.

## Credits

League Gothic and Libre Franklin, both under the SIL Open Font License (`fonts/OFL.txt`). Sources for the coaching notes and drills are linked in the app.
