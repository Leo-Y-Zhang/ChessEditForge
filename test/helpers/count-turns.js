'use strict';
// Loaded with --require into the render that test/render.test.js starts: counts how often the
// event loop comes round, because native memory is given back only then.
let turns = 0;
(function next() { turns++; setImmediate(next).unref(); })();
process.on('exit', () => console.log(`turns of the event loop: ${turns}`));
