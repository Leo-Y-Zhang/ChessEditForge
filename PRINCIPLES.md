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
| The end card says CHECKMATE for a game that somebody gave up | An edit without the word RESIGNS must end on a move that is mate. Taking the word away turned the test red. One edit is let through by name, see the next row | `test/catalogue.test.js::a CHECKMATE end card closes on a mating move` |
| The Carlsen edit says CHECKMATE on the screen and in the spoken lines, but Karjakin gave up after 50.Qh6+, one move before the mate | Nothing. It is the exception in the test above | OPEN: let the card say RESIGNS, and take the exception out of the test |
| A move that is legal but was not played, or a wrong year, name or number in a caption, is shown to everybody as a fact | Each game was compared with other sources when it was added. No test knows them: another last move for Gukesh and "nine times" for "five times" left all tests green | OPEN: keep a second copy of each game from another source, and compare the two in a test |
| A caption is too long and shrinks until nobody can read it | Every caption is measured in its real font and may lose at most 15 % of its size. The fonts come with Windows, so the run on GitHub leaves these 31 tests out and says so | `test/fit.test.js::every caption fits the frame with only a subtle shrink`, `.github/workflows/ci.yml::Say what was not checked` |
| The stored player page is older than the code, and visitors see an edit that was corrected long ago | Every push builds both pages again and compares them with the stored ones. A changed line in `src/` without a new build turned it red | `.github/workflows/ci.yml::git diff --exit-code --stat -- dist` |
| A render takes more memory with every frame until the computer stops it, and no video comes out | Every picture starts on a canvas that was reset, because the library keeps something of each drawing until then, and the pixels of past frames are given back every 24 frames. The test makes a whole small video and compares the memory of the last seconds with the first ones; without the reset, and without the giving back, it turned red | `test/render.test.js::one command makes a whole video, and in bounded memory` |
| The video file tells the second in which it was made | The renderer sets these times to zero in the finished file, and leaves the picture alone | `test/mp4-scrub.test.js::MP4 scrub zeros both timestamp widths while preserving flags and other fields` |
| A video saved with the button on the player page still carries that second. Seen in Edge on 25 Dec 2026 | Nothing. Only the renderer cleans its files | OPEN: clean the file on the page before it is saved, or say beside the button that it holds the time |
