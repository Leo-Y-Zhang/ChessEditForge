'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const EDITS = require('../src/edits.js');
const storygen = require('../src/storygen.js');
const fx = require('../src/fx.js');

// Every other test stops at the storyboard. This one runs the command of the README on the
// shortest edit, at a tenth of the size, and opens the file that comes out.
const LIMIT = 1.0;   // GB. It stays near 0.4. Drawing the grain tile by tile passed 2 GB in 170 frames.

function boxes(buf, from, to) {
  const out = {};
  for (let o = from; o + 8 <= to;) {
    const size = buf.readUInt32BE(o);
    if (size < 8) break;
    out[buf.toString('latin1', o + 4, o + 8)] = [o + 8, o + size];
    o += size;
  }
  return out;
}

test('one command makes a whole video, and in bounded memory', { timeout: 300000 }, async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'cef-render-'));
  try {
    // straight to the flag that batch.js would restart itself with, so that kill() reaches it
    const child = spawn(process.execPath, ['--expose-gc', '--require', path.join(__dirname, 'helpers', 'count-turns.js'),
      path.join(__dirname, '..', 'batch.js'), 'fools'], { env: { ...process.env, CHESS_EDITS_DIR: out, CHESS_RENDER_SCALE: '0.1' } });
    let peak = 0, turns = 0, said = '';
    child.stderr.on('data', (d) => { said += d; });
    child.stdout.on('data', (d) => {
      for (const [, gb] of String(d).matchAll(/rss ([\d.]+)G/g)) peak = Math.max(peak, Number(gb));
      for (const [, n] of String(d).matchAll(/turns of the event loop: (\d+)/g)) turns = Number(n);
      if (peak > LIMIT) child.kill();
    });
    const code = await new Promise((done) => child.on('close', done));
    assert.ok(peak > 0 && peak <= LIMIT, `memory reached ${peak} GB`);
    assert.equal(code, 0, said);

    const file = fs.readdirSync(out, { recursive: true }).filter((f) => f.endsWith('.mp4'));
    assert.deepEqual(file.map((f) => path.basename(f)), [EDITS.fools.out]);
    const mp4 = fs.readFileSync(path.join(out, file[0]));
    const top = boxes(mp4, 0, mp4.length);
    assert.ok(top.ftyp && top.moov && top.mdat, 'an MP4 file');
    const trak = boxes(mp4, ...boxes(mp4, ...top.moov).trak);
    const stbl = boxes(mp4, ...boxes(mp4, ...boxes(mp4, ...trak.mdia).minf).stbl);
    const pictures = mp4.readUInt32BE(stbl.stsz[0] + 8);
    const { duration } = storygen.makeStoryboard(EDITS.fools.def).cfg;
    assert.equal(pictures, Math.round(duration * 60), 'one picture for each sixtieth of a second');
    // At this size the pictures are too small for the memory to show it. At full size the render
    // passed 1.1 GB after 60 frames without these pauses, and stays near 0.6 with them.
    assert.ok(turns >= pictures / 24, `only ${turns} turns of the event loop: frame memory is not given back`);
    assert.deepEqual([mp4.readUInt32BE(trak.tkhd[1] - 8) >>> 16, mp4.readUInt32BE(trak.tkhd[1] - 4) >>> 16], [108, 192]);
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});

test('the grain is one fill with one pattern, however many frames are drawn', () => {
  // drawImage(canvas) keeps a copy of the canvas for each call, 45 calls a frame.
  const calls = { pattern: 0, image: 0, fill: [] };
  const ctx = {
    save() {}, restore() {}, translate(x, y) { this.at = [x, y]; }, createPattern() { calls.pattern++; return {}; },
    drawImage() { calls.image++; }, fillRect(...r) { calls.fill.push([r[0] + this.at[0], r[1] + this.at[1], r[2], r[3]]); },
  };
  const noise = { width: 256 };
  for (let frame = 0; frame < 5; frame++) fx.drawGrain(ctx, noise, { W: 1080, H: 1920 }, frame);
  assert.equal(calls.pattern, 1);
  assert.equal(calls.image, 0);
  assert.deepEqual(calls.fill, Array(5).fill([0, 0, 1080, 1920]), 'covers the frame exactly');
});
