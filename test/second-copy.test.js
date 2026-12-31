'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const chess = require('../src/chess.js');
const EDITS = require('../src/edits.js');

// Every other test asks whether a move is legal. This one asks whether it was played, by whom,
// when, where and how it ended. test/second-copy.pgn holds each game a second time, taken by
// program from another source (its address and version are in the Source tag) and not from src/.
// To add a game, add its source there first.
const GAMES = new Map(fs.readFileSync(path.join(__dirname, 'second-copy.pgn'), 'utf8').split(/\n(?=\[Event )/).map((text) => {
  const tag = Object.fromEntries([...text.matchAll(/^\[(\w+) "(.*)"\]$/gm)].map((m) => [m[1], m[2]]));
  const words = text.replace(/^\[.*$/gm, '').replace(/\d+\. /g, '').trim().split(/\s+/);
  assert.equal(words.pop(), tag.Result, `${tag.Catalogue}: the moves end with the result`);
  return [tag.Catalogue, { ...tag, san: words }];
}));

// The board goes on after the real game had ended. The end card has to say so.
const PLAYED_ON = { immortal: /resigned at move 20/, reti: /resigned at move 10/, steinitz: /walked out/ };
// Years in the story of Bobby Fischer that are not the year of the game.
const OTHER_YEARS = { fischer: ['1943', '2008', '1972'] };

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[łŁ]/g, 'l').toLowerCase();
const words = (s) => plain(s).match(/[a-z]{2,}/g) || [];
const named = (shown, source, what) => {
  for (const w of words(shown)) assert.ok(plain(source).includes(w), `${what} "${shown}": the source says "${source}"`);
};

for (const [id, edit] of Object.entries(EDITS)) {
  const { san } = require(`../src/${edit.game}.js`);
  const { def } = edit, card = `${def.finishKicker} ${def.factKicker}`;

  test(`${id}: the moves are those of the second copy`, () => {
    const g = GAMES.get(edit.game);
    assert.ok(g, `no game with Catalogue "${edit.game}" in test/second-copy.pgn`);
    if (g.White === '?') {   // a teaching line: the books give its moves in different orders
      const end = (moves) => chess.replay(moves).positions.at(-1);
      return assert.deepEqual(end(san), end(g.san));
    }
    const shown = PLAYED_ON[id] ? san.slice(0, g.san.length) : san;
    assert.deepEqual(shown, g.san);
    if (PLAYED_ON[id]) {
      assert.ok(san.length > g.san.length, 'the board goes on after the end of the game');
      assert.match(card, PLAYED_ON[id]);
    }
  });

  test(`${id}: the winner, and how it ended`, () => {
    const g = GAMES.get(edit.game);
    const loser = g.Result === '1-0' ? 'Black' : 'White';
    assert.equal(san.length % 2 ? 'Black' : 'White', loser, 'the winner makes the last move');
    if (!PLAYED_ON[id]) assert.equal(def.drop.endWord, g.san.at(-1).endsWith('#') ? undefined : 'RESIGNS');
    const who = /(\S+) resigns/.exec(card);
    if (who && who[1] !== loser) named(who[1], g[loser], 'who resigns');
  });

  test(`${id}: year, place and names`, () => {
    const g = GAMES.get(edit.game), year = g.Date.slice(0, 4), { intro } = def;
    const text = [edit.title, edit.caption, def.context, require(`../src/${edit.game}.js`).subtitle, card,
      ...Object.values(intro), ...def.beats, ...Object.values(def.outro)].join(' ');
    for (const y of text.match(/\b(1[4-9]|20)\d\d\b/g) || []) {
      assert.ok(y === year || (OTHER_YEARS[id] || []).includes(y), `${y} is shown, the source says ${g.Date}`);
    }
    if (g.White === '?') return;
    if (!year.includes('?')) assert.ok(def.context.includes(year), `${def.context}: the year is ${year}`);
    const [white, black] = def.context.split('·')[0].split(/\s+(?:–|vs)\s+/);
    named(white, g.White, 'White');
    named(black, g.Black, 'Black');
    if (intro.mode === 'concept') return;
    if (g.White !== 'NN') named(intro.white, g.White, 'White');
    if (g.Black !== 'NN') named(intro.black, g.Black, 'Black');
    for (const part of intro.kicker.split('·')) {
      if (!/\d/.test(part) && g.Site !== '?') named(part.replace(/^\s*A /, ''), `${g.Site}, ${g.Event}`, 'place');
    }
  });
}
