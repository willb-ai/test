// I. THE LINE IN THE SAND. Isla del Gallo, August 1527. Storm green, sulphur sky. Verb: survive and choose.
// Spine: everyone is given leave to go home, and he learns what his men have been calling him.
// First-encounter thread: nobody has met this country yet. They have only its leavings: a raft's cargo, and two scales' pans.
// Player cast: pizarro_1527. Ribera, Tafur and most of the Thirteen are not in CAST: plain names, dressed from sailor / rodelero.
export default {
  // Palm shelters, rain, first light. Player wakes on the sand; camera low, a crab in the foreground. He gets up in his own time.
  wake: [
    ['Ribera', "Two died in the night. I have given their maize to the ones next to them.", { mood: 'sorrow' }],
    ['pizarro', "How much is left?", { mood: 'closed' }],
    ['Ribera', "Two ears a man. Today and tomorrow.", { mood: 'stern' }],
  ],
  // Walking the tideline, player gathering crabs and shellfish. Candia carries the basket; it looks small on him.
  candia_crabs: [
    ['candia', "On Crete my mother would throw these back. She would say, he is not finished yet.", { mood: 'smirk' }],
    ['pizarro', "We will finish him.", { mood: 'neutral' }],
  ],
  candia_shell: [
    ['candia', "I had to fish a shell out of the pot for Ruiz.", { mood: 'smirk' }],
    ['pizarro', "Was there anything in it?", { mood: 'neutral' }],
    ['candia', "No. He says it's worth more than my gun. Come and see.", { mood: 'neutral' }],
  ],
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
  // Dusk fire under the rocks. A tune stops dead when the player walks into the light. PLANT for the verse.
  fire_hush: [
    ['sailor', "It was nothing, Captain. An old song.", { mood: 'fear' }],
    ['pizarro', "I know most of the old ones.", { mood: 'closed' }],
    ['sailor_2', "We had forgotten how it goes.", { mood: 'fear' }],
  ],
  over_the_fire: [
    ['sailor', "Is somebody going up? The boy on the lookout was due down yesterday.", { mood: 'neutral' }],
    ['pizarro', "I'll go. Which way?", { mood: 'neutral' }],
    ['sailor', "Back past the shelters. Where the water comes down through the trees.", { mood: 'neutral' }],
  ],
  // Climb to the lookout. NOBODY SPEAKS. The green wall of a continent, lightning far inside it. Five seconds. Then something on the sea.
  lookout_first: [
    ['pizarro', "There. Below the rain.", { mood: 'neutral' }],
    ['ruiz', "I see it. She's running before the wind.", { mood: 'neutral' }],
  ],
  lookout_sail: [
    ['ruiz', "Driftwood.", { mood: 'closed' }],
    ['pizarro', "It is turning white.", { mood: 'neutral' }],
  ],
  // Beach. Tafur, dry, in a clean collar. Men go down on their knees in the surf.
  tafur_lands: [
    ['Juan Tafur', "By order of Governor de los Ríos, any man who wishes to leave this island may come with me.", { mood: 'stern' }],
    ['Juan Tafur', "He asks how many you have buried.", { mood: 'stern' }],
    ['pizarro', "Ribera has it written down.", { mood: 'closed' }],
  ],
  // THE YARN. Tafur unwinds the last turns of a ball of cotton; a wet scrap of paper in the heart of it. Camera on the ball.
  tafur_yarn: [
    ['Juan Tafur', "You sent the Governor's lady a ball of cotton yarn.", { mood: 'neutral' }],
    ['pizarro', "I did. I put it in the boat myself. I told them to keep it dry.", { mood: 'neutral' }],
    ['Juan Tafur', "They kept it dry. She unwound it. This was in the middle. Shall I read it to you?", { mood: 'closed' }],
  ],
  // Read flatly, without relish. The men by the boats look at the sea.
  tafur_verse: [
    ['Juan Tafur', "¡Ah, señor gobernador: miradlo bien por entero,", { mood: 'neutral' }],
    ['Juan Tafur', "allá va el recogedor y acá queda el carnicero!", { mood: 'neutral' }],
    ['Juan Tafur', "There goes the drover, here stays the butcher. I take it Almagro is the drover.", { mood: 'closed' }],
  ],
  gallo_verse__laugh: [
    ['pizarro', "It scans.", { mood: 'smirk' }],
    ['sailor_2', "...It was hard to get 'entero' in, Captain.", { mood: 'fear' }],
    ['pizarro', "Go home. Finish it there.", { mood: 'neutral' }],
  ],
  gallo_verse__own: [
    ['pizarro', "I kept pigs when I was a boy. I know what a butcher is for.", { mood: 'closed' }],
    ['sailor_2', "My brother died at the burnt village, Captain.", { mood: 'sorrow' }],
    ['pizarro', "I know. I was under him. Go and get in the boat.", { mood: 'closed' }],
  ],
  gallo_verse__silence: [
    ['sailor_2', "It was me, Captain. I wish you would say something.", { mood: 'fear' }],
    ['pizarro', "There is room in the boat.", { mood: 'closed' }],
  ],
  // The whole company goes down to the boats, some weeping. Player stands with his back to the jungle.
  men_leave: [
    ['Juan Tafur', "You are coming too, I hope. No one in Panama would blame you.", { mood: 'neutral' }],
    ['pizarro', "No. They would be kind about it.", { mood: 'closed' }],
  ],
  // THE LINE. Player drags the sword: one long stroke, side to side. Camera straight above; one dark cut across grey sand.
  // It must be a single level line. lima.js finishes it. The lines are spoken during the stroke, unhurried.
  line_draw: [
    ['pizarro', "On that side is Panama. You will be dry, and you will be poor.", { mood: 'stern' }],
    ['pizarro', "On this side it will go on as it has. Hunger. Rain. And after it, Peru.", { mood: 'stern' }],
  ],
  // He says one more thing, or nothing, and steps over alone. Then six seconds: his footprints, the wind.
  gallo_line__god: [['pizarro', "There are people down there who have never heard of Christ. That ought to trouble somebody.", { mood: 'stern' }]],
  gallo_line__gold: [['pizarro', "I have been poor. I did not care for it.", { mood: 'closed' }]],
  gallo_line__glory: [['pizarro', "I am fifty. I would like to have done one thing.", { mood: 'closed' }]],
  // THE THIRTEEN. Long uneven gaps. Player can only wait, and may turn the camera to the boats. MOST CROSS WITHOUT A WORD.
  // Ruiz at once; a very long wait; Candia; then ones and twos; Jarén last. Only these six speak. The names appear small, beside each man.
  cross_ruiz: [['ruiz', "You will need someone to fetch you.", { mood: 'neutral' }]],
  cross_candia: [['candia', "All right.", { mood: 'neutral' }]],
  cross_molina: [['molina', "I still want to hear where they laugh.", { mood: 'smirk' }]],
  cross_ribera: [['Ribera', "Somebody should keep count.", { mood: 'neutral' }]],
  cross_cuellar: [['Cuéllar', "I owe money in Panama.", { mood: 'smirk' }]],
  cross_jaren: [['García de Jarén', "I can't get up, Captain. Would you move it a little?", { mood: 'pain' }]],   // player may drag him over, or redraw the line round him
  // Names for the silent ones, in crossing order: Cristóbal de Peralta, Domingo de Soraluce, Pedro Halcón, Juan de la Torre, Antón de Carrión, Alonso Briceño, Martín de Paz.
  thirteen: [
    ['Ribera', "Thirteen.", { mood: 'neutral' }],
    ['pizarro', "Write their names first. Then mine.", { mood: 'closed' }],
  ],
  // Tafur refuses them a ship. Their maize is tipped out on wet sand.
  // Tafur has read a little. Caesar at his river is the thing anyone with Latin would have said about that line in the sand.
  tafur_refuses: [
    ['Juan Tafur', "Caesar did this at a river. He had a legion behind him.", { mood: 'neutral' }],
    ['pizarro', "Then he had bread.", { mood: 'closed' }],
    ['Juan Tafur', "I can't leave you a boat. I would be helping you die. Your corn is there.", { mood: 'sorrow' }],
    ['ruiz', "I go with him, and come back with a ship. So I cross twice. Ribera, write that down as well.", { mood: 'smirk' }],
  ],
  // DAUNTING. The sail shrinks. Footprints on one side only. The tide reaches the line. Player may leave whenever he likes.
  tide: [
    ['molina', "The sea is taking it, Captain.", { mood: 'neutral' }],
    ['pizarro', "Leave it.", { mood: 'closed' }],
  ],
  // Night. One fire, a dozen men. The tune from the first evening. They look at him. He is the one who gives the last word.
  coda_song: [
    ['molina', "...allá va el recogedor...", { mood: 'neutral' }],
    ['candia', "...y acá queda...", { mood: 'neutral' }],
    ['pizarro', "...el carnicero.", { mood: 'closed' }],
  ],
  choices: {
    gallo_crab: { id: 'gallo_crab', prompt: "One crab left in Candía’s basket.", options: [
      { id: 'sick', text: "Take it to the sick", hint: "Molina has stopped asking." },
      { id: 'lookout', text: "Take it up to the lookout", hint: "He has been alone since yesterday." },
      { id: 'self', text: "Eat it", hint: "You have to be able to stand." } ] },
    gallo_verse: { id: 'gallo_verse', prompt: "The whole beach is waiting to see your face.", options: [
      { id: 'laugh', text: "\"It scans.\"", hint: "" },
      { id: 'own', text: "\"I know what a butcher is for.\"", hint: "" },
      { id: 'silence', text: "Say nothing", hint: "" } ] },
    gallo_line: { id: 'gallo_line', prompt: "The line is drawn.", options: [
      { id: 'god', text: "Speak of God", hint: "" },
      { id: 'gold', text: "Speak of being poor", hint: "" },
      { id: 'glory', text: "Speak of your age", hint: "" } ] },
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
    disputed: "The line. Xerez, Cieza, Zárate and Pedro Pizarro say nothing of it. Garcilaso, Ruiz Naharro and Montesinos do, two generations and more afterwards. The long wait for rescue took place on a second island, Gorgona. That he kept pigs as a boy is an old story nobody can prove.",
    invented: "The conversations, Candía fishing a shell out of the pot, the poet's confession, and Pizarro carrying the yarn to the boat himself. Tafur's Caesar. His words at the line follow the sense of the speech printed by Montesinos.",
    sources: ["docs/research/01, sections 1, 4-6", "Cieza de León, Crónica del Perú III", "Xerez, 1534", "Garcilaso, Historia general del Perú, 1617", "Capitulación de Toledo, 1529"],
    quote: { text: "¡Ah, señor gobernador: miradlo bien por entero, allá va el recogedor y acá queda el carnicero!", by: "Soldiers' verse from Gallo, in Cieza de León" },
  },
};
