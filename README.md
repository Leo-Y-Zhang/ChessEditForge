# ChessEditForge — chess edit factory

[![Five moments of one edit: the title card, the moves, the tension, the queen sacrifice, and the card that says Karjakin resigns](docs/magnus.jpg)](https://leo-y-zhang.github.io/ChessEditForge/dist/chess-edit.html)

Five moments of one 27-second edit, drawn by the renderer in this repository. [Watch it move](https://leo-y-zhang.github.io/ChessEditForge/dist/chess-edit.html),
or download [`dist/chess-edit.html`](dist/chess-edit.html) and open it in a browser: one file, nothing to install.

A generator that pumps out cinematic, vertical (9:16) **chess edits for TikTok**,
rendered to real `.mp4` files entirely on your machine (one `npm install`, no
system tools, no uploads, no copyrighted assets). One consistent premium style (brand set in `src/brand.js`),
one command to render the whole catalogue into your iCloud folder.

## Make all the edits → iCloud

Needs **Node 22 or newer** and nothing else — no ffmpeg, no compiler, no system
package. `npm install` fetches a prebuilt native canvas and a wasm H.264 encoder.

```bash
npm install                 # once: headless canvas + wasm H.264 encoder
node batch.js               # render every edit -> "~/iCloudDrive/Chess Edits/"
node batch.js opera reti    # render just some
CHESS_EDITS_DIR=./out node batch.js fools    # somewhere else, one edit
```

Rendering is the expensive part, and it is strictly sequential: **one render
process at a time**, because a render keeps the processor busy.
The catalogue is 31 edits of 18–30s each — 47,058 frames — so an argument-less
`node batch.js` is a job to leave running for hours. Start with a single id.
A render at full size holds about 0.6 GB of memory, and one at a tenth of the size
about 0.1 GB, from the first second to the last. It used to grow with every frame, to
about ten; `test/render.test.js` makes a whole small video and fails if the end holds
more than the beginning. For a quick look, `CHESS_RENDER_SCALE=0.25` makes a small video in a fraction of the time. With
`CHESS_EDITS_DIR` unset the folders go to `~/iCloudDrive/Chess Edits`, which is
probably not where you want them if you are not the person this was built for.

[`finish/`](finish/README.md) adds timed voiceover and an original procedural score to silent edits.
Use its Docker workflow to gather cues, finish the audio, and verify the copied picture.

## Everything you can run without a long render

```bash
npm test                    # 527 tests, less than a minute (31 caption-fit checks skip without the render fonts)
npm run build               # rebuild dist/chess-edit.html from src/
CHESS_EDITS_DIR=./out node batch.js none   # captions, sounds, scripts and INDEX.md
```

That last one is not a special flag: naming an id the catalogue does not have
writes every post's `caption.txt`, `sound.txt`, `narration.txt`, `cuts.txt` and the
master `INDEX.md` and
renders no video at all, which is how you refresh the copy after editing it.

`npm test` is the whole gate: the SAN engine replayed against known games (every
move checked for legality, check and mate signs included), a second copy of every game from
another source (`test/second-copy.pgn`: moves, names, year, place, result and how it ended), the
storyboard timings, the audio-collision rules, the catalogue's shape, and the
caption widths. One test renders the shortest edit at a tenth of the size, opens the
MP4 and watches the memory. The 31 caption-fit checks skip themselves where the display
fonts are missing, so a green run on Linux reads **496 passed, 31 skipped** —
CI prints a warning saying exactly that, because a green tick there must not be
read as "the captions were checked".

`dist/chess-edit.html` is committed and opens straight from `file://` — no
server, no network, no install — so you can watch an edit play and export it
from the browser without touching the Node renderer. `npm run build`
regenerates it byte-for-byte from `src/`, and CI fails if the committed file is
anything else; `node build.js --edit=<id>` builds a different edit's player.

### One dependency that is not in `package.json`

The themes ask for **Impact, Arial Black, Bahnschrift and Segoe UI**, and nothing
here registers a font file — so the typography comes from whatever the machine
already has. On Windows those are all present, which is where this catalogue was
rendered. Elsewhere canvas substitutes a fallback: the video still renders and is
perfectly watchable, but the typography is not the typography that was tuned, and
neither are the caption widths that `test/fit.test.js` exists to protect.

That is now said out loud rather than left to be discovered. `src/fonts.js` checks
the three families a theme needs; a render prints a warning naming any that are
missing, and the caption-fit tests skip themselves rather than measure in a
typeface that will never be used.

The fonts are deliberately not bundled: Impact is not redistributable, and
swapping the display face for one that is free is a design decision rather than a
technical one.

`batch.js` writes one self-contained folder per post — the `.mp4`, a
ready-to-paste `caption.txt`, a `sound.txt`, a `narration.txt` and a `cuts.txt` —
plus a master `INDEX.md`.
`sound.txt` is specific, never generic: the **vibe**, the **exact sound**, the
**exact search string** to type into TikTok's sound search, a **backup**, and
a **sync** note saying which on-screen move the drop should land on.

`narration.txt` and `cuts.txt` come from the same storyboard the renderer draws, so
they always match the picture (`src/script.js`, locked by `test/script.test.js`).
`narration.txt` gives each spoken line and the moment it starts, for TikTok's built-in
text-to-speech: chess notation is read out as words ("rook takes d4"), and a line that
would run into the next one is shortened or left to the on-screen text. `cuts.txt` lists
the beat-cut moments (the name slams, the board reveal, each beat line and badge, the
drop, the last move landing, the finish and the outro) to the hundredth of a second.

The board is drawn in a 3D style by default: a tilted perspective, upright pieces with
contact shadows, and a camera angle that sweeps down at the reveal, drops through the
tension push and rises for the finish (`src/board.js`, `computeCamera` in
`src/scene.js`). `def.tilt3d = false` keeps an edit flat; `node tools/frames.js <id>`
renders five still frames, and the strip at the top of this page, without encoding a video.

**Posting:** upload the `.mp4` to TikTok → search the sound.txt string → add
the Sound → line its drop up per the sync note. Silent by design (ride
trending audio; better for reach).

## The catalogue (31 edits — Days 01–31)

Magnus Carlsen · The Immortal Game · The Opera Game · The Evergreen Game · The
Peruvian Immortal · Réti's Mate · The King Hunt (Lasker–Thomas) · Scholar's Mate ·
Legall's Mate · Game of the Century (Byrne–Fischer) · Fool's Mate · Smothered Mate ·
The Gold Coins Game (Levitsky–Marshall) · Rubinstein's Immortal · Tal the Magician ·
The Battle of Hastings (Steinitz–von Bardeleben) · Fischer 1963 (R. Byrne–Fischer) ·
Morphy vs Bird · Greco c.1620 · Anand's Immortal · Kasparov's Immortal (vs Topalov) ·
Wei Yi's Immortal · The Double Bishop Sac (Lasker–Bauer) · The Shilling Trap ·
Nezhmetdinov's Immortal · Deep Blue 1997 (the machine beats Kasparov) · The King
Walk (Short–Timman) · The Immortal Zugzwang (Sämisch–Nimzowitsch) · Shirov's Bh3
(vs Topalov) · Gukesh, WCC 2024 (the youngest world champion) · Bobby Fischer (a
character edit over the Game of the Century, seen from his side of the board).
Each is one entry in `src/edits.js`.

## Every edit has

- a **setup intro card** (WHITE vs BLACK, or a concept card) so any viewer gets it;
- an **escalating montage** with **chess.com-style move badges** (Brilliant `!!`,
  Blunder `??`, mate `#`);
- **impact effects** — screen-shake, flashes, landing shockwaves on the big moves;
- a **sacrifice → finish drop** — a toppled king on checkmate, a soft topple
  and spotlight on a resignation — and a legend outro;
- the **channel watermark** and a distinct colour theme.

## Add a new edit

1. `test/second-copy.pgn` — the game from a source, with its address: the test compares.
2. `src/game_<id>.js` — the game as a verified SAN move list (the engine replays it
   and refuses an illegal move, a missing or wrong `x`, or a `+`/`#` that does not
   match the board; `npm test` asserts it reaches the real mate).
3. one entry in `src/edits.js` — theme + game + a compact `def` (intro, montage/drop
   ply windows, badges, copy) + `audio` + `caption`. `def.flip: true` shows the
   board from Black's side (for an edit about the player of Black, or a mate on
   White's back rank that would otherwise sit under the app's caption overlay).
4. `node render.js --edit=<id> --keyframes` — a full render into `dist/` that
   also drops stills in `dist/keyframes-<id>/` to eyeball — then `node batch.js <id>`.

Themes live in `src/theme_*.js`; rebrand everything in `src/brand.js`.

## How it works

Pure Canvas-2D shared by the Node renderer and an in-browser player, so preview ==
export. `chess.js` (SAN engine) · `engine.js` (timeline) · `pieces.js`/`board.js`
(vectors, camera, badges, shockwaves) · `captions.js`/`fx.js` (type + film fx) ·
`storygen.js` (def → storyboard) · `scene.js` (per-frame director) ·
`renderer.js`/`render.js`/`batch.js` (H.264 mp4 out) · `build.js` (self-contained HTML).

## Honesty

All copy original; games are the real, verified moves (facts, not copyrightable);
no photos/clips/music of anyone; nothing is uploaded — it only makes the files.
Three boards go on after the real game had ended, to the mate that everybody knows: Kieseritzky
said that he resigned the Immortal Game at move 20, Tartakower gave up against Réti at move 10 as
the game was printed in 1910, and von Bardeleben walked out at Hastings. The end cards say so.
Whether Bannerjee let Cochrane give the mate on the board, the sources do not agree.
