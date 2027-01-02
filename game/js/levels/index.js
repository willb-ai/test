// Campaign order. load() imports the level module.
export const LEVELS = [
  { id: 'gallo', num: 'I', title: 'The Line in the Sand', place: 'Isla del Gallo', date: 'August 1527', load: () => import('./gallo.js') },
  { id: 'puna', num: 'II', title: 'Blood on the Balsas', place: 'Isla Puná', date: 'Winter 1531–32', load: () => import('./puna.js') },
  { id: 'sierra', num: 'III', title: 'The Roof of the World', place: 'The Andes', date: 'November 1532', load: () => import('./sierra.js') },
  { id: 'banos', num: 'IV', title: 'The Embassy to the Sun', place: 'The Baths of Atahualpa', date: '15 November 1532', load: () => import('./banos.js') },
  { id: 'cajamarca', num: 'V', title: 'Santiago!', place: 'Cajamarca', date: '16 November 1532', load: () => import('./cajamarca.js') },
  { id: 'rescate', num: 'VI', title: 'A Room Full of Gold', place: 'Cajamarca', date: 'November 1532 – July 1533', load: () => import('./rescate.js') },
  { id: 'vilcaconga', num: 'VII', title: 'The Trumpet in the Dark', place: 'Vilcaconga', date: 'November 1533', load: () => import('./vilcaconga.js') },
  { id: 'cusco', num: 'VIII', title: 'The Navel of the World', place: 'Cusco', date: '14–15 November 1533', load: () => import('./cusco.js') },
  { id: 'lima', num: 'IX', title: 'The Cross', place: 'The City of Kings', date: '26 June 1541', load: () => import('./lima.js') },
];
