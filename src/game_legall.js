'use strict';
/* Legall's Mate — Legall de Kermeur vs Saint Brie, Paris, 18th century. A queen
 * sacrifice trap: 5.Nxe5! Bxd1?? 6.Bxf7+ Ke7 7.Nd5#. This is the version most books
 * print. They say 1750; G. Walker (1835) has it at rook odds with other opening
 * moves, and 1787 is thought more likely, so no year is shown. */
const GAME = {
  title: "LEGALL'S MATE", subtitle: 'Legall – Saint Brie, 18th century',
  san: ['e4','e5','Nf3','d6','Bc4','Bg4','Nc3','g6','Nxe5','Bxd1','Bxf7+','Ke7','Nd5#'],
  finishPly: 12,
};
if (typeof module !== 'undefined' && module.exports) module.exports = GAME;
else { (typeof window !== 'undefined' ? window : globalThis).CEF = Object.assign((typeof window !== 'undefined' ? window : globalThis).CEF || {}, { game: GAME }); }
