// III. THE ROOF OF THE WORLD. Coast to Cajamarca, October to 15 November 1532. Cobalt, gold grass, snow. Verb: climb.
// Spine: every fort is empty and every storehouse is full. Someone is letting them come. The level's question: why?
// First-encounter thread: each side is a catalogue of wrong readings. Gifts, beards, paper, cord. Ciquinchara is the cleverest man in it.
// Ciquinchara's own-tongue lines are subtitled as in puna. Interpreter here is Martinillo, who tries to be exact.
export default {
  // THE FORK, foot of the Andes. Right: broad walled road to Chincha, shade trees. Left: a track going up into cloud. Column has halted.
  fork: [
    ['soto', "That one goes to Chincha. Flat, shade, an inn every two leagues.", { mood: 'neutral' }],
    ['hernando', "And that one goes to him.", { mood: 'stern' }],
    ['rodelero', "If we took the good road, Governor, nobody would call it running.", { mood: 'fear' }],
  ],
  // FIXED: he goes left. (Xerez: turning aside would look like fear.)
  sierra_fork__shame: [
    ['pizarro', "He would.", { mood: 'closed' }],
    ['pizarro', "He has been told we are coming. If we go round him, that is the first thing he will know about us.", { mood: 'stern' }],
  ],
  sierra_fork__god: [
    ['pizarro', "God can find us on either road. I would rather He found us on this one.", { mood: 'stern' }],
  ],
  // The brief, untranslated exchange is overheard only at running pace.
  relay: {
    report: "‹ They turned inland. ›",
    reply: "‹ All of them? ›",
    brother: "He asks us to walk slowly. His brother at the huts is still eating.",
    water: "That's his brother. He says he had time for two bowls.",
    won: "He let you. Look at him, he isn't even breathing.",
    lost: "He was here in time to see us start.",
    below: "I thought we had left them hours behind.",
  },
  // THE ENVOY. Camp at Serrán, morning. Ciquinchara walks in alone with two loads of gifts and looks at everything in order, like an auditor.
  // Held shot and his name. He is never hostile. Two stone cups carved as fortresses; a bundle of dried, skinned birds.
  envoy_arrives: [
    ['ciquinchara', "My lord is glad you have come. He sends you these for the road.", { mood: 'neutral' }],
    ['martinillo', "He says his lord is glad. These are gifts.", { mood: 'neutral' }],
    ['hernando', "They are dead ducks.", { mood: 'stern' }],
    ['martinillo', "They are dried. You grind them and burn them, for the smell.", { mood: 'neutral' }],
    ['soto', "With the skin off. Is that us?", { mood: 'smirk' }],
    ['martinillo', "...I don't know. I could ask him. He would say no.", { mood: 'fear' }],
  ],
  // Player walks Ciquinchara through camp; he stops at whatever the player shows him. Three beats, any order. PLANT: the three to be spared.
  envoy_barber: [
    ['ciquinchara', "That one was old, and when he stood up he was not. What did the man take off him?", { mood: 'neutral' }],
    ['martinillo', "He asks what the barber does with the years.", { mood: 'neutral' }],
    ['The Barber', "Tell him I drop them on the ground. He can have them.", { mood: 'smirk' }],
  ],
  envoy_farrier: [
    ['ciquinchara', "You nail metal to its foot. It lets you. Who is the master, the one on top or the one underneath?", { mood: 'neutral' }],
    ['martinillo', "He asks who taught it to hold still.", { mood: 'neutral' }],
    ['The Farrier', "It wasn't taught. It trusts me. Well, it's used to me.", { mood: 'neutral' }],
  ],
  envoy_tumbler: [
    ['ciquinchara', "Again.", { mood: 'joy' }],
    ['martinillo', "He would like Morillo to fall down again.", { mood: 'smirk' }],
  ],
  // He takes hold of a soldier's beard and pulls, gently, to see whether it comes off. The soldier hits him. He picks himself up, not offended.
  envoy_beard: [
    ['ciquinchara', "It is attached.", { mood: 'neutral' }],
    ['pizarro', "Nobody touches him. Whatever he does.", { mood: 'stern' }],
    ['martinillo', "He asks if it is for warmth.", { mood: 'neutral' }],
  ],
  // He asks for a sword and holds it like a weaver's batten, which is what it looks like to him (Betanzos, Gómara). Tries the edge on a thread of his
  // own mantle; gives it back hilt first. He has been tying knots with the other hand.
  envoy_count: [
    ['ciquinchara', "My wife has one of these, of wood. She beats down the weft with it.", { mood: 'smirk' }],
    ['martinillo', "He says it is well made.", { mood: 'closed' }],
    ['ciquinchara', "And how many are you? I would like to tell my lord how much to cook.", { mood: 'neutral' }],
    ['martinillo', "He asks how many we are. For supper.", { mood: 'neutral' }],
  ],
  // Leaving the camp, he stops by a soldier darning a shirt, and another fetching water. He watches for a long time. No interpreter near. TWIST seed
  // (Betanzos): he has just settled the question his lord's captains could not. Paid in rescate 'supper_mending'.
  envoy_mending: [
    ['ciquinchara', "Ah. He mends it.", { mood: 'neutral' }],
  ],
  sierra_count__true: [
    ['pizarro', "Tell him. He has counted already. Look at his hand.", { mood: 'closed' }],
    ['ciquinchara', "Ah.", { mood: 'smirk' }],
  ],
  sierra_count__more: [
    ['pizarro', "Tell him there are more behind.", { mood: 'stern' }],
    ['ciquinchara', "Then I will say so. And I will say how many pots you have.", { mood: 'smirk' }],
  ],
  // Return gift (Mena): a fine linen shirt and two glass cups. He holds the glass to the sun.
  envoy_gift: [
    ['ciquinchara', "It is water, standing up.", { mood: 'joy' }],
    ['ciquinchara', "This is the first thing you have that I shall not know how to describe.", { mood: 'neutral' }],
  ],
  // TAMBO. Storehouses in ranks. A quipucamayoc gives out maize to men who have come to take his country, and records each basket.
  // He does not look at the cords; he reads with fingers, eyes on the hills. Martinillo beside. Player may sit. OPTIONAL but placed on the path.
  khipu_store: [
    ['Khipu keeper', "Nine of maize, two of dried meat, one of rope. Received by the people from the sea.", { mood: 'neutral' }],
    ['pizarro', "Who is he telling?", { mood: 'neutral' }],
    ['martinillo', "Nobody yet.", { mood: 'neutral' }],
    ['pizarro', "He is giving us food and writing down that we owe it.", { mood: 'closed' }],
    ['martinillo', "He gives to whoever comes on the road, and he keeps the account. He doesn't think those are two things.", { mood: 'neutral' }],
  ],
  // Second visit, or stay. The keeper hands over the cord. Pizarro, who cannot read either, holds it. Warm scene between two unlettered hands.
  khipu_hold: [
    ['Khipu keeper', "Not with your eyes. Close them. There: your horses. There: your men. Here, go on.", { mood: 'neutral' }],
    ['pizarro', "There is nothing here. Only string.", { mood: 'neutral' }],
    ['Khipu keeper', "That is how many have died on the road. So far it is none. I leave the place.", { mood: 'neutral' }],   // PLANT: cusco
    ['martinillo', "He asks how yours works. The white cloth your people look at.", { mood: 'neutral' }],
  ],
  sierra_paper__truth: [
    ['pizarro', "Tell him I don't know. Another man looks at it and tells me what it says.", { mood: 'closed' }],
    ['Khipu keeper', "Yes. It is the same with our lords.", { mood: 'smirk' }],
  ],
  sierra_paper__boast: [
    ['pizarro', "Tell him it keeps a man's words after he is dead.", { mood: 'stern' }],
    ['Khipu keeper', "Only the words? We keep the man.", { mood: 'neutral' }],   // PLANT: cusco, the mummies
  ],
  // THE EMPTY FORT. AWE: a fortress on a cliff the size of a cathedral, one stair. Player climbs expecting stones. Nobody. Swept floor. Warm ash.
  fort_empty: [
    ['soto', "Ten men could have held this stair.", { mood: 'neutral' }],
    ['pizarro', "How long since they left?", { mood: 'closed' }],
    ['soto', "They swept it first.", { mood: 'fear' }],
  ],
  // Seen by climbing to the far pass-post: the guards' banner is a Spanish shirt (Mena). OPTIONAL. No one comments until the player interacts.
  shirt_banner: [
    ['juan', "That's holland cloth. That is your shirt.", { mood: 'neutral' }],
    ['pizarro', "I sent it to be worn.", { mood: 'neutral' }],
    ['martinillo', "It is a good place for it. Everyone can see that he has it.", { mood: 'neutral' }],
  ],
  // HOUSE OF THE WOMEN, weaving by a slot of light. Door guarded. Player may stand at the threshold only. A mamacona, old, amused.
  // PLANT: 'a face'. Paid in rescate 'riddle_answer' and lima 'reveal'.
  mamacona_riddle: [
    ['mamacona', "What does every herder see each day, that the Inca has never seen?", { mood: 'smirk' }],
    ['juan', "We have that one in Trujillo. What does the King see seldom, and God never? His equal.", { mood: 'joy' }],
    ['mamacona', "No. That is a riddle about rank. Mine is about looking.", { mood: 'neutral' }],
    ['pizarro', "What is the answer?", { mood: 'neutral' }],
    ['mamacona', "You are going there. You may see it yourself.", { mood: 'closed' }],
  ],
  // THE KEEPER OF DUST. A rock overhang near the snowline; coca, wool, a little red shell. An old man with a folded cloth of grey powder.
  // He served at the hill of Catequil, above Huamachuco, in October, three weeks ago. The oracle said the Maker of people was angry at so much
  // killing. Atahualpa struck its head off, burned it with its speaker, ground both to powder and had the hill levelled; and while he was still at
  // it, runners brought him word of the strangers (Betanzos). That a servant of the place walked north is invented. He is hungry and exact.
  huaca_keeper: [
    ['priest_sun', "You are standing on the offering. A little to the left. Thank you.", { mood: 'neutral' }],
    ['pizarro', "What have you got there?", { mood: 'neutral' }],
    ['priest_sun', "He spoke, at Huamachuco. People walked for a month to ask him things. This is what came down the wind.", { mood: 'sorrow' }],
    ['valverde', "Dust.", { mood: 'stern' }],
    ['priest_sun', "Yes. I was downhill. I had to wash him out of my eyes.", { mood: 'neutral' }],
  ],
  huaca_story: [
    ['priest_sun', "Atahualpa sent to ask how things would go for him. He was told to stop killing. Whoever made the people was tired of it.", { mood: 'neutral' }],
    ['priest_sun', "So he put soldiers all round the hill, so that the god should not get away. Then he went up himself, with an axe.", { mood: 'sorrow' }],
    ['priest_sun', "They had half the hill down when a runner came up with news. Do you know what the news was?", { mood: 'neutral' }],
    ['martinillo', "...It was us.", { mood: 'fear' }],
  ],
  sierra_huaca__ask: [
    ['pizarro', "Ask it about me.", { mood: 'closed' }],
    ['priest_sun', "He hasn't said anything since. I listen, in case.", { mood: 'sorrow' }],
    ['priest_sun', "But people who come to ask have usually decided. Did you want to be stopped?", { mood: 'neutral' }],
  ],
  sierra_huaca__feed: [
    ['priest_sun', "You are the first who gave it to me and not to him.", { mood: 'joy' }],
    ['valverde', "There is a true God who would have you fed every day.", { mood: 'neutral' }],
    ['priest_sun', "Does he live far?", { mood: 'neutral' }],
  ],
  sierra_huaca__leave: [
    ['valverde', "We ought to shake it out over the edge.", { mood: 'stern' }],
    ['pizarro', "Somebody has done that.", { mood: 'closed' }],
  ],
  // WALKING WITH VALVERDE, thin air, both breathless, which makes him human. His want: to be certain of one soul.
  valverde_climb: [
    ['valverde', "I have baptised some hundreds on this road. They hold very still and look at the water.", { mood: 'neutral' }],
    ['pizarro', "Is that not good?", { mood: 'neutral' }],
    ['valverde', "I would give all of them for one who asked me a question.", { mood: 'closed' }],
  ],
  // WALKING WITH SOTO on the paved road, no rut in it anywhere. Cieza, who walked both, put the Roman road past Mérida below this one.
  // A pause before the last line: the road is swept because somebody is still sweeping it.
  road_rome: [
    ['soto', "There's a road like this at home, up from Mérida. The Romans left it.", { mood: 'neutral' }],
    ['pizarro', "I drove pigs on it. Nobody had swept it.", { mood: 'neutral' }],
    ['soto', "No. Those Romans had gone.", { mood: 'closed' }],
  ],
  // THREE SUMMITS. The player raises the Cross; the camera does the speaking. One short prayer each, low, out of breath, sincerely.
  summit_1: [['pizarro', "Pater noster, qui es in caelis, sanctificetur nomen tuum.", { mood: 'closed' }]],
  summit_2: [['valverde', "Salve, Regina, mater misericordiae. Ad te clamamus, exsules filii Hevae.", { mood: 'closed' }]],
  summit_3: [['pizarro', "Non nobis, Domine, non nobis, sed nomini tuo da gloriam.", { mood: 'closed' }]],
  // COLD CAMP. Cotton tents, frost-bitten horses, water too cold to drink. Soldiers' talk; the player can sit.
  camp_talk: [
    ['jinete', "In Amadís there is a castle on an island, and the lady can't be reached unless you are the best knight living.", { mood: 'joy' }],
    ['piquero', "And if you are not?", { mood: 'neutral' }],
    ['jinete', "Then the book is about somebody else.", { mood: 'smirk' }],
  ],
  // News on the mountain: the civil war is over. Martinillo from a passing herder. Everyone had counted on two kings.
  huascar_news: [
    ['martinillo', "Huascar is taken. His brother's captains have him, at Cusco.", { mood: 'fear' }],
    ['hernando', "So there is one king again.", { mood: 'stern' }],
  ],
  // CHASE. Ciquinchara again, riding no horse: a runner's relay down stone stairs, the player mounted on bad ground. He is not fleeing.
  // When the player finally draws level, he stops, unhurried, and offers coca.
  chase_end: [
    ['ciquinchara', "You are tired, and your animal is bleeding at the feet. Our roads are not for him.", { mood: 'neutral' }],
    ['pizarro', "Martinillo. Ask him why no one has fought us.", { mood: 'stern' }],
    ['martinillo', "He asks why nobody fights.", { mood: 'neutral' }],
    ['ciquinchara', "Why would my lord fight on a mountain what is walking to his house?", { mood: 'neutral' }],
    ['martinillo', "...He says you are expected.", { mood: 'fear' }],
  ],
  // THE LAST PASS. NOBODY SPEAKS for eight seconds. Cajamarca; then, beyond it, white tents for half a league. Hail begins. At dusk every fire.
  overlook: [
    ['candia', "I thought it was snow.", { mood: 'fear' }],
  ],
  // A while later, when the player turns away or walks on. Porters are weeping quietly. Pizarro's face is what the men are looking at.
  overlook_after: [
    ['hernando', "They can see us as well.", { mood: 'stern' }],
    ['pizarro', "Then close up the line. Three abreast. Walk the horses.", { mood: 'stern' }],
  ],
  // Dusk: the fires. One line, or none, by who crossed the line in gallo (echo). Ride down.
  echo__gallo_line__god: [['valverde', "So many, and not one of them baptised. I had pictured it smaller.", { mood: 'fear' }]],
  echo__gallo_line__gold: [['candia', "You said you didn't care for being poor. Just now, how do you find it?", { mood: 'smirk' }]],
  echo__gallo_line__glory: [['candia', "You wanted to have done one thing. Is it this?", { mood: 'neutral' }]],
  choices: {
    sierra_fork: { id: 'sierra_fork', prompt: "The good road, or the one that goes to him. They want a reason.", options: [
      { id: 'shame', text: "\"He would call it running.\"", hint: "" },
      { id: 'god', text: "\"God can find us on either.\"", hint: "" } ] },
    sierra_count: { id: 'sierra_count', prompt: "\"How many are you?\"", options: [
      { id: 'true', text: "Tell him the truth", hint: "He has one hand behind his back." },
      { id: 'more', text: "\"There are more behind.\"", hint: "" } ] },
    sierra_paper: { id: 'sierra_paper', prompt: "He wants to know how writing works.", options: [
      { id: 'truth', text: "\"I don't know. Another man reads it to me.\"", hint: "You have never said this aloud in Spanish." },
      { id: 'boast', text: "\"It keeps a man's words when he is dead.\"", hint: "" } ] },
    sierra_huaca: { id: 'sierra_huaca', prompt: "An old man, a cloth of dust, and a friar who would like to scatter it.", options: [
      { id: 'ask', text: "Ask it about yourself", hint: "Valverde is listening." },
      { id: 'feed', text: "Give the old man bread", hint: "" },
      { id: 'leave', text: "Leave them both alone", hint: "" } ] },
  },
  barks: {
    climb: ["Don't talk. Breathe.", "There is air here. Somebody has been at it before us.", "Lead him. He can't see his feet.", "Steps. Who builds a road out of steps?"],
    road: ["I've not seen a road like this in Spain.", "Someone has swept it. All of it.", "Nobody at the windows."],
    cold: ["The water bites back.", "My horse was born in Jamaica. He thinks he has died.", "Put the cloth round his legs, not yours."],
    natives: ["(A herder turns his back, politely, and goes on spinning.)", "Look, they talk to a white cloth, and it tells them things.", "They eat standing up, like llamas."],
    porters: ["He says we will all be killed.", "He's been saying it since Motupe. Today he has stopped."],
    pizarro: ["We rest when Juan can whistle.", "Walk beside him, not in front.", "Leave the door as you found it."],
  },
  chronicle: {
    title: "The Roof of the World",
    happened: "With about 168 Spaniards, and many more porters, interpreters and allies, Pizarro left the coast road and climbed to Cajamarca. The passes could have been held; no one held them. Atahualpa's envoy brought vessels shaped like fortresses and dried, skinned birds, counted the men, tried their swords and pulled a beard. Betanzos gives the envoy's finding: they eat and drink and mend their clothes; they are men. Pizarro's linen shirt was later reported flying over a guard-post as a banner. On 15 November 1532 they came down in hail within sight of the army's tents.",
    disputed: "Whether the gifts were courtesy or threat. Why they were let through: Mena thought it was easier to take them once they had arrived. The size of the army. The exact route.",
    invented: "The storekeeper, the woman at the weaving house, the old man on the mountain, and the chase. The oracle on the hill is not invented: Betanzos, married into Atahualpa's family, tells how it warned him, what he did to it, and that news of the strangers reached him while the hill was still coming down. Others lay the burning on his brother Huascar. Buildings are drawn larger than they were.",
    sources: ["docs/research/02, sections 6-8", "docs/research/08, section 2", "Xerez, 1534", "Mena, 1534", "Diego de Trujillo, 1571", "docs/research/10, section 1", "docs/research/12, sections 2-3", "Betanzos, 1550s", "docs/research/14_new_rome"],
    quote: { text: "such beautiful roads could not in truth be found throughout Christendom", by: "Hernando Pizarro, letter of 1533" },
  },
};
