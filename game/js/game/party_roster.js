// The company: who they were, what they are good for, and what became of them. Facts follow docs/research 01-07; the beasts' names are ours.
// COMPANIONS[id] = {id, name, title, type:[trades], cast | beast, from, to (campaign levels 0..8 in which he can march), start (trust he joins with, 1..50),
//   join  : one line when he joins         bio  : what the company knows of him      margin : another hand in the margin
//   gift  : {text, mods} while he marches  after: where he is once he has left (later: the same, in 1541)        fate  : shown when the campaign is over
//   seat  : 'fight' | 'keep' (stays out of the fighting)      idle: clips he falls into when nothing is happening
//   moves : 4 of {id, name, native, text, at (trust at which he will do it), cd seconds, war (needs an enemy near), bark, do:[[effect, params]...]} }
// `type` and trust are for the rules. No screen prints them as numbers.
const m = (id, at, name, native, text, cd, war, bark, ...act) => ({ id, at, name, native, text, cd, war, bark, do: act });
export const COMPANIONS = {
  candia: {
    name: 'Pedro de Candia', title: 'The Greek. Master of the guns', type: ['shot', 'captain'], cast: 'candia', from: 0, to: 7, start: 12, seat: 'fight', idle: ['drink', 'shrug', 'talk1'],
    join: 'From Crete by way of every war in Italy. He crossed the line on Gallo because, he says, it was the dry side.',
    bio: 'The tallest man in any room, and he likes rooms. At Tumbes he walked up the beach alone, in mail to the knee with a cross in his hand, so that they should see one of us before they had to count us. He has charge of the two falconets, and talks to them.',
    margin: 'They let loose their wild beasts on him, he says, and the beasts lay down. I have written that he says so.',
    gift: { text: 'Powder is kept dry. Shot tells harder.', mods: { damage_ranged: 1.15 } },
    after: 'He has Indians and a house in Cuzco, and is casting guns for anybody who asks.', fate: 'Killed at Chupas in 1542 by the young Almagro, for whom he had cast the guns. They had been firing high. Almagro thought it was on purpose.',
    moves: [
      m('arcabuz', 1, 'Light the Match', 'La mecha', 'One ball, well aimed, at the man who matters most.', 20, true, 'Cover your ears.', ['shot', { kind: 'ball', dmg: 95, clip: 'arquebus_fire', speed: 110, heavy: true, sfx: 'arquebus', pick: 'strong' }]),
      m('alcancia', 16, 'Fire-pot', 'Alcancía', 'A clay pot of pitch and powder, such as they throw from galleys.', 34, true, 'For you, from Crete.', ['shot', { kind: 'ball', dmg: 34, clip: 'throw', speed: 16, arc: 5, area: 4.5, burn: 3, sfx: 'swing' }]),
      m('cota', 22, 'Mail to the Knee', 'Cota larga', 'He walks out in front where everyone can see him.', 30, true, 'Here! I am easier to hit!', ['draw', { r: 14, dur: 7 }], ['ward', { self: true, dur: 7, mods: { damage_taken: 0.7 } }]),
      m('voz', 30, 'A Gunner’s Voice', 'Voz de artillero', 'A man who has lived beside cannon does not know how loud he is.', 45, true, '¡Fuego!', ['hush', { r: 10, dur: 2.6, clip: 'point' }], ['fx', { kind: 'dust', n: 26 }]),
    ],
  },
  ruiz: {
    name: 'Bartolomé Ruiz', title: 'Pilot of the South Sea', type: ['sword'], cast: 'ruiz', from: 0, to: 1, start: 14, seat: 'fight', idle: ['point', 'talk_calm'],
    join: 'Of Moguer. He has crossed the Line in the other direction to everyone else, and thought nothing of it.',
    bio: 'He took one ship south alone and came back having met a raft. It had cotton sails cut like ours, a cabin, a little balance for weighing gold, and was loaded with coloured shells. He had expected savages, and had been overtaken by merchants.',
    margin: 'The first of us to see one of them trading. He counted the crew. He did not think to ask what the shells were for.',
    gift: { text: 'Weather is seen before it arrives.', mods: { swim: 1.25, cold: 0.9 } },
    after: 'He is with the ships. The Queen made him Grand Pilot of the South Sea, which so far has one pilot.', fate: 'Died in the first years of the conquest, still Grand Pilot, having found the whole coast and owned none of it.',
    moves: [
      m('celajes', 1, 'Read the Sky', 'Celajes', 'He looks at the cloud for a while, then tells you how long you have.', 50, false, 'It will hold an hour. Climb now.', ['ward', { dur: 45, mods: { climb_cost: 0.75, cold: 0.6, stamina_regen: 1.2 }, clip: 'point' }]),
      m('salve_mar', 14, 'The Salve at Dusk', 'Salve marinera', 'He starts it. The others have it by the second line.', 60, false, '', ['faith', { n: 22, clip: 'pray' }], ['mend', { hp: 0.15, all: true }]),
      m('cabo', 20, 'Throw a Line', 'Echar un cabo', 'A wet rope round the ankles works on land as well.', 24, true, 'Mind your feet.', ['shot', { kind: 'bolas', dmg: 12, clip: 'bolas_throw', speed: 16, stun: 3.2, sfx: 'bolas' }]),
      m('rumbo', 26, 'Hold This Heading', 'Rumbo', 'He points. He has never yet been wrong about a point.', 16, false, 'That way. Keep the wind on your left ear.', ['guide', {}]),
    ],
  },
  hernando: {
    name: 'Hernando Pizarro', title: 'The legitimate one', type: ['captain', 'horse'], cast: 'hernando', from: 1, to: 5, start: 16, seat: 'fight', idle: ['refuse', 'talk_angry'],
    join: 'The only one of your father’s sons with his name and his house. He has come to see what you have got.',
    bio: 'Big, educated, and right, in that order. He has read more than any of us, fought more than most, and has never let a room forget either. The men hate him and stand closer when he is there.',
    margin: 'He and Almagro cannot be at one table. It will matter.',
    gift: { text: 'The line stays closed.', mods: { damage_taken: 0.95 } },
    after: 'He sailed for Spain with the King’s fifth, to be looked at in Seville.', later: 'In Spain again, in the castle of La Mota, explaining Almagro to the King’s lawyers.', fate: 'He strangled Almagro in a cell in 1538, and answered for it with some twenty years in the castle of La Mota at Medina. He outlived every one of his brothers.',
    moves: [
      m('cerrad', 1, 'Close Up', '¡Cerrad!', 'Shields edge to edge. Nobody is brave by himself.', 30, true, 'Close up! Closer. I dislike it too.', ['ward', { dur: 9, mods: { damage_taken: 0.72 }, clip: 'command' }]),
      m('desprecio', 20, 'Contempt', 'Desprecio', 'He tells you which of them is worth your time. The rest hear it.', 26, true, 'That one. The others are furniture.', ['mark', { n: 1, pick: 'strong', dur: 12, mult: 1.3, clip: 'point' }]),
      m('mandoble', 26, 'Two-handed', 'Mandoble', 'He puts the shield down first, which is when to worry.', 26, true, '', ['strike', { dmg: 78, clip: 'heavy', r: 15, heavy: true, hits: 2, arc: 1.3 }]),
      m('nipaso', 34, 'Not One Step', 'Ni un paso', 'He would rather die than be seen to move, and so, it turns out, would you.', 60, true, 'Not one step. I shall be counting.', ['raise', { hp: 0.5 }], ['ward', { dur: 12, mods: { damage_taken: 0.6, poise: 1.6 }, clip: 'raise_sword' }]),
    ],
  },
  juan: {
    name: 'Juan Pizarro', title: 'The best loved of the brothers', type: ['horse', 'lance'], cast: 'juan', from: 1, to: 7, start: 15, seat: 'fight', idle: ['laugh', 'talk1', 'shrug'],
    join: 'The one of your brothers you would have chosen.',
    bio: 'Open-handed, easy to talk to, and brave in the way that does not notice itself. He lends money and forgets. Men who would not cross a street for the rest of us would cross the Andes for Juan, and have.',
    margin: 'I never heard him raise his voice except to sing.',
    gift: { text: 'The company stands longer when he is laughing.', mods: { ally_hp: 1.15 } },
    after: 'He held Cuzco for you in the great siege.', fate: 'At Sacsayhuaman in 1536, his jaw already broken by a stone and no helmet he could bear to wear, he led the night attack on the gate. Another stone. He left his money to hospitals.',
    moves: [
      m('socorro', 1, 'At Your Side', 'Socorro', 'He comes at a run and does not say anything about it afterwards.', 24, false, 'I’m here. I’m here.', ['beside', {}], ['mend', { hp: 0.22 }], ['ward', { dur: 6, mods: { damage_taken: 0.75 } }]),
      m('humor', 19, 'Good Cheer', 'Buen humor', 'The story about the pig and the notary. Every time.', 40, false, 'Did I tell you about the notary of Trujillo?', ['breath', { n: 100 }], ['ward', { dur: 20, mods: { stamina_regen: 1.35 }, clip: 'laugh' }]),
      m('espuela', 25, 'Spurs', 'Espuela', 'Straight at them, before they have finished deciding.', 26, true, 'After me!', ['strike', { dmg: 52, clip: 'thrust', r: 18, run: 7.5, hits: 3, arc: 1.2, knock: 6 }]),
      m('sincasco', 33, 'Bareheaded', 'Sin casco', 'He takes it off so the men can see it is him.', 50, true, '', ['ward', { dur: 12, mods: { ally_power: 1.35, damage_light: 1.15 }, clip: 'raise_sword' }]),
    ],
  },
  gonzalo: {
    name: 'Gonzalo Pizarro', title: 'The finest lance in the Indies', type: ['lance', 'horse'], cast: 'gonzalo', from: 1, to: 7, start: 11, seat: 'fight', idle: ['talk2', 'refuse'],
    join: 'The youngest. He has been told he is handsome.',
    bio: 'Small, well made, a fine beard and a better seat. On a horse there is nobody like him from Panama to the Strait. Off it he wants things, and is puzzled when they belong to someone.',
    margin: 'He rides as if the country had been laid out for it. He knows little, and it has never slowed him.',
    gift: { text: 'Horses are better kept, and go further.', mods: { mount_stamina: 1.15, damage_mounted: 1.1 } },
    after: 'He went east over the mountains in February to look for cinnamon. There has been no word.', fate: 'He made himself master of Peru against the King, and would not take the crown when it was offered. Beheaded in 1548, in yellow velvet.',
    moves: [
      m('lanzada', 1, 'The Long Thrust', 'Lanzada', 'One step, one arm’s length, one fewer.', 18, true, '', ['strike', { dmg: 58, clip: 'thrust', r: 14, run: 6.5, pierce: true }]),
      m('carrera', 15, 'Give Him His Head', 'A rienda suelta', 'He shows your horse how it is done. Your horse is insulted.', 45, false, 'Stop holding him back. He knows where he’s going.', ['ward', { dur: 30, mods: { mount_speed: 1.12, mount_stamina: 1.5, mount_turn: 1.15 }, clip: 'command' }]),
      m('encamisada', 24, 'White Shirts', 'Encamisada', 'The shirt over the armour, so that in the dark you only kill strangers.', 40, true, 'Shirts on.', ['strike', { dmg: 40, clip: 'light3', r: 18, run: 7.5, hits: 1, chain: 3 }]),
      m('mejorlanza', 32, 'The Finest Lance', 'La mejor lanza', 'There is a way of holding it that he will not teach.', 45, true, 'Watch this. No, watch.', ['strike', { dmg: 120, clip: 'lance_thrust', r: 20, run: 8, pierce: true, heavy: true, pick: 'strong' }]),
    ],
  },
  soto: {
    name: 'Hernando de Soto', title: 'First in, by choice', type: ['horse', 'lance', 'captain'], cast: 'soto', from: 2, to: 7, start: 10, seat: 'fight', idle: ['salute', 'talk1'],
    join: 'He came down from Nicaragua with two ships, a hundred men, and the understanding that he would be thanked.',
    bio: 'The best horseman of the captains and the best dressed. He rides ahead because that is where the looking is done, and because he cannot bear to hear about a thing second-hand. Once, near Tumbes, he wondered aloud whether the men might follow him to Quito instead.',
    margin: 'The Governor sends Juan and Gonzalo with him everywhere now. Nobody has said why, least of all to him.',
    gift: { text: 'The country ahead is known.', mods: { sight: 1.2, mount_speed: 1.04 } },
    after: 'He took his share home to Spain, bought a great many clothes, and sailed again for a place called Florida. There has been no word.', fate: 'He spent all of it looking for another Peru in Florida, and was sunk by night in the Mississippi in 1542 so that nobody should know he had died.',
    moves: [
      m('primera', 1, 'First In', 'Primera lanza', 'He is already gone.', 22, true, 'Try to keep up.', ['strike', { dmg: 50, clip: 'thrust', r: 20, run: 8.5, hits: 3, arc: 1.1, knock: 7 }]),
      m('escaramuza', 16, 'Caracole', 'Escaramuza', 'A turn, a flourish, a second turn. They forget that they are holding anything.', 34, true, 'They’re watching. Good. Let them.', ['hush', { r: 9, dur: 3, clip: 'raise_sword' }]),
      m('desafio', 22, 'A Gentleman’s Challenge', 'Desafío', 'The largest of them, by himself, please.', 32, true, 'You, sir. With the feathers.', ['draw', { r: 18, dur: 9, n: 1, pick: 'strong' }], ['strike', { dmg: 46, clip: 'riposte', r: 18, run: 6, pick: 'strong' }]),
      m('reconocer', 29, 'Ride Ahead', 'Reconocer', 'He goes to look, and comes back with an opinion.', 40, false, 'I’ll have a look. Don’t wait for me. Well, do.', ['mark', { r: 70, n: 30, dur: 25 }], ['guide', {}]),
    ],
  },
  pedro: {
    name: 'Pedro Pizarro', title: 'The page', type: ['sword'], cast: 'page', from: 1, to: 7, start: 9, seat: 'keep', idle: ['write', 'eat', 'limp'],
    join: 'A cousin’s boy, fifteen. He holds the horse, fetches the wine, and misses nothing.',
    bio: 'He was supposed to stay with the baggage. He is always just behind you with the thing you were about to ask for, looking past you at whatever is happening. Ask him in forty years and he will still have it: who stood where, and what the weather was.',
    margin: 'One day he’ll be the one who writes this down, and the rest of us will be what he says we were.',
    gift: { text: 'Somebody has always packed bread.', mods: { heal: 1.1 } },
    after: 'He has a house at Arequipa and a horse of his own.', fate: 'He finished his account in 1571, the last of them, and set down that he saw the Marquis weep.',
    moves: [
      m('recado', 1, 'Fetch It Here', 'Recado', 'Bread, water, and a clean strip of somebody’s shirt.', 26, false, 'I kept you some.', ['beside', {}], ['mend', { hp: 0.28 }]),
      m('memoria', 11, 'I Saw Something', 'Buena memoria', 'He noticed it an hour ago and was waiting to be asked.', 22, false, 'There was a thing back there, sir. I didn’t like to say.', ['seek', { r: 70 }]),
      m('piedra', 18, 'A Boy from Extremadura', 'Pedrada', 'Nobody who has kept goats misses with a stone.', 14, true, '', ['shot', { kind: 'stone', dmg: 20, clip: 'throw', speed: 20, stun: 1.2, sfx: 'swing' }]),
      m('prestada', 27, 'The Borrowed Sword', 'Espada prestada', 'It is too long for him. He has been told. He has been practising.', 32, true, '', ['strike', { dmg: 44, clip: 'light3', r: 12, run: 6, hits: 1 }]),
    ],
  },
  xerez: {
    name: 'Francisco de Xerez', title: 'The secretary, who wrote it down', type: ['quill'], cast: 'xerez', from: 1, to: 5, start: 10, seat: 'keep', idle: ['write', 'read'],
    join: 'You cannot read. He is the man who tells you what you have said.',
    bio: 'Of Seville. He has crossed the same swamps as everyone else with an inkhorn inside his hat. He writes each night by whatever light there is, in a fair hand, and it will be in print before the men who did it are home.',
    margin: '',
    gift: { text: 'What is done gets told.', mods: { fama_gain: 1.12 } },
    after: 'He is on his way home with a broken leg and nine bags of silver.', later: 'He found a printer. They say that it sells.', fate: 'His True Relation came out at Seville in 1534. He spent the silver, and in 1554 was still asking to be paid for it.',
    moves: [
      m('asientese', 1, 'Put It in the Book', 'Asiéntese', 'He looks up, asks you to repeat that, and improves it.', 75, false, 'Say that again, slower. It should be longer.', ['glory', { n: 8 }], ['ward', { dur: 60, mods: { fama_gain: 1.25 }, clip: 'write' }]),
      m('inventario', 14, 'Inventory', 'Inventario', 'He goes round the edges of a room first. That is where it is kept.', 40, false, 'Item: one door nobody has opened.', ['seek', { r: 60 }], ['ward', { dur: 40, mods: { oro_gain: 1.2 } }]),
      m('leed', 20, 'Read It to Me', 'Leed', 'Words hold still for him. He reads you the other man’s letter, and then the part he left out.', 50, false, 'It says he is delighted. The ink says otherwise.', ['ward', { dur: 60, mods: { parley: 1.3 }, clip: 'read' }]),
      m('verdadera', 30, 'A True Relation', 'Verdadera relación', '“…when, in ancient or modern times, have such great exploits been achieved by so few?” He is pleased with that one.', 120, false, 'I have a sentence. Hear it.', ['glory', { n: 25 }], ['faith', { n: 15, clip: 'read' }]),
    ],
  },
  valverde: {
    name: 'Fray Vicente de Valverde', title: 'Of the Order of Preachers', type: ['faith'], cast: 'valverde', from: 1, to: 7, start: 8, seat: 'keep', idle: ['pray', 'read'],
    join: 'Six Dominicans sailed. He is the one who did not die, or turn back, or doubt.',
    bio: 'From Oropesa, by way of Salamanca. A lean, learned, unsmiling man who sleeps on the ground because you do and fasts because you don’t. He believes every soul in this country is in peril and that he is late. He hears confessions like a surgeon.',
    margin: 'He will have to walk out to the Inca with the book. I do not think he has slept.',
    gift: { text: 'The hours are kept.', mods: { fe_gain: 1.2 } },
    after: 'He is Bishop of Cuzco, and writes to the King against the men who beat Indians. They are mostly men he knows.', fate: 'Sailing north after your death in 1541, he was put ashore at Puná. The islanders remembered him.',
    moves: [
      m('exsurge', 1, 'Exsurge, Domine', 'Psalm 73', 'Arise, O Lord, and judge thine own cause.', 40, false, 'Exsurge, Domine, et iudica causam tuam.', ['faith', { n: 28, clip: 'pray' }]),
      m('absolvo', 12, 'Absolution', 'Ego te absolvo', 'Quickly, and for everyone. The fallen first.', 60, false, 'Ego vos absolvo. Get up.', ['raise', { hp: 0.45 }], ['mend', { hp: 0.25, all: true }]),
      m('praesidium', 20, 'Sub Tuum Praesidium', 'The oldest prayer to her', 'We fly to thy protection.', 50, true, 'Sub tuum praesidium confugimus.', ['ward', { dur: 10, mods: { damage_taken: 0.62 }, clip: 'pray', light: true }]),
      m('predicar', 30, 'He Preaches', 'Predicar', 'He walks forward with the cross up. He does not look to see who is following.', 55, true, 'Put it down. In his name, put it down.', ['hush', { r: 11, dur: 4, clip: 'offer_book' }]),
    ],
  },
  felipillo: {
    name: 'Felipillo', title: 'The tongue', type: ['tongue'], cast: 'felipillo', from: 1, to: 7, start: 4, seat: 'keep', idle: ['shrug', 'refuse', 'talk_calm'],
    join: 'You took him off this coast as a boy and taught him Castilian. He has not said thank you.',
    bio: 'Clever, sore, and the only man present who understands the whole conversation. Runa simi is his second language and ours his third, and he has never once been asked what was lost on the way. Listen to where he pauses.',
    margin: 'He went to Seville and saw the cathedral. They asked him if it was bigger than the houses at home. He said, which home.',
    gift: { text: 'You hear a little more than you are told.', mods: { parley: 1.12 } },
    after: 'He went south with Almagro, to Chile. He did not come back.', fate: 'In Chile in 1536 he told the lords there what the Spaniards really wanted. Almagro had him cut to pieces.', bonds: ['Yours by purchase', 'Useful', 'Watchful', 'Frank', 'Unreadable'],
    moves: [
      m('nodijo', 1, 'What He Left Out', 'Lo que no dijo', 'He gives you the other half, if he feels like it.', 30, false, 'He said welcome. He said it twice. Nobody says it twice.', ['mark', { r: 60, n: 20, dur: 20, clip: 'talk_calm' }], ['ward', { dur: 40, mods: { parley: 1.3 } }]),
      m('voces', 9, 'Orders from Behind', 'Voces', 'A voice at their backs, in their own tongue, with an officer’s accent.', 34, true, 'Kutimuychik!', ['hush', { r: 15, dur: 3.2, n: 4, clip: 'command' }]),
      m('rumor', 18, 'Rumour', 'Rumor', 'He tells two of them something about the third.', 45, true, '', ['hush', { r: 18, dur: 8, n: 2, clip: 'beckon' }]),
      m('atajo', 26, 'A Quicker Way', 'Atajo', 'He knew it all along. You did not ask.', 16, false, 'There is another road. You never asked.', ['guide', {}]),
    ],
  },
  martinillo: {
    name: 'Martinillo', title: 'Don Martín, of the Tallán', type: ['tongue'], cast: 'martinillo', from: 2, to: 8, start: 9, seat: 'keep', idle: ['talk_calm', 'bow_low'],
    join: 'Nephew of the lord of Poechos. He was given to you as one gives a good knife.',
    bio: 'Well born, well mannered, and quicker in both languages than most men are in one. He puts a thing into the other tongue as if he were carrying a full cup. He likes our clothes and is careful with them.',
    margin: 'It was he who stood between the friar and the Inca. He was perhaps seventeen.',
    gift: { text: 'Doors are opened politely.', mods: { parley: 1.15 } },
    after: 'He is Don Martín Pizarro now, with a footman’s share of the ransom and a Spanish wife.', fate: 'He served the Pizarros to the end, lost everything when Gonzalo fell, and died in Spain asking for it back.',
    moves: [
      m('saludo', 1, 'The Right Greeting', 'Napaykuy', 'There is an order to it, and hands, and a place to look. He does all three.', 30, false, 'Let me speak first. Look at his sandals, not at him.', ['ward', { dur: 60, mods: { parley: 1.35 }, clip: 'bow_low' }]),
      m('camino', 12, 'Ask the Road', 'Preguntar', 'He stops a man with a load, and they talk about the man’s daughter, and then he knows the way.', 16, false, 'He says it is that way, and that we are mad.', ['guide', {}]),
      m('nombre', 20, 'By His Name', 'Por su nombre', 'He calls across to one of them as if they had met.', 32, true, 'Wayqiy! Put your sling down and hear me.', ['hush', { r: 20, dur: 6, n: 1, pick: 'strong', clip: 'talk1' }]),
      m('tregua', 30, 'Between the Lines', 'Tregua', 'Hands open, he walks into the gap between two armies and asks for a moment.', 70, true, 'A moment. Both of you. A moment.', ['hush', { r: 13, dur: 5, clip: 'refuse' }], ['raise', { hp: 0.3 }]),
    ],
  },
  almagro: {
    name: 'Diego de Almagro', title: 'The partner with one eye', type: ['captain', 'sword'], cast: 'almagro', from: 5, to: 7, start: 20, seat: 'fight', idle: ['laugh', 'drink', 'talk_angry'],
    join: 'Your partner of ten years. He has come with a hundred and twenty men, to be told that the gold is already divided.',
    bio: 'A foundling who cannot keep money in his hand or an oath in his mouth, and would give you either. He lost the eye to a dart on the first voyage, going in for you. He did the ships, the debts and the begging while you did the walking, and the Queen’s paper made you Governor and him commander of a mud fort.',
    margin: 'They embraced. I watched their hands.',
    gift: { text: 'He always brings more men than he promised.', mods: { ally_power: 1.12 } },
    after: 'You shared one Host with him, once, and swore on it. He is buried in the Merced at Cuzco.', fate: 'Beaten at Las Salinas in 1538 and strangled in his cell by your brother. His men came to your house on a Sunday.', bonds: ['Your partner', 'Your partner', 'Your partner', 'Your partner', 'Your partner'],
    moves: [
      m('ojo', 1, 'One Eye Is Enough', 'Un ojo basta', 'He does not waste it on the small ones.', 24, true, 'That bastard there. I’ve only the one eye and I can see it.', ['mark', { n: 2, pick: 'strong', dur: 12, mult: 1.3, clip: 'point' }]),
      m('asi', 20, 'The Short Way', 'Por derecho', 'Low, fast, swearing.', 22, true, 'God’s blood, must I do everything?', ['strike', { dmg: 62, clip: 'light3', r: 15, run: 6.8, hits: 2, arc: 1.2, heavy: true }]),
      m('refuerzo', 26, 'The Ones Who Came After', 'Refuerzos', 'Bread, bandages, three fresh men and a mule.', 60, false, 'Late again. You’re welcome.', ['raise', { hp: 0.6 }], ['mend', { hp: 0.35, all: true }]),
      m('trompeta', 34, 'Answer Me', 'La trompeta', 'One long note in the dark, so that whoever is alive up there knows that we are down here.', 60, false, '', ['horn', {}], ['faith', { n: 20, clip: 'blow_trumpet' }], ['ward', { dur: 20, mods: { ally_hp: 1.3, damage_taken: 0.85 } }]),
    ],
  },
  quispe_sisa: {
    name: 'Quispe Sisa', title: 'Daughter of Huayna Capac', type: ['lineage'], cast: 'quispe_sisa', from: 5, to: 7, start: 5, seat: 'keep', idle: ['talk_calm', 'refuse'],
    join: '“Here is my sister, my father’s daughter, whom I love much.” That was how Atahualpa said it. Nobody asked her.',
    bio: 'An emperor’s daughter, and through her mother a lady of Huaylas, where they have never forgotten it. She has been baptised Inés. She learned our language in a season, chiefly by listening to men who thought that she could not.',
    margin: 'The storekeepers stand up when she comes in. They do not stand up for us.',
    gift: { text: 'The storehouses are not locked to her.', mods: { heal: 1.15, oro_gain: 1.05 } },
    after: 'She is in Lima, married to a page of yours named Ampuero. Francisca and Gonzalo are hers.', fate: 'When Manco’s army came down on Lima in 1536, her mother sent a thousand men of Huaylas to hold it. Inés Huaylas lived to see her daughter a great lady in Spain.', bonds: ['A hostage', 'Courteous', 'An ally', 'Candid', 'Kin'],
    moves: [
      m('qollqa', 1, 'The Storehouse Door', 'Qollqa', 'She says four words to the keeper. He unties four knots.', 45, false, 'They will bring maize, and the good chuño. Say nothing about the chuño.', ['mend', { hp: 0.3, all: true, clip: 'beckon' }], ['breath', { n: 100 }]),
      m('hampi', 9, 'Muña and Coca', 'Hampi', 'A leaf for the height, a leaf for the chest, and no explanation.', 50, false, 'Chew. Don’t swallow. It is not food.', ['ward', { dur: 60, mods: { altitude: 0.5, cold: 0.7, stamina_regen: 1.25 }, clip: 'talk_calm' }]),
      m('panaca', 18, 'Whose Daughter', 'Ñusta', 'She tells them her father’s name.', 60, true, 'Huayna Capacpa ususin kani. Do you raise that to me?', ['hush', { r: 12, dur: 6, clip: 'command' }]),
      m('huaylas', 28, 'Word to Huaylas', 'A mi madre', 'A runner goes north with a knotted cord. It is addressed to her mother.', 80, false, 'My mother has men. I have asked for the tall ones.', ['ward', { dur: 40, mods: { ally_power: 1.3, ally_hp: 1.25 } }], ['raise', { hp: 0.5 }]),
    ],
  },
  manco: {
    name: 'Manco Inca', title: 'The young Inca', type: ['mace', 'captain'], cast: 'manco', from: 7, to: 7, start: 6, seat: 'fight', idle: ['talk_calm', 'refuse'],
    join: 'He came down a mountain path in a yellow cloak, with almost nobody, and greeted you as an equal.',
    bio: 'A son of Huayna Capac who has spent the year being hunted by the army of Quito. He is perhaps eighteen. He thinks that he has found some useful foreigners to drive out his enemies. He is courteous, curious about horses, and already rides better than your infantry.',
    margin: 'He asked me what the cross was for. I told him. He said, and the man, did he have sons?',
    gift: { text: 'The city comes out to look at him.', mods: { parley: 1.2, ally_power: 1.1 } },
    after: 'He rules from Vilcabamba, in the forest, in a city you have never found.', fate: 'In 1536 he shut a hundred and ninety Spaniards up in Cuzco with an army that covered the hills. He was never taken. In 1544 some guests of his, men who had fled after your murder, stabbed him over a game of quoits.', bonds: ['An ally', 'An ally', 'An ally', 'He is counting', 'He has counted'],
    moves: [
      m('haylli', 1, 'The Haylli', 'Haylli', 'What they sing when the ground is broken, and when the enemy is. It is the same song.', 50, true, 'Haylli! Haylli!', ['ward', { dur: 15, mods: { ally_power: 1.35, damage_light: 1.1 }, clip: 'raise_sword' }]),
      m('warakaq', 12, 'The Sling', 'Warak’a', 'He was taught by the men who guarded his father.', 22, true, '', ['shot', { kind: 'stone', dmg: 32, clip: 'sling', speed: 30, n: 3, gap: 1.2, sfx: 'sling' }]),
      m('kawallu', 20, 'On a Borrowed Horse', 'Kawallu', 'He asks for the loan of it. You are not certain that you will get it back.', 36, true, 'I have been watching how you do it.', ['strike', { dmg: 60, clip: 'mace_over', r: 18, run: 8, hits: 3, arc: 1.3, knock: 6, heavy: true }]),
      m('fringe', 28, 'The Fringe', 'Maskaypacha', 'He lifts his chin. It is a small thing, a tassel of red wool. Men put down their weapons.', 75, true, 'Look at me.', ['hush', { r: 18, dur: 7, clip: 'command' }]),
    ],
  },
  chilche: {
    name: 'Chilche', title: 'Captain of the Cañari', type: ['spear'], cast: 'canari_warrior', actor: { id: 'chilche', name: 'Chilche' }, from: 7, to: 7, start: 14, seat: 'fight', idle: ['talk2', 'salute'],
    join: 'He stepped out on the hillside with three men and asked which of you was the captain.',
    bio: 'The Inca moved his people across half the world to guard a city they had no love for. Then Atahualpa killed most of those who had stayed at home. “I come to serve, and will not deny the Christians until I die.” He did not say it humbly.',
    margin: 'He wears our cross and his own hair. He means both.',
    gift: { text: 'Somebody is awake.', mods: { sight: 1.15, damage_taken_ranged: 0.9 } },
    after: 'He has land in the valley of Yucay, and a great deal of it.', fate: 'In the siege he met an Inca captain in single combat before both armies and came back with the head. Years later at Corpus Christi he walked in the procession with it, painted, on his hat, and there was very nearly a war.',
    moves: [
      m('lanza', 1, 'The Long Spear', 'Chuki', 'Chonta wood, older than he is.', 18, true, '', ['strike', { dmg: 48, clip: 'spear_thrust', r: 13, run: 6.5, pierce: true }]),
      m('juramento', 18, 'Until I Die', 'Juramento', 'He puts himself in front of you. He told you that he would.', 30, true, 'Behind me, Apu.', ['beside', { front: true }], ['draw', { r: 12, dur: 7 }], ['ward', { self: true, dur: 7, mods: { damage_taken: 0.6 } }]),
      m('duelo', 25, 'Single Combat', 'Duelo', 'He calls one of them out by his lineage, which he is rude about.', 38, true, '', ['strike', { dmg: 105, clip: 'spear_thrust', r: 20, run: 7, pierce: true, heavy: true, pick: 'strong' }]),
      m('cincuenta', 33, 'The Fifty', 'Los cincuenta', 'They were on the hill behind us the whole time.', 60, true, 'Kañari!', ['shot', { kind: 'spear', dmg: 30, clip: 'command', speed: 22, n: 7, gap: 0.16, arc: 4, sky: true, sfx: 'swing' }]),
    ],
  },
  guacrapaucar: {
    name: 'Guacrapaucar', title: 'Lord of Hatun Xauxa', type: ['sling', 'lineage'], cast: 'huanca_warrior', actor: { id: 'guacrapaucar', name: 'Guacrapaucar' }, from: 6, to: 7, start: 13, seat: 'fight', idle: ['talk_calm', 'refuse'],
    join: 'Lord of the Huanca of Jauja. He has opened his storehouses to you, and is having it all written down. In string.',
    bio: 'His people fed the Inca’s army on its way past, and now they are feeding yours. So many men, so many women, so many loads of maize, this many potatoes, one knot each. He regards it as a loan. He intends to present the cords to your King.',
    margin: 'It is an account. I know one when I see it. I cannot read a line of it, and it is better kept than mine.',
    gift: { text: 'The loads are carried, and arrive.', mods: { heal: 1.1, ally_hp: 1.1 } },
    after: 'He is at Jauja, adding.', fate: 'In 1558 the cords were read aloud to the royal court in Lima, knot by knot, and taken down by a clerk. Eight hundred and twenty-six people given on one march alone. The court found the accounts to be in order.',
    moves: [
      m('honda', 1, 'The Slings of Jauja', 'Warak’a', 'They practise on viscachas.', 20, true, '', ['shot', { kind: 'stone', dmg: 22, clip: 'sling', speed: 26, n: 3, gap: 0.5, sfx: 'sling' }]),
      m('cargas', 16, 'So Many Loads', 'Apiri', 'A line of porters comes over the rise, singing.', 50, false, 'Maize, forty loads. Sandals, two hundred. You will sign for the sandals.', ['mend', { hp: 0.35, all: true, clip: 'beckon' }]),
      m('khipu', 23, 'Read the Cords', 'Khipu', 'He runs them through his fingers without looking down.', 45, false, 'They are ninety-one. There were a hundred and four this morning.', ['mark', { r: 80, n: 40, dur: 30 }], ['ward', { dur: 30, mods: { oro_gain: 1.15 } }]),
      m('granizo', 31, 'Hail', 'Chikchi', 'Everybody he brought, at once.', 60, true, 'Kunan!', ['shot', { kind: 'stone', dmg: 20, clip: 'command', speed: 26, n: 9, gap: 0.13, arc: 4, sky: true, sfx: 'sling' }]),
    ],
  },
  moro: {
    name: 'Moro', title: 'War mastiff', type: ['hound'], beast: 'dog', spec: { armor: true, coat: 'brindle' }, from: 1, to: 7, start: 12, seat: 'fight', idle: ['sit', 'sit', 'shake'],
    join: 'He was carried aboard at Panama by a man who has since died, and has decided on you.',
    bio: 'Nine stone of brindled mastiff in a quilted coat with a spiked collar. He draws a crossbowman’s pay, which the crossbowmen think is fair. In this country they have small dogs that do not bark, and have stood for an hour in the rain to look at him.',
    margin: 'He is afraid of llamas. We do not speak of it.',
    gift: { text: 'Nobody has walked up on this camp yet.', mods: { sight: 1.15 } },
    after: 'He is asleep in the sun somewhere.', fate: 'He died old, in the kitchen, in Lima.', bonds: ['Considering you', 'Yours', 'Yours', 'Yours', 'Yours'],
    moves: [
      m('busca', 1, 'Find', 'Busca', 'He puts his nose down and goes. When he sits, that is the place.', 14, false, '', ['seek', { r: 80, sit: true }]),
      m('presa', 15, 'Hold', 'Presa', 'By the arm, and he does not let go until you say.', 22, true, '', ['strike', { dmg: 22, clip: 'bite', r: 18, run: 9, stun: 3.5 }]),
      m('guardia', 20, 'Watch', 'Guardia', 'He stands facing one way. You should too.', 30, false, '', ['mark', { r: 60, n: 20, dur: 25 }]),
      m('suelta', 28, 'Loosed', 'Suelta', 'The collar comes off.', 45, true, '', ['strike', { dmg: 34, clip: 'bite', r: 22, run: 10, chain: 4, knock: 5 }]),
    ],
  },
  zaino: {
    name: 'Zaino', title: 'Your horse', type: ['horse'], beast: 'horse', spec: { coat: 'bay', tack: true }, from: 1, to: 7, start: 10, seat: 'keep', idle: ['graze', 'graze', 'snort'],
    join: 'Dark bay, fourteen hands, bought on credit in Panama. He has opinions about rope bridges.',
    bio: 'There was no horse in this half of the world until we unloaded one. He has been called a sheep, a god and a large dog, and once had a bowl of gold set before him to eat. He looks for you in a crowd. He will go anywhere if you get down and go first.',
    margin: 'Shod in silver since Jauja. There was no iron. It sounds different on stone.',
    gift: { text: 'He knows your weight.', mods: { mount_turn: 1.06, cold: 0.93 } },
    after: 'He has the orchard behind the palace, and the fallen oranges.', fate: 'His foals are all over Peru.', bonds: ['Unconvinced', 'Civil', 'Willing', 'Yours', 'Yours'],
    moves: [
      m('ven', 1, 'Come', 'Ven', 'From wherever he is, at the speed he thinks it deserves.', 6, false, '', ['come', {}]),
      m('coz', 13, 'Heels', 'Coz', 'You do not stand behind him. They do not know that yet.', 18, true, '', ['kick', { dmg: 55, r: 3.6 }]),
      m('corveta', 19, 'Up', 'Corveta', 'He goes up, and comes down, and there is a good deal of room.', 30, true, '', ['rear', {}], ['hush', { r: 7, dur: 2.5 }]),
      m('calor', 25, 'Lean on Him', 'Calor', 'Half a ton of warm animal, breathing.', 40, false, '', ['come', {}], ['breath', { n: 60 }], ['ward', { dur: 60, mods: { cold: 0.45 } }]),
    ],
  },
};
for (const id in COMPANIONS) COMPANIONS[id].id = id;
/** the order of the muster roll */
export const ROLL = ['candia', 'ruiz', 'hernando', 'juan', 'gonzalo', 'soto', 'pedro', 'xerez', 'valverde', 'felipillo', 'martinillo', 'almagro', 'quispe_sisa', 'guacrapaucar', 'chilche', 'manco', 'moro', 'zaino'];
/** who marches if nobody has chosen */
export const USUAL = [['candia', 'ruiz'], ['hernando', 'candia', 'juan'], ['soto', 'martinillo', 'candia'], ['soto', 'martinillo', 'pedro'], ['candia', 'juan', 'valverde'], ['hernando', 'pedro', 'quispe_sisa'], ['juan', 'guacrapaucar', 'almagro'], ['manco', 'chilche', 'candia'], []];
const BONDS = ['New to you', 'Willing', 'Steady', 'Sworn', 'Brother'], STEP = [1, 11, 20, 30, 42];
/** how he stands with you, in words. index 0..4 */
export const bondIndex = lv => { let i = 0; while (i < 4 && lv >= STEP[i + 1]) i++; return i; };
export const bondWord = (id, lv) => (COMPANIONS[id].bonds || BONDS)[bondIndex(lv)];
/** service needed to reach a level: gentle at first, a whole campaign to the top */
export const needFor = lv => Math.round(9 * Math.pow(Math.max(0, lv - 1), 1.72));
export const levelFor = xp => { let l = 1; while (l < 50 && xp >= needFor(l + 1)) l++; return l; };
