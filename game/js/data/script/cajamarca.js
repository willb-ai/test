// V. SANTIAGO! Cajamarca, night of 15 to nightfall of 16 November 1532. Blue-black, then white-hot, then red and gold.
// Verbs: night watch, setting the ambush, waiting; then half an hour.
// Spine: a table is laid for supper. He hopes the man will come indoors. He has also hidden sixty horses.
// First-encounter thread: the book. Nobody is stupid. Each side is asked to believe a man about a thing he cannot see for himself.
export default {
  // On the small fort (usnu) at dusk. The fires begin on the far slope and do not stop. Long hold before anyone speaks.
  fires: [
    ['juan', "I was trying to think what it looks like.", { mood: 'fear' }],
    ['pizarro', "Don't.", { mood: 'closed' }],
  ],
  // CAPTAINS' COUNCIL round a brazier. He has done this before, on Puná, at a smaller table.
  council: [
    ['pizarro', "We ask him to supper. If he comes inside with a few lords, nobody has to die.", { mood: 'stern' }],
    ['hernando', "And if he doesn't come inside?", { mood: 'stern' }],
    ['pizarro', "Then the doors on this square are wide enough to ride out of. I have measured them.", { mood: 'closed' }],
    ['soto', "He won't flinch. I should tell you that. If you are counting on it.", { mood: 'neutral' }],
  ],
  echo__puna_word__believe: [['hernando', "On Puná it was his own supper. Now it's ours.", { mood: 'closed' }]],
  echo__puna_word__look: [['hernando', "On Puná you said, God forgive me if it is a dance. What do you say if he only comes to eat?", { mood: 'neutral' }]],
  // NIGHT WATCH: walk the posts in any order. One short talk each; the player may simply stand beside a man and say nothing.
  post_candia: [
    ['candia', "Two guns. One I trust.", { mood: 'neutral' }],
    ['pizarro', "Which?", { mood: 'neutral' }],
    ['candia', "I'd rather not say in front of it.", { mood: 'smirk' }],
  ],
  // Version two of the beasts: smaller. OPTIONAL.
  candia_beasts: [
    ['candia', "You know that story I tell, about the lions at Tumbes. How they lay down when they saw the cross.", { mood: 'neutral' }],
    ['candia', "They were on ropes. They had just been fed. I was so frightened I held the cross up in front of my eyes.", { mood: 'closed' }],
  ],
  post_horse: [
    ['jinete', "I've tied rags in his bells. He keeps looking at me as if I had forgotten something.", { mood: 'neutral' }],
    ['pizarro', "Take them out at noon.", { mood: 'stern' }],
  ],
  post_young: [
    ['page', "Is it true they can't be killed, the ones in the gold? Somebody said it.", { mood: 'fear' }],
    ['pizarro', "What do you think?", { mood: 'neutral' }],
    ['page', "I think somebody over there is asking the same about us.", { mood: 'neutral' }],
  ],
  // A man singing under his breath, a real and very old ballad. Let him finish the two lines.
  post_song: [
    ['ballestero', "Media noche era por filo, los gallos querían cantar...", { mood: 'sorrow' }],
    ['pizarro', "There are no cocks here.", { mood: 'closed' }],
    ['ballestero', "No, sir. I noticed that.", { mood: 'neutral' }],
  ],
  // Juan. The gentlest of the brothers. OPTIONAL.
  post_juan: [
    ['juan', "If he were our king, and they were us. Have you thought about that?", { mood: 'sorrow' }],
    ['pizarro', "Yes.", { mood: 'closed' }],
    ['juan', "And?", { mood: 'neutral' }],
    ['pizarro', "And I still have the horses where they are.", { mood: 'closed' }],
  ],
  // Xerez, the secretary, writing by a brazier. OPTIONAL. In Seville in 1534 he printed the comparison: the Romans came in the same numbers or nearly,
  // over known ground, and were paid. Here he only has the draft.
  post_xerez: [
    ['Xerez', "I have been comparing us with the Romans. They were never so few. Also, they were paid.", { mood: 'neutral' }],
    ['pizarro', "Don't read that to the men.", { mood: 'closed' }],
  ],
  // CONFESSION. A storeroom with one candle; the friar on an upturned jar, face turned away, as is done. Play the sacrament straight.
  // Seal and form matter: this is what a confession looks like. It is the measure for everything said in the dark between chapters.
  confess_open: [
    ['pizarro', "Ave María purísima.", { mood: 'closed' }],
    ['valverde', "Sin pecado concebida.", { mood: 'closed' }],
  ],
  caja_confess__almagro: [
    ['pizarro', "I swore to my partner I would ask for him what I asked for myself. I asked for myself.", { mood: 'closed' }],
    ['valverde', "Have you told him?", { mood: 'neutral' }],
    ['pizarro', "He can't read either.", { mood: 'closed' }],
    ['valverde', "That was not what I asked.", { mood: 'stern' }],
  ],
  caja_confess__chiefs: [
    ['pizarro', "There were men on Puná, and on the Chira. I was not sure of them. I burned some of them unsure.", { mood: 'sorrow' }],
    ['valverde', "And now you are sure?", { mood: 'neutral' }],
    ['pizarro', "No. Now it is done.", { mood: 'closed' }],
  ],
  caja_confess__tomorrow: [
    ['pizarro', "I am going to ask a man to supper tomorrow, and I have sixty horses behind the doors.", { mood: 'closed' }],
    ['valverde', "You can't confess what you have not done.", { mood: 'stern' }],
    ['pizarro', "Then when?", { mood: 'pain' }],
    ['valverde', "After. If there is one. Tell me the rest.", { mood: 'closed' }],
  ],
  // Genuine form. Low, quick, unornamented. Valverde's hand raised; the candle; the player kneeling (hold to remain).
  absolution: [
    ['valverde', "Ego te absolvo a peccatis tuis, in nomine Patris, et Filii, et Spiritus Sancti.", { mood: 'closed' }],
    ['pizarro', "Amen.", { mood: 'closed' }],
  ],
  // Afterward, both standing. Valverde's want, said once. He is young to be this severe.
  valverde_asks: [
    ['valverde', "Let me speak to him first. Before any of it. I crossed the sea to say it to one of them who might answer.", { mood: 'fear' }],
    ['pizarro', "And if he does answer?", { mood: 'neutral' }],
    ['valverde', "Then you will have your supper, and I shall have been of some use.", { mood: 'neutral' }],
  ],
  // CHOOSE THE POSTS with the captains (plan table drawn in spilled flour). After the placements:
  posts_done: [
    ['hernando', "And the signal?", { mood: 'stern' }],
    ['pizarro', "Candia's gun. And the Apostle's name.", { mood: 'closed' }],
  ],
  // MASS before light. Breath smoking. The friar's Latin and a hundred low voices. Ps. 73 (74):22.
  mass: [
    ['valverde', "Exsurge, Domine, et judica causam tuam.", { mood: 'closed' }],
  ],
  // PIZARRO TO THE MEN, walking along the hall in front of them, not loud. (Xerez: make fortresses of your hearts, for you have no others.)
  caja_speech__god: [
    ['pizarro', "We have no walls here. You will have to do with what is inside you. God has been in worse places.", { mood: 'stern' }],
    ['pizarro', "Stay by the man next to you.", { mood: 'stern' }],
  ],
  caja_speech__plain: [
    ['pizarro', "You are frightened. So am I. It makes no difference to the plan.", { mood: 'closed' }],
    ['pizarro', "Nobody moves until the gun. Nobody is to touch the Inca. Nobody.", { mood: 'stern' }],
  ],
  // THE WAIT. Sun crawling over an empty, colossal square. Time compressed. Messages come and go; he has pitched tents half a mile off.
  wait_noon: [
    ['rodelero', "Maybe he isn't coming.", { mood: 'fear' }],
    ['rodelero', "Maybe he's coming.", { mood: 'fear' }],
  ],
  // The attested shame, treated kindly. A dark patch on the floor; a boy staring ahead. Player may stand in front of him so no one sees. OPTIONAL.
  wait_boy: [
    ['page', "I didn't know I'd done it.", { mood: 'fear' }],
    ['pizarro', "Half the hall has. Stand in the sun by the door a minute. Then come back.", { mood: 'neutral' }],
  ],
  // ATTESTED TWIST (Cieza). His people are afraid of the animals: would the Christians tie up horses and dogs, and keep out of sight when he comes?
  // It is a courtesy asked on behalf of frightened people. In the hall it is heard as the hand of God.
  wait_hide: [
    ['martinillo', "He asks a kindness. His people are frightened of the horses. Could you tie them, and stay indoors until he has sat down?", { mood: 'neutral' }],
    ['hernando', "He asks us to hide.", { mood: 'neutral' }],
    ['valverde', "Then it is given. Who else could have put that in his mouth?", { mood: 'joy' }],
    ['pizarro', "Tell him yes.", { mood: 'closed' }],
  ],
  // He has halted. Says he will sleep out there and come in the morning. If he comes in the morning, sixty horses will have stood all night.
  // KEY PLANT, attested by Hernando Pizarro: he sent to say he would not sup until the Inca came. Pays off in lima.
  wait_message: [
    ['hernando', "He is pitching tents. He says tomorrow.", { mood: 'stern' }],
    ['pizarro', "Send to him. Say the table is laid. Say I won't eat until he comes.", { mood: 'closed' }],
    ['hernando', "Is that true?", { mood: 'neutral' }],
    ['pizarro', "I haven't eaten since yesterday.", { mood: 'closed' }],
  ],
  // AWE. Singing, far off, in thousands. NOBODY SPEAKS until the litter has stopped. Sweepers in checked tunics picking up straws; dancers;
  // gold plates throwing discs of sun along the walls; macaw plumes; nobles in blue under the poles. The square fills like a lock. Silence falls in a wave.
  empty_square: [
    ['atahualpa', "I asked for the house of the serpent.", { mood: 'neutral' }],
    ['inca_noble', "They are in it, lord. They are in all of them.", { mood: 'fear' }],
    ['atahualpa', "Then there is nowhere for me to lodge.", { mood: 'neutral' }],   // his own town. After Betanzos.
  ],
  // THE BOOK. Valverde walks out across all that ground with a cross and a breviary, Martinillo behind. Camera: their two backs, one litter.
  // Three texts at once: Spanish, what the boy makes of it, and the answer. Give the boy's terror room. (Order after Trujillo, Betanzos, Mena.)
  book_1: [
    ['valverde', "I am a priest of God. I teach Christians the things of God, and I have come to teach you.", { mood: 'stern' }],
    ['martinillo', "He says he is the son of his god. He teaches. He has come to you.", { mood: 'fear' }],
    ['atahualpa', "I too am a son of the Sun.", { mood: 'neutral' }],
    ['Crowd', "So it is, lord.", { mood: 'neutral' }],
  ],
  book_2: [
    ['valverde', "There is one God, in three Persons, who made heaven and earth, and died for us on a cross.", { mood: 'stern' }],
    ['martinillo', "There is a god, one. And three. So, four. They made everything. He died.", { mood: 'fear' }],
    ['atahualpa', "Mine goes under the earth each night and is not dead. Who says this?", { mood: 'neutral' }],
    ['valverde', "God says it. It is written here.", { mood: 'stern' }],
    ['atahualpa', "Show me.", { mood: 'neutral' }],
  ],
  // He takes it shut, turns it over. Valverde reaches to help with the clasp; he strikes the arm away. Opens it himself. He LOOKS: turns leaves,
  // tilts it to the light, runs a fingertip over the lines as one reads a cord. He does NOT hold it to his ear. All the way round him no one breathes.
  book_3: [
    ['atahualpa', "Who made these?", { mood: 'neutral' }],
    ['martinillo', "He asks who made the marks.", { mood: 'fear' }],
    ['valverde', "...A man. A scribe. But the words are God's.", { mood: 'fear' }],
    ['atahualpa', "A man.", { mood: 'neutral' }],
  ],
  // He throws it, not in rage: as one returns a thing. It lands open, face down, five paces off. Then, over the friar's head, to the dark doorways:
  book_4: [
    ['atahualpa', "I know what you have taken, from the sea to here. I will not leave this place until it is all brought back.", { mood: 'stern' }],
  ],
  // Valverde runs. This is the worst moment of his life and he makes it everyone's. (Mena's words.)
  salid: [
    ['valverde', "¡Salid, salid, cristianos! ¡Venid a estos enemigos perros, que no quieren las cosas de Dios!", { mood: 'shout' }],
  ],
  // Inside the door. ONE BREATH. Player in quilted cotton, sword and leather shield. Dust in a slot of light. Then he says it, not loudly, and the gun goes.
  santiago: [
    ['pizarro', "Santiago.", { mood: 'closed' }],
  ],
  // THE LITTER. No dialogue while the player fights toward it. Bearers fall and others take their place, without a cry, over and over.
  // He sits above it perfectly still. When the player reaches the pole and looks up, he is looking down at him. Then a soldier's blade, from the side.
  hand: [
    ['pizarro', "Nobody wound him! On pain of death! Nobody!", { mood: 'shout' }],
  ],
  // The litter heeled over. The two men on the ground, faces a hand apart, noise gone. He looks at Pizarro's cut hand, which is still between them.
  hand_after: [
    ['atahualpa', "That is your own blood.", { mood: 'neutral' }],
  ],
  // NIGHT. Trumpets recalling the riders. The wall with its gap. Torches moving slowly over ground the player does not need to be shown.
  after: [
    ['hernando', "Half an hour. A little over. And your hand. That is all we lost.", { mood: 'neutral' }],
    ['juan', "There's a man dead by the wall. The black who carried for the crossbows.", { mood: 'sorrow' }],
    ['hernando', "I meant of us.", { mood: 'closed' }],
    ['juan', "So did I.", { mood: 'sorrow' }],
  ],
  // Valverde, looking for the book with a torch. It has been trodden on. OPTIONAL, recommended.
  valverde_book: [
    ['valverde', "He asked me a question.", { mood: 'sorrow' }],
    ['pizarro', "I heard.", { mood: 'closed' }],
    ['valverde', "Nobody had ever asked me that.", { mood: 'sorrow' }],
  ],
  // Last shot: the table, still laid. Two places.
  table: [
    ['pizarro', "Find him something dry to wear. Then bring him in. We said supper.", { mood: 'closed' }],
  ],
  echo__gallo_crab__sick: [['candia', "I keep thinking Molina would have liked this. He'd have been out there by now, asking them to repeat it.", { mood: 'sorrow' }]],
  echo__banos_cup__drink: [['soto', "I drank with him. I keep coming back to that.", { mood: 'closed' }]],
  echo__banos_cup__after: [['soto', "He drank first, so that I shouldn't be afraid.", { mood: 'closed' }]],
  echo__banos_cup__pour: [['soto', "I poured his drink on the ground, and he sent for another.", { mood: 'closed' }]],
  choices: {
    caja_confess: { id: 'caja_confess', prompt: "\"What weighs on you?\"", options: [
      { id: 'almagro', text: "The paper from Toledo", hint: "" },
      { id: 'chiefs', text: "The chiefs who were burned", hint: "" },
      { id: 'tomorrow', text: "Tomorrow", hint: "" } ] },
    caja_guns: { id: 'caja_guns', prompt: "Where does Candia go?", options: [
      { id: 'fort', text: "On the little fort", hint: "He can see everything. Everything can see him." },
      { id: 'hall', text: "In the mouth of the hall", hint: "Closer, and blind." } ] },
    caja_speech: { id: 'caja_speech', prompt: "They are all looking at you.", options: [
      { id: 'god', text: "Speak of God", hint: "" },
      { id: 'plain', text: "Speak plainly", hint: "" } ] },
  },
  caja_guns__fort: [['candia', "Up there, then.", { mood: 'smirk' }]],
  caja_guns__hall: [['candia', "I won't see him until he is as close as you are.", { mood: 'closed' }]],
  barks: {
    night: ["If we all stand up at once, they'll think we are more.", "Somebody should sleep. It can't be all of us awake.", "My mother lit a candle for me in Trujillo. I wonder if it's out.", "Hold his nose if he goes to neigh."],
    wait: ["What time is it?", "The same.", "Hear that? No."],
    storm: ["¡Santiago!", "To the litter!", "They won't put it down. Why don't they put it down?"],
    crowd: ["(No cries of challenge. Only the sound of very many people trying to go the same way.)"],
  },
  chronicle: {
    title: "Santiago!",
    happened: "Atahualpa entered the square at Cajamarca near sunset on 16 November 1532 with five or six thousand attendants. Fray Vicente de Valverde spoke to him through an interpreter and gave him a book; he threw it down. Guns, trumpets and horsemen broke from the halls. It lasted a little over half an hour. No Inca in the square is said to have raised a weapon. The bearers held up the litter until they were cut down and others took their places. Pizarro, pulling Atahualpa from it, was cut on the hand by one of his own men: the only Spanish wound recorded. Most accounts say no one on their side died. Estete says one did: a Black man, whom he does not name. The dead were counted at anything from two thousand to eight.",
    disputed: "Nearly every detail of the exchange: who interpreted, whether the book was a Bible or a breviary, what was said. That he held it to his ear is in no eyewitness; the silent book is first told by Gómara, who was never in Peru. Where Pizarro waited, how many guns there were, and whether the attendants carried hidden slings.",
    invented: "The talk at the posts, the confession, and the words lost in translation, though Betanzos heard from lords beside the litter that the message was badly garbled. That Pizarro hoped to coax him indoors is in Trujillo, the supper in Hernando Pizarro's letter, and the request that horses be tied and the Spaniards keep out of sight in Cieza. 'Three and one are four' is Garcilaso's, and late. The comparison with the Romans is the argument of Xerez's printed prologue; that he tried it on his captain is ours. The halls are drawn larger than they were.",
    sources: ["docs/research/03", "docs/research/12, sections 5-6", "Estete, c. 1535", "Cieza de León", "Xerez, 1534", "Mena, 1534", "Hernando Pizarro, letter of 1533", "Diego de Trujillo, 1571", "Pedro Pizarro, 1571", "Betanzos, 1550s", "MacCormack, 'Atahualpa y el libro', 1988", "docs/research/14_new_rome"],
    quote: { text: "make fortresses of their hearts, for that they had no others", by: "Pizarro to his men, as reported by Xerez" },
  },
};
