'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const board = require('../src/board.js');
const scene = require('../src/scene.js');
const storygen = require('../src/storygen.js');
const theme = require('../src/theme.js');
const EDITS = require('../src/edits.js');

const lo = board.layout(theme);
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} vs ${b}`);

// The 3D-style board: squares projected through a pinhole camera tilted about the board's middle.
test('tilt 0 projects every point to itself (the classic flat board)', () => {
  for (const [x, y] of [[lo.bx, lo.by], [lo.bx + lo.size, lo.by + lo.size], [lo.bx + 123, lo.by + 456]]) {
    const q = board.project(lo, 0, x, y);
    near(q.x, x, 'x'); near(q.y, y, 'y'); near(q.s, 1, 'scale');
  }
});

test('the near edge keeps its flat width and position at any tilt', () => {
  for (const tilt of [0.3, 0.5, 0.82]) {
    const l = board.project(lo, tilt, lo.bx, lo.by + lo.size);
    const r = board.project(lo, tilt, lo.bx + lo.size, lo.by + lo.size);
    near(l.x, lo.bx, `left x at ${tilt}`); near(r.x, lo.bx + lo.size, `right x at ${tilt}`);
    near(l.y, lo.by + lo.size, `near y at ${tilt}`); near(l.s, 1, `near scale at ${tilt}`);
  }
});

test('far ranks recede: narrower, higher, and smaller the more the board tilts', () => {
  const farWidth = tilt => {
    const l = board.project(lo, tilt, lo.bx, lo.by), r = board.project(lo, tilt, lo.bx + lo.size, lo.by);
    return r.x - l.x;
  };
  assert.ok(farWidth(0.5) < lo.size, 'far edge narrower than the near edge');
  assert.ok(farWidth(0.82) < farWidth(0.5), 'a lower camera angle narrows it further');
  let prev = null;
  for (let rank = 0; rank <= 8; rank++) {   // walk from the far edge (rank 8) to the near edge
    const q = board.project(lo, 0.6, lo.bx + lo.size / 2, lo.by + rank * lo.cs);
    if (prev) {
      assert.ok(q.y > prev.y, 'nearer ranks sit lower on screen');
      assert.ok(q.s > prev.s, 'nearer ranks are drawn bigger');
    }
    prev = q;
  }
  const top = board.project(lo, 0.6, lo.bx, lo.by);
  assert.ok(top.y > lo.by, 'the far edge drops toward the viewer: the board looks flatter');
});

test('the camera angle sweeps down at the reveal, and def.tilt3d = false keeps the flat board', () => {
  const def = EDITS.immortal.def;
  const cfg = storygen.makeStoryboard(def).cfg;
  const start = scene.computeCamera(cfg.boardFadeStart, cfg, theme).tilt;
  const settled = scene.computeCamera(cfg.boardFadeEnd + 1.3, cfg, theme).tilt;
  assert.ok(start > settled && settled > 0, `reveal sweeps from ${start} down to ${settled}`);
  for (const t of [cfg.boardFadeEnd, cfg.tensionStart + 1, cfg.dropAt, cfg.dropAt + cfg.dropDur + 1]) {
    const tilt = scene.computeCamera(t, cfg, theme).tilt;
    assert.ok(tilt > 0 && tilt < Math.PI / 2, `tilt ${tilt} at t=${t} stays a sensible angle`);
  }
  const flat = storygen.makeStoryboard(Object.assign({}, def, { tilt3d: false })).cfg;
  assert.equal(flat.tilt3d, null);
  assert.equal(scene.computeCamera(cfg.dropAt, flat, theme).tilt, 0);
});

// def.flip: the board seen from Black's side (rank 1 at the top, the h-file on the left)
test('a flipped layout puts every square where its mirror square was', () => {
  const flipped = board.layout(theme, undefined, true);
  const same = (a, b, msg) => { near(a.x, b.x, `${msg} x`); near(a.y, b.y, `${msg} y`); };
  same(board.centerOf(flipped, 'a1'), board.centerOf(lo, 'h8'), 'a1 where h8 was');
  same(board.centerOf(flipped, 'h8'), board.centerOf(lo, 'a1'), 'h8 where a1 was');
  same(board.centerOf(flipped, 'c2'), board.centerOf(lo, 'f7'), 'c2 where f7 was');
  assert.equal(lo.flip, false, 'White stays at the bottom by default');
});

test('def.flip reaches the storyboard, and only when asked for', () => {
  const def = Object.assign({}, EDITS.century.def, { flip: true });
  assert.equal(storygen.makeStoryboard(def).cfg.flip, true);
  assert.equal(storygen.makeStoryboard(EDITS.century.def).cfg.flip, false);
});

test('a flipped 3D board draws far pieces first, so near pieces overlap far ones', () => {
  const pieces = require('../src/pieces.js');
  const chess = require('../src/chess.js');
  const grad = { addColorStop() {} };
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => grad), set: (t, k, v) => { t[k] = v; return true; } });
  const real = pieces.drawPiece;
  for (const flip of [false, true]) {
    const ys = [];
    pieces.drawPiece = (c, type, white, x, y) => ys.push(y);
    try {
      board.drawBoard(ctx, chess.startPosition(), theme,
        { layout: board.layout(theme, undefined, flip), camera: { zoom: 1, tilt: 0.5 } });
    } finally { pieces.drawPiece = real; }
    assert.equal(ys.length, 32, 'every piece drawn');
    assert.deepEqual(ys, ys.slice().sort((a, b) => a - b), `flip=${flip}: drawn top of the screen first`);
  }
});

test('the scene draws the board flipped for a def.flip edit', () => {
  const chess = require('../src/chess.js');
  const game = require('../src/game_century.js');
  const story = storygen.makeStoryboard(Object.assign({}, EDITS.century.def, { flip: true }));
  const { positions, moves } = chess.replay(game.san);
  const real = board.drawBoard;
  let seen = null;
  board.drawBoard = (c, pos, th, opts) => { seen = opts.layout; };
  const grad = { addColorStop() {} };
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => grad), set: (t, k, v) => { t[k] = v; return true; } });
  try {
    scene.drawFrame(ctx, story.cfg.dropAt, { theme, story, positions, moves, noise: null, brand: { name: 'X', handle: '@x' } });
  } catch (e) { /* only the board call matters here */ } finally { board.drawBoard = real; }
  assert.ok(seen && seen.flip === true, 'the scene hands drawBoard a flipped layout');
});

test('from the mate reveal on, every caption sits above the board, clear of pieces and app overlays', () => {
  // the board's far edge at the reveal's top camera angle (0.3), frame included
  const top = board.project(lo, 0.3, lo.bx, lo.by - 22).y;
  for (const [id, edit] of Object.entries(EDITS)) {
    const { cfg, captions } = storygen.makeStoryboard(edit.def);
    for (const c of captions) {
      if (c.start < cfg.mateRevealStart - 0.5) continue;
      assert.ok(c.y + c.size * 0.5 < top, `${id}: "${c.text}" at y=${c.y} reaches the board (top ${top.toFixed(0)})`);
    }
  }
});
