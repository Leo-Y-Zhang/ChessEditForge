'use strict';
/* Opens the committed player page in a real Chrome, presses Export, and reads the file that it
 * saves. Run by CI (about half a minute), not by npm test:  node test/helpers/save-from-page.js
 * CHROME names the browser if it is not google-chrome. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const page = pathToFileURL(path.join(__dirname, '../../dist/chess-edit.html')).href;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cef-page-'));
const chrome = spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-first-run',
  '--remote-debugging-port=0', `--user-data-dir=${path.join(dir, 'profile')}`, 'about:blank']);
setTimeout(() => { console.error('no file after two minutes'); chrome.kill(); process.exit(1); }, 120000).unref();

// the times in the headers of an MP4, 0 when they are clean
function times(buf) {
  const out = {};
  for (const tag of ['mvhd', 'tkhd', 'mdhd']) {
    const i = buf.indexOf(tag);
    if (i >= 0) out[tag] = buf[i + 4] === 1 ? Number(buf.readBigUInt64BE(i + 8)) : buf.readUInt32BE(i + 8);
  }
  return out;
}

(async () => {
  const address = await new Promise((done, fail) => {
    let said = '';
    chrome.on('error', fail);
    chrome.stderr.on('data', (d) => { const m = /ws:\/\/\S+/.exec(said += d); if (m) done(m[0]); });
  });
  const ws = new WebSocket(address);
  await new Promise((done) => { ws.onopen = done; });
  let n = 0, saved;
  const waiting = new Map(), download = new Promise((done) => { saved = done; });
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    const answered = waiting.get(m.id);
    if (typeof answered === 'function') answered(m);
    else if (m.method === 'Browser.downloadProgress' && m.params.state === 'completed') saved();
  };
  const send = (method, params, sessionId) => new Promise((done, fail) => {
    waiting.set(++n, (m) => (m.error ? fail(new Error(`${method}: ${m.error.message}`)) : done(m.result)));
    ws.send(JSON.stringify({ id: n, method, params, sessionId }));
  });
  await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir, eventsEnabled: true });
  const { targetId } = await send('Target.createTarget', { url: page });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const run = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
    assert.ok(!r.exceptionDetails, JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  while (!await run("(document.getElementById('status') || {}).textContent?.startsWith('ready') || false").catch(() => false)) {
    await new Promise((done) => setTimeout(done, 100));   // the tab is blank at first
  }
  // for comparison: what the browser's own recorder writes
  const raw = Buffer.from(await run(`new Promise((done) => {
    const rec = new MediaRecorder(document.getElementById('stage').captureStream(30), { mimeType: 'video/mp4' }), parts = [];
    rec.ondataavailable = (e) => parts.push(e.data);
    rec.onstop = async () => done(btoa(String.fromCharCode(...new Uint8Array(await new Blob(parts).arrayBuffer()).subarray(0, 4000))));
    rec.start(); setTimeout(() => rec.stop(), 1000); })`), 'base64');
  console.log('the recorder alone:', times(raw));
  assert.ok(times(raw).mvhd > 0, 'the browser no longer writes the time: this check proves nothing any more');

  await run("document.getElementById('export').click()");
  await download;
  const file = path.join(dir, 'magnus-carlsen.mp4'), clean = times(fs.readFileSync(file));
  console.log('the file from the page:', clean, fs.statSync(file).size, 'bytes');
  assert.deepEqual(clean, { mvhd: 0, tkhd: 0, mdhd: 0 });
  chrome.kill();
  process.exit(0);
})().catch((e) => { console.error(e); chrome.kill(); process.exit(1); });
