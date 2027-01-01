// Who appears where (cast ids), so that a level loads its own people and nobody else. Regenerate from the level and cutscene sources when casting changes;
// someone missing here still appears, a moment late: body/human.js streams in whatever it has not got.
export const ALWAYS = ['pizarro'];
const L = s => s.split(' ');
export const LEVEL_PEOPLE = {
  gallo: L('pizarro_1527 candia ruiz molina page tafur settler rodelero piquero ballestero arcabucero sailor sailor_2 tallan commoner_f'),
  puna: L('hernando juan soto candia ruiz valverde felipillo molina rodelero ballestero arcabucero piquero sailor sailor_2 inca_hondero inca_captain inca_noble puna_warrior puna_chief tallan commoner_m commoner_f child aclla'),
  sierra: L('hernando juan soto candia valverde friar martinillo rodelero ballestero arcabucero jinete piquero inca_guard inca_litter_bearer inca_sweeper tallan commoner_m commoner_f child aclla mamacona priest_sun chasqui ciquinchara'),
  banos: L('atahualpa hernando soto martinillo rodelero ballestero jinete piquero inca_captain inca_noble commoner_f aclla mamacona priest_sun'),
  cajamarca: L('atahualpa atahualpa_captive hernando juan soto candia valverde martinillo page rodelero ballestero jinete piquero inca_guard inca_noble inca_sweeper'),
  rescate: L('pizarro_gala atahualpa_captive hernando juan almagro soto valverde bishop felipillo xerez page settler rodelero ballestero arcabucero piquero sailor inca_noble inca_litter_bearer tallan commoner_m commoner_f aclla mamacona priest_sun chalcuchimac quispe_sisa'),
  vilcaconga: L('juan almagro soto valverde martinillo page rodelero jinete piquero inca_macero inca_hondero inca_lancero inca_hachero commoner_m mamacona chalcuchimac canari_warrior huanca_warrior'),
  cusco: L('juan almagro soto candia valverde felipillo martinillo xerez page rodelero ballestero arcabucero inca_macero inca_hondero inca_lancero inca_hachero inca_captain inca_guard inca_noble inca_litter_bearer inca_sweeper commoner_m commoner_f aclla mamacona priest_sun manco quispe_sisa canari_warrior'),
  lima: L('pizarro_1541 alcantara friar xerez molina page francisca settler settler_f rada chileno chileno_captain rodelero sailor commoner_m commoner_f atahualpa_captive'),
};
