# Principles
Checked: 2026-12-31

One page for the next person who changes this code, and for anyone asked to explain it.

## Product principles
- It turns a known chess game into a short upright video, on your own machine. The renderer needs Node and `npm install`,
  nothing else.
- Every move on the board is a legal move of the game that is typed in, and its check and mate signs are true.
- The video is silent. A sound is only suggested, in a text file beside it. The step in `finish/` adds a voice and music
  that the program makes itself.
- It makes files and stops there. It does not post, sign in or upload, and the player page asks no server for anything.
- Left out on purpose: photos, clips and recordings of anybody, and the fonts themselves, because Impact may not be
  passed on.

## Design principles
- One edit is one entry in a list, `src/edits.js`, and one game file. Nobody places a picture by hand: times and
  captions are worked out from the entry, `src/storygen.js`.
- The picture, the spoken lines and the list of cuts come from the same storyboard, `src/script.js`, so they cannot
  tell different stories.
- The player page and the renderer draw with the same code, `src/scene.js`. There is no chance in it: the same entry
  gives the same frames.
- A move that is not legal stops the program with the name of the move, `src/chess.js`. It is never guessed or skipped.
- A missing font is said aloud before the first frame, `src/fonts.js`. The render goes on, because the video is still
  a video.

## Threat model
Worth protecting: that a viewer sees the game that was really played, and is told the truth about it. Then the person who
makes a video, who should not give away more than the video. There is hardly an attacker here. The usual harm is a slip of
the hand that looks fine on the screen.

| What could go wrong | What stops it | Proof |
| :-- | :-- | :-- |
| A slip in the move list, and a piece makes a move that does not exist | Every game is replayed by the rules, with castling, pins and the signs for capture, check and mate. One changed square turned the test red | `test/legality.test.js::every catalogue game is legal move by move, signs included` |
| The end card says CHECKMATE for a game that somebody gave up | An edit without the word RESIGNS must end on a move that is mate, and must agree with the end of the game in the second copy. Three boards go on after the real end, the Immortal Game, Réti v Tartakower and Hastings 1895, and their cards must say so. Each fault, planted, turned the test red | `test/catalogue.test.js::a CHECKMATE end card closes on a mating move`, `test/second-copy.test.js::the winner, and how it ended` |
| A move that is legal but was not played, or a wrong year, place, name or winner, is shown to everybody as a fact | Every game is kept a second time, taken from another source that is named beside it, and compared move by move, with its year, place, names and result. Another last move for Gukesh, a wrong year, place, name and loser each turned it red | `test/second-copy.test.js::the moves are those of the second copy`, `test/second-copy.test.js::year, place and names` |
| A number about a career is wrong or goes out of date: "five times" world champion, "125 games unbeaten" | Nothing. The second copy knows games, not careers | OPEN: read these lines again before an edit is posted |
| A caption is too long and shrinks until nobody can read it | Every caption is measured in its real font and may lose at most 15 % of its size. The fonts come with Windows, so the run on GitHub leaves these 31 tests out and says so | `test/fit.test.js::every caption fits the frame with only a subtle shrink`, `.github/workflows/ci.yml::Say what was not checked` |
| The stored player page is older than the code, and visitors see an edit that was corrected long ago | Every push builds both pages again and compares them with the stored ones. A changed line in `src/` without a new build turned it red | `.github/workflows/ci.yml::git diff --exit-code --stat -- dist` |
| A render takes more memory with every frame until the computer stops it, and no video comes out | Every picture starts on a canvas that was reset, because the library keeps something of each drawing until then, and the pixels of past frames are given back every 24 frames. The test makes a whole small video and compares the memory of the last seconds with the first ones; without the reset, and without the giving back, it turned red | `test/render.test.js::one command makes a whole video, and in bounded memory` |
| The video file tells the second in which it was made | The renderer and the player page set these times to zero in the finished MP4, and leave the picture alone. In CI, Chrome opens the stored page, presses the button, and the saved file is read | `test/mp4-scrub.test.js::MP4 scrub zeros both timestamp widths while preserving flags and other fields`, `test/browser.test.js::an exported MP4 does not say when it was recorded`, `.github/workflows/ci.yml::The page saves a video without the time` |
| A browser that cannot record MP4 saves a WebM, and that may carry the time | Nothing. Chrome and Edge record MP4 | OPEN: look into a WebM file that Firefox saved |
