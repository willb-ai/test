// Props: everything Spanish and portable, ships, treasure, buildings of Los Reyes. Owner: props.
// All functions (opts) -> Object3D, base at y=0, front +Z, userData.colliders in local space. put(L,obj,x,z,ry,y?) places AND registers colliders.
// Any function also takes opts.col:{x,z,ry,y} to do the same without a level. Small props share geometry between copies.

export { put, addColliders, Kit, def } from './props_kit.js';

export { campfire, torch_wall, brazier, candle, barrel, crate, sack, chest, basket, pot_aribalo, table, bench, chair, bed, rug, tapestry, chandelier, weapon_rack, armour_stand, map_table, book, chessboard, chess_piece, loom, khipu_rack, mirror, tent_spanish, falconet, cart, well, market_stall, fence, hitching_post, hut_coastal, palm_shelter, corpse_cover, ruins_piece, llama_pack, rope_coil, sheep_carcass, gibbet } from './props_camp.js';
export { cross, banner, altar, prie_dieu, statue, bell } from './props_faith.js';
export { gold_pile, silver_pile, gold_idol, goldware, GOLDWARE, loot, furnace } from './props_treasure.js';
export { caravel, longboat, balsa_raft } from './props_ships.js';
export { palace, spanish_house, church_small, orange_tree, wall as plaster_wall } from './props_palace.js';
export async function demo(G, q) { return (await import('./props_demo.js')).demo(G, q); }

