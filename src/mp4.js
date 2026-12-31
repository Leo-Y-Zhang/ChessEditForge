'use strict';
/*
 * mp4.js — zero the creation and modification times in a finished MP4, so the file
 * does not say when it was made. Used by the renderer and by the player page.
 * Confined to the moov box: the pictures (mdat) are never touched.
 */
function scrubMp4(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const type = (o) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
  // find the top-level moov box
  let o = 0, start = -1, end = bytes.length;
  while (o + 8 <= bytes.length) {
    const size = view.getUint32(o);
    if (type(o + 4) === 'moov') { start = o + 8; if (size > 1) end = Math.min(end, o + size); break; }
    if (size < 8) break;
    o += size;
  }
  if (start < 0) return bytes;
  for (let i = start; i + 8 <= end; i++) {
    if (!['mvhd', 'tkhd', 'mdhd'].includes(type(i))) continue;
    // version 0 holds two times of 4 bytes behind version and flags, version 1 two of 8
    const width = { 0: 8, 1: 16 }[bytes[i + 4]];
    if (width) bytes.fill(0, i + 8, Math.min(i + 8 + width, end));
  }
  return bytes;
}

const API = { scrubMp4 };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
else { (typeof window !== 'undefined' ? window : globalThis).CEF =
  Object.assign((typeof window !== 'undefined' ? window : globalThis).CEF || {}, { mp4: API }); }
