// I. THE LINE IN THE SAND. Isla del Gallo, August 1527. Storm green, sulphur sky. Verb: survive and choose.
// Spine: everyone is given leave to go home, and he learns what his men have been calling him.
// First-encounter thread: nobody has met this country yet. They have only its leavings: a raft's cargo, and two scales' pans.
// Player cast: pizarro_1527. Ribera, Tafur and most of the Thirteen are not in CAST: plain names, dressed from sailor / rodelero.
export default {
  candia_crabs: [['candia', "That makes one crab between three men."]],
  candia_shell: [['candia', "Molina’s too ill to walk. He’s by the pot at the last shelter."]],
  // Sick shelter, a dried cowhide boiling in a helmet. OPTIONAL. PLANT: Molina and the laughing (pays off in puna).
  sick_shelter: [
    ['molina', "Look, it is trying to become soup.", { mood: 'smirk' }],
    ['molina', "I lie here and listen to the three off the raft. They laugh in the middle of words. I keep trying to hear where.", { mood: 'joy' }],
  ],
  // OPTIONAL. Ruiz turns over a red spiny shell and a toy-sized balance. PLANT: what is precious here is not what you think.
  ruiz_shell: [
    ['ruiz', "Careful of the spines.", { mood: 'neutral' }],
    ['ruiz', "Do you remember the raft I took last year?", { mood: 'smirk' }],
    ['ruiz', "All that gold. They were going north to buy shells with it.", { mood: 'neutral' }],
    ['pizarro', "And this was to weigh the gold.", { mood: 'closed' }],
    ['ruiz', "So somebody checks. I have thought about that more than about the crowns.", { mood: 'stern' }],
  ],
  fire_hush: [['sailor', "The lookout was due back yesterday, Captain."]],
  over_the_fire: [['pizarro', "Ruiz, come with me. We’ll take the trail up the stream."]],
  lookout_first: [
    ['pizarro', "There. A sail below the rain."],
    ['ruiz', "She’s turning in towards the beach."],
  ],
  lookout_sail: [
    ['ruiz', "A ship! Look under the rain cloud."],
    ['pizarro', "Get the men down to the beach."],
  ],
  tafur_lands: [
    ['Juan Tafur', "I’m Juan Tafur. The governor sent me to take your men home to Panama."],
  ],
  tafur_yarn: [
    ['Juan Tafur', "Someone hid a note inside the cotton you sent his wife."],
  ],
  tafur_verse: [
    ['Juan Tafur', "They say Almagro brings men here like cattle. They call you the butcher."],
    ['sailor_2', "I wrote it, Captain. My brother died here.", { mood: 'sorrow' }],
  ],
  gallo_verse__laugh: [['pizarro', "A better verse than I could write. Get aboard."]],
  gallo_verse__own: [['pizarro', "I promised him gold. I brought him here to starve.", { mood: 'sorrow' }]],
  gallo_verse__silence: [['sailor_2', "I’m going home."]],
  men_leave: [['Juan Tafur', "There’s room for you too, Pizarro."]],
  line_draw: [
    ['pizarro', "On that side lies Panama.", { mood: 'stern' }],
    ['pizarro', "On this side lies Peru.", { mood: 'stern' }],
  ],
  gallo_line__god: [['pizarro', "I gave God my word I’d go south. Who will come with me?"]],
  gallo_line__gold: [['pizarro', "I’ve seen the gold they trade for shells. Who will come with me?"]],
  gallo_line__glory: [['pizarro', "They’ll remember the names of the men who cross."]],
  cross_ruiz: [['ruiz', "You’ll need a pilot."]],
  cross_candia: [['candia', "And a gunner."]],
  cross_molina: [['molina', "I can walk now, Captain."]],
  cross_ribera: [['Ribera', "Somebody should keep count."]],
  cross_cuellar: [['Cuéllar', "I owe money in Panama."]],
  cross_jaren: [['García de Jarén', "Captain! I want to come. My legs won’t hold me."]],
  thirteen: [
    ['Ribera', "Thirteen.", { mood: 'neutral' }],
    ['pizarro', "Write their names first. Then mine.", { mood: 'closed' }],
  ],
  tafur_refuses: [
    ['Juan Tafur', "I’ll leave you corn. I can’t spare a boat."],
    ['ruiz', "I’ll sail back with him, Captain. I’ll find us a ship."],
  ],
  // DAUNTING. The sail shrinks. Footprints on one side only. The tide reaches the line. Player may leave whenever he likes.
  tide: [
    ['molina', "The sea is taking it, Captain.", { mood: 'neutral' }],
    ['pizarro', "Leave it.", { mood: 'closed' }],
  ],
  coda_song: [
    ['molina', "What if Ruiz never comes back?"],
    ['pizarro', "Keep the fire burning. He’ll need to see us."],
  ],
  choices: {
    gallo_crab: { id: 'gallo_crab', prompt: "One crab left in Candía’s basket.", options: [
      { id: 'sick', text: "Take it to the sick", hint: "Molina has stopped asking." },
      { id: 'lookout', text: "Take it up to the lookout", hint: "He has been alone since yesterday." },
      { id: 'self', text: "Eat it", hint: "You have to be able to stand." } ] },
    gallo_verse: { id: 'gallo_verse', prompt: "The sailor waits for your answer.", options: [
      { id: 'laugh', text: "Let him go with a joke", hint: "" },
      { id: 'own', text: "Take the blame", hint: "" },
      { id: 'silence', text: "Say nothing", hint: "" } ] },
    gallo_line: { id: 'gallo_line', prompt: "What will you ask them to risk their lives for?", options: [
      { id: 'god', text: "God", hint: "" },
      { id: 'gold', text: "Gold", hint: "" },
      { id: 'glory', text: "Glory", hint: "" } ] },
  },
  gallo_crab__sick: [['molina', "You carried it over yourself. Now I shall have to get better.", { mood: 'joy' }]],
  gallo_crab__lookout: [['sailor', "God reward you. I was starting to see ships.", { mood: 'joy' }]],
  gallo_crab__self: [['Ribera', "Good. I was going to ask you to.", { mood: 'neutral' }]],
  barks: {
    hunger: ["I dreamed of bread. Not even good bread.", "Two ears. I eat one and look at the other.", "Is it Sunday? It feels like Sunday."],
    rain: ["Listen. No. It was only breathing in.", "My boots have sprouted."],
    lookout: ["Nothing. Yesterday also.", "You can smell it from up here. Earth, and something sweet.", "Captain. Off the point."],
    leaving: ["Don't look at him. Just get in.", "He isn't asking us to stay. I wish he would ask.", "A bed. Mother of God. A bed."],
    pizarro: ["Up. You are only tired.", "Turn him on his side.", "We will try the rocks."],
  },
  chronicle: {
    title: "The Line in the Sand",
    happened: "In 1527 a starving company on the Isla del Gallo was given leave to go home, and almost all of them went. Thirteen stayed; the Crown's contract of 1529 names each of them. Cieza records the soldiers' verse, and the story that it reached Panama hidden in a ball of cotton yarn meant for the governor's wife.",
    disputed: "The line. Xerez, Cieza, Zárate and Pedro Pizarro say nothing of it. Garcilaso, Ruiz Naharro and Montesinos do, two generations and more afterwards. The long wait for rescue took place on a second island, Gorgona. ",
    invented: "The conversations, the signal gun on the beach and the poet’s confession. His words at the line follow the sense of the speech printed by Montesinos.",
    sources: ["docs/research/01, sections 1, 4-6", "Cieza de León, Crónica del Perú III", "Xerez, 1534", "Garcilaso, Historia general del Perú, 1617", "Capitulación de Toledo, 1529"],
    quote: { text: "¡Ah, señor gobernador: miradlo bien por entero, allá va el recogedor y acá queda el carnicero!", by: "Soldiers' verse from Gallo, in Cieza de León" },
  },
};
