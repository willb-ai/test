// The cast exactly as the game makes them (through chars/human.js: Sapa, generated heroes, sculpted people). Same parameters as chars/body/demo.js, plus seeds=n (n people of each id)
import { demo as base } from './body/demo.js';
import { createHuman, preloadHumans } from './human.js';
export const demo = (G, q) => base(G, q, { createHuman, preloadHumans });
