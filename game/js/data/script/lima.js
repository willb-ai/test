// IX. THE CROSS. The City of the Kings, Thursday 23 and Sunday 26 June 1541. White lime, orange trees, soft grey light, one red. SPOILERS THROUGHOUT.
// Verbs: an old man's small pleasures; then holding a door; then one gesture.
// Spine: he has been warned by everyone and believed no one, as he once was not warned. Then the voice he has been confessing to is given a face.
// Player cast: pizarro_1541 (black coat to the ankles, white hat, white deerskin shoes, a towel round his neck). He is sixty-three and quick on his feet.
// NEVER show a timer, a counter of enemies, or 'survive'. The chessboard from Cajamarca stands in the sala, mid-game, dusted, untouched for eight years.
export default {
  // ---------------------------------------------------------------- THURSDAY: ORANGES
  // The walled garden. He is up the ladder. A man he does not know stands at the gate in a cloak in June; under it, mail. Attested in outline by three writers.
  oranges: [
    ['rada', "Your Lordship doesn't know me.", { mood: 'closed' }],
    ['pizarro', "Juan de Rada. You've gone grey. They tell me you are buying armour to kill me with.", { mood: 'neutral' }],
    ['rada', "Everyone says your Lordship is collecting lances to kill us.", { mood: 'stern' }],
    ['pizarro', "I am not.", { mood: 'neutral' }],
    ['rada', "No. And I'm not either.", { mood: 'closed' }],
  ],
  // The player picks. They come away with a leaf on. Among the first grown in the country.
  lima_orange__give: [
    ['pizarro', "Here. These are the first. Mind, they're sharp.", { mood: 'neutral' }],
    ['rada', "...I kiss your Lordship's hands.", { mood: 'sorrow' }],
  ],
  lima_orange__ask: [
    ['pizarro', "What do your people need?", { mood: 'neutral' }],
    ['rada', "There are ten of us in one house, and one cloak. We take it in turns to go out.", { mood: 'anger' }],
    ['pizarro', "Somebody should have told me.", { mood: 'closed' }],
    ['rada', "It is your secretary who tells you things. Good day.", { mood: 'stern' }],
  ],
  // At the gate he turns. The one line that joins 1533 to 1541. Keep it small. His cause is Almagro, strangled in a Cusco prison; not this.
  oranges_gate: [
    ['rada', "I had charge of a prisoner of yours once. You told me to see that he lacked nothing.", { mood: 'closed' }],
    ['pizarro', "I remember.", { mood: 'closed' }],
    ['rada', "I think of it when people tell me I am safe.", { mood: 'neutral' }],
  ],

  // ---------------------------------------------------------------- SUNDAY
  // An hour before dawn. He rises in the dark by habit, dresses himself, goes barefoot down the gallery not to wake anyone. Bare feet on tile: REMEMBER THIS SHOT.
  dawn_page: [
    ['page', "They are saying in the town it's for today, sir. When you come out of Mass.", { mood: 'fear' }],
    ['pizarro', "Who is saying?", { mood: 'neutral' }],
    ['page', "Everyone.", { mood: 'fear' }],
    ['pizarro', "Then it can't be much of a secret. Go and eat something.", { mood: 'smirk' }],
  ],
  // An old woman sweeping before the gate. Apo Macho, 'old lord', is what they really called him. A huaca near Cusco had said it too, by report.
  old_woman: [
    ['commoner_f', "Apo Macho. Don't go out today.", { mood: 'neutral' }],
    ['pizarro', "You as well?", { mood: 'smirk' }],
    ['commoner_f', "We like you where you are. We know where you are.", { mood: 'neutral' }],
  ],
  // FRANCISCA, seven, her mother's eyes. In the garden with the chess king in her fist. Quispe Sisa (Doña Inés) was married off to a page of his in 1538.
  francisca_king: [
    ['Francisca', "Why can't I move them?", { mood: 'neutral' }],
    ['pizarro', "It isn't our turn.", { mood: 'neutral' }],
    ['Francisca', "Whose is it?", { mood: 'neutral' }],
    ['pizarro', "He went out. Put it back exactly where it was.", { mood: 'closed' }],
  ],
  // The Latin is real: it was granted with his arms in 1529, and he could not read it. That it is cut over this door is ours.
  francisca_walk: [
    ['Francisca', "The friar read me what it says over our door. Caesar's luck, and your work, and your money.", { mood: 'neutral' }],
    ['pizarro', "It was Almagro's money.", { mood: 'closed' }],
    ['Francisca', "My mother says my grandfather is dead but he still has a house.", { mood: 'neutral' }],
    ['pizarro', "That's so. I have met him.", { mood: 'neutral' }],
    ['Francisca', "Will you still have a house?", { mood: 'neutral' }],
    ['pizarro', "This one. Hold the basket up.", { mood: 'smirk' }],
  ],
  // BOWLS under the wall, with a miller and a sailor. Nobody may hand him the ball. The player just plays: no score, no stakes, good sound. OPTIONAL talk.
  bowls: [
    ['sailor', "Shall I fetch it for you, my lord?", { mood: 'neutral' }],
    ['pizarro', "Leave it. If I can't pick it up I shouldn't be throwing it.", { mood: 'smirk' }],
  ],
  // A petitioner at the edge of the game. He always says no first. (Pedro Pizarro: 'I do not wish to.' A few steps on: 'Take it.')
  petition: [
    ['settler', "The mill at the bend, my lord. If it isn't promised.", { mood: 'fear' }],
    ['pizarro', "No. I don't wish to.", { mood: 'stern' }],
    ['settler', "...My lord.", { mood: 'sorrow' }],
    ['pizarro', "Is the mill at the bend promised to anyone? Then take it. Don't thank me, I'm playing.", { mood: 'neutral' }],
  ],
  // OPTIONAL. Almagro. At the niche with the two cups from Cusco. Did he know in time? He told the boy his father was safe. Martín de Alcántara, his half-brother.
  almagro_grave: [
    ['Martín de Alcántara', "You never talk about Diego.", { mood: 'neutral' }],
    ['pizarro', "Hernando wrote to me that it was done. I was at Jauja. I had told the boy his father would come to no harm.", { mood: 'closed' }],
    ['Martín de Alcántara', "Did you know?", { mood: 'neutral' }],
    ['pizarro', "I rode slowly.", { mood: 'pain' }],
  ],
  // MASS at home. The priest who has come to say it will not look at him. (He had been sent to see whether he was really ill.) The player kneels, and stays.
  mass_home: [
    ['friar', "Domine, non sum dignus, ut intres sub tectum meum.", { mood: 'fear' }],
  ],
  // After Mass, before noon. Twenty guests, cloaks and swords, a table being laid. The judge holds up his rod.
  judge: [
    ['Velázquez', "Your Lordship may be easy. While I have this in my hand, nobody in this city will dare.", { mood: 'smirk' }],
    ['pizarro', "Then don't put it down.", { mood: 'smirk' }],
  ],
  // The two reports were written down later. Here they circulate by word of mouth.
  // Neither man was a witness to the siege. Leave the rider a question.
  white_horse: [
    ["The cook's man", "A white horse. The men who held the fortress at Cusco said one came through the gate first.", { mood: 'neutral' }],
    ['pizarro', "Santiago?", { mood: 'neutral' }],
    ["The cook's man", "They spoke of the horse, sir.", { mood: 'neutral' }],
    ['pizarro', "Five years ago now. My cousin Pedro saw the church roof catch. The fire went out of itself. A miracle.", { mood: 'neutral' }],
    ["The cook's man", "I heard Black men kept it from catching. Up on the thatch, with the arrows coming in.", { mood: 'neutral' }],
    ["The cook's man", "Did Pedro see them?", { mood: 'neutral' }],
  ],
  // Leave the player alone in the sala for as long as he wants. Flies. A knife on a plate. The board. Through the window, an empty white square. Then, far off:
  square_cry: [
    ['(from the square)', "¡Viva el Rey! ¡Mueran tiranos!", { mood: 'shout' }],
  ],
  // Footsteps, many, across three hundred paces of open ground. People come to their doors to watch. Someone below says, not loudly: they are going to kill the Marquis.
  page_cry: [
    ['page', "Arm, arm! The men of Chile are coming to kill the Marquis, my master!", { mood: 'fear' }],   // after Cieza, tr. Markham
  ],
  // THE ROUT. Guests over the balcony, under beds. The judge goes out of the window with the rod between his teeth, to have both hands for the ledge.
  the_door: [
    ['pizarro', "Chaves. Shut that door and hold it. They can't do it in under an hour.", { mood: 'stern' }],
    ['Francisco de Chaves', "Let me speak to them.", { mood: 'fear' }],
  ],
  // He opens it. Voices, reasonable, for about a breath.
  // ARMING. Player buckles the cuirass: the straps slip; there is not time; half of it hangs. Alcántara at his side, the two pages, a handful. Old sword.
  arming: [
    ['Martín de Alcántara', "Leave the straps.", { mood: 'fear' }],
    ['pizarro', "How many are we?", { mood: 'neutral' }],
    ['Martín de Alcántara', "You, me. The boys. A man of Chaves's. The cook's man, with the spit.", { mood: 'neutral' }],   // the unnamed Black man Gómara counts among the dead. Give him a face, and let him stand
    ['pizarro', "We have been fewer.", { mood: 'closed' }],
  ],
  // THE LINE. The inner doorway. Player lowers the sword; its point scores the lime floor, wall to wall, once, as he takes his stand. Nobody remarks on it.
  // The same overhead camera as gallo. Then eight or nine of them on the stair, and only room for two.
  threshold: [
    ['pizarro', "¡A ellos, hermano; que nosotros bastamos para estos traidores!", { mood: 'shout' }],   // Gómara's version, kept in Spanish
  ],
  // THE FIGHT. Parry, breath, parry. Sparse lines only. Alcántara falls calling his brother's name: KEY PLANT, heard again in 'who_called'.
  alcantara_falls: [
    ['Martín de Alcántara', "Francisco!", { mood: 'pain' }],
  ],
  fight_rada: [
    ['rada', "Are we to be here all day? Get him out of that door!", { mood: 'anger' }],
  ],
  // Rada pushes Narváez onto the blade; while the sword is in him the rest come in over the line. A thrust in the throat. NO MUSIC from here on.
  // He goes down by stages; the player still has him, slower, slower. Camera comes down with him to the floor. Nobody in the room answers. (Gómara: no one said 'God forgive you'.)
  cry: [
    ['pizarro', "Confession. For the love of God. Confession.", { mood: 'pain' }],
  ],

  // ================================================================ THE REVEAL
  // Everything stops: dust in the light, a drop leaving a blade, faces like painted ones. White. One breath, uneven: the sound that has been under every interlude.
  // First line is word for word the first thing the Voice ever said. Same distance from the ear.
  reveal_voice: [
    ['voice', "I am here.", { mood: 'neutral' }],
    ['pizarro', "Father. Bless me, Father...", { mood: 'pain' }],
    ['voice', "You have told me. From the island.", { mood: 'neutral' }],
    ['pizarro', "Then say the words.", { mood: 'pain' }],
    ['voice', "Look at me.", { mood: 'neutral' }],
  ],
  // Camera on the tiles. Bare feet come across them between the standing men. Plain native cloth: the dry clothes he was found on the first night. On his back a small
  // load tied in a square of cloth, as anyone carried who came before the Inca. The mantle is not tied under the chin; the torn ear shows, and a mark round the neck.
  // He sits down on the floor. He has never in his life sat lower than another man. He looks at Pizarro's FACE. Hold as long as the eyes in 'banos'. Then:
  reveal_name: [
    ['pizarro', "You.", { mood: 'fear' }],
    ['atahualpa_captive', "You gave me a name, at the end. No one has used it since. I should like to hear it.", { mood: 'neutral' }],
    ['pizarro', "...Francisco.", { mood: 'sorrow' }],
    ['atahualpa_captive', "Yes, Francisco.", { mood: 'neutral' }],
  ],
  // He is not accusing. He is a guest. What he carries is never opened.
  reveal_why: [
    ['pizarro', "Have you come to watch?", { mood: 'fear' }],
    ['atahualpa_captive', "When a new lord sat down, old men came and told him about the one before. You sat down after me. I wanted to hear how it went.", { mood: 'neutral' }],
    ['pizarro', "You were there for most of it.", { mood: 'pain' }],
    ['atahualpa_captive', "For some. You sent to say you would not eat until I came. I thought that was well said. I have remembered it.", { mood: 'neutral' }],
  ],
  // Theology exact: orders are needed to absolve; he was baptised, and lived a few minutes after. Perfect contrition is sorrow for love of God, not fear of punishment.
  reveal_absolve: [
    ['pizarro', "Then absolve me.", { mood: 'pain' }],
    ['atahualpa_captive', "I can't. They gave me the water, not the other thing. I was a Christian for as long as it takes to twist a cord.", { mood: 'neutral' }],
    ['pizarro', "Did it hold?", { mood: 'fear' }],
    ['atahualpa_captive', "I said yes to it because I was afraid of the fire. You know that. You were watching me from a long way off.", { mood: 'neutral' }],
    ['atahualpa_captive', "I would try to do better than I did.", { mood: 'neutral' }],
  ],
  // GHOST, CONSCIENCE OR GRACE. Three readings, none closed. Alcántara's cry is the natural one.
  who_called: [
    ['pizarro', "Are you him? Or is it only my own head?", { mood: 'fear' }],
    ['atahualpa_captive', "You have asked me that at supper for eight years.", { mood: 'smirk' }],
    ['atahualpa_captive', "I heard someone call out 'Francisco.' I came. It may have been meant for you.", { mood: 'neutral' }],
  ],
  // THE THIRD PIECE. (Andean confession: two pieces, something is hidden; three, it is whole.) The choice is which thing he says; he says it in his own words.
  third_piece: [
    ['atahualpa_captive', "There was one you were keeping.", { mood: 'neutral' }],
  ],
  lima_piece__cord: [
    ['pizarro', "There was no army. I think I knew. I signed it so that it would be over.", { mood: 'sorrow' }],
    ['atahualpa_captive', "Yes. I did that too. A hill, a brother. I wanted it to be quiet.", { mood: 'sorrow' }],
  ],
  lima_piece__diego: [
    ['pizarro', "We broke one Host in three. I ate my piece, and then, year by year, I ate his.", { mood: 'sorrow' }],
    ['atahualpa_captive', "I had a brother. I know how it tastes.", { mood: 'sorrow' }],
  ],
  lima_piece__hand: [
    ['pizarro', "The hand. It was the one good thing I did there, and I was ashamed of it. I told everyone I needed you alive.", { mood: 'sorrow' }],
    ['atahualpa_captive', "I know. I saw your face. I was the only one looking at it.", { mood: 'neutral' }],
  ],
  // All three meet here. He is no longer talking to Atahualpa, and Atahualpa sees that, and looks down, as others used to before him.
  contrition: [
    ['pizarro', "I'm sorry. Not for the fire. I am... It was You. All of them. It was You each time.", { mood: 'sorrow' }],
    ['atahualpa_captive', "That is three pieces.", { mood: 'neutral' }],   // not absolution: only what a good confession looks like. What is done with it is not his to say
  ],
  // He gets up, lifts his load, and on the way passes the board. He moves one piece; we hear it; we do not see which.
  the_move: [
    ['atahualpa_captive', "There. I have thought about it. It is your turn.", { mood: 'neutral' }],
    ['pizarro', "I can't get up.", { mood: 'pain' }],
    ['atahualpa_captive', "No. You drew a line once, and people had to step across it. Draw the other one.", { mood: 'neutral' }],
  ],
  // Optional, if the player waits before drawing. Otherwise never heard.
  morning: [
    ['pizarro', "Will it be morning?", { mood: 'fear' }],
    ['atahualpa_captive', "I always said so. I never knew. They went to sleep.", { mood: 'neutral' }],
  ],
  // ---------------------------------------------------------------- LAST INPUT
  // He is gone; do not show him going. The room's noise comes back, very far away. Overhead camera. On the lime floor, the line scored at the threshold, level, just
  // beside his hand. The player draws ONE downward stroke across it with a finger. It makes a Cross. The player lowers his face to it. Hold.
  // (Zárate: he made a cross on the ground and kissed it. In his own blood is a later addition: the finger leaves only a mark in white dust. Any red is already there.)
  // Then BLACK. Three seconds. One word. Cast it so that nobody can say whose voice it is: his brother's, Atahualpa's, or Another's. No plate. Then silence, and the title.
  last_word: [
    ['voice', "Francisco.", { mood: 'neutral' }],
  ],

  // ---------------------------------------------------------------- SMALL ECHOES for the morning (place any two or three; never all)
  echo__gallo_verse__laugh: [['sailor', "There's a song they used to sing about your Lordship. With a butcher in it. I wouldn't like to say the words.", { mood: 'smirk' }], ['pizarro', "I know them. The third line's weak.", { mood: 'smirk' }]],
  echo__gallo_verse__own: [['sailor', "They used to sing a song about your Lordship. With a butcher in it.", { mood: 'fear' }], ['pizarro', "They were hungry.", { mood: 'closed' }]],
  echo__gallo_verse__silence: [['sailor', "They used to sing a song about your Lordship.", { mood: 'fear' }], ['pizarro', "Yes. I never said anything. I should have.", { mood: 'closed' }]],
  echo__cusco_maize__take: [['Francisca', "I planted your gold one. It hasn't come up.", { mood: 'neutral' }], ['pizarro', "You have to water the row next to it.", { mood: 'neutral' }]],
  echo__cusco_maize__leave: [['Francisca', "My mother says there was a field of gold maize, and you only looked.", { mood: 'neutral' }], ['pizarro', "Once.", { mood: 'closed' }]],
  echo__resc_nail__admit: [['page', "Shall I read you the letter, sir?", { mood: 'neutral' }], ['pizarro', "Let me see your face while you do it.", { mood: 'smirk' }]],
  echo__resc_nail__pretend: [['page', "There is a letter, sir. Will you read it yourself?", { mood: 'neutral' }], ['pizarro', "Leave it there. I'll look at it.", { mood: 'closed' }]],
  echo__vilca_partner__sorry: [['Martín de Alcántara', "Diego told me you said sorry to him once, on a horse. He said he hadn't known what to do with it.", { mood: 'smirk' }]],
  echo__resc_melt__send: [['Martín de Alcántara', "You remember that fountain you sent the King? They say he had it melted at Seville.", { mood: 'neutral' }]],
  echo__resc_melt__burn: [['page', "There's an old smith at the gate. He has brought you a little man with a jar. It's only clay. I think he's yawning.", { mood: 'neutral' }]],
  choices: {
    lima_orange: { id: 'lima_orange', prompt: "He has come to your garden in mail. He has not eaten today.", options: [
      { id: 'give', text: "Pick him some oranges", hint: "" },
      { id: 'ask', text: "Ask what his people need", hint: "" } ] },   // after 'ask', he still picks them: attested. Play the picking without the 'give' lines
    lima_piece: { id: 'lima_piece', prompt: "There was one you were keeping.", options: [
      { id: 'cord', text: "The paper in July", hint: "" },
      { id: 'diego', text: "Diego", hint: "" },
      { id: 'hand', text: "The hand", hint: "" } ] },
  },
  barks: {
    house: ["The Marquis is up. He's been up since I was asleep.", "He threw the fur on the chair again. The one Cortés sent.", "More water for the oranges."],
    town: ["They share a cloak, those Chile men. I've seen it go by on four different people.", "Three ropes on the gibbet this morning. Somebody has stretched them toward the houses.", "He walked to the mill with one boy. No sword."],
    crowd: ["Oh, they're going to kill the Marquis. Or Picado.", "Someone should shut the gate.", "Someone should tell him."],
    attackers: ["Lances! Bring lances!", "He's an old man! What's keeping you?", "Mind the step."],
    pizarro_fight: ["Close up.", "Breathe.", "Next to me, boy. Not in front."],
  },
  chronicle: {
    title: "The Cross",
    happened: "On Sunday 26 June 1541, warned by nearly everyone, Francisco Pizarro heard Mass at home. About midday the men of Chile crossed the open square shouting. The door that should have held them was opened. With his half-brother Martín de Alcántara, two pages and a few others he defended an inner doorway, his cuirass half laced, until Juan de Rada pushed one of his own men onto his sword. Wounded in the throat, he called for confession, made a cross, kissed it, and died. Juan de Barbarán and his wife buried him in haste and paid for the candles.",
    disputed: "The hour, the number of attackers, and the manner of the cross: Pedro Pizarro has him make it with his hand, Zárate on the floor. That he traced it in his own blood is a later embellishment. Whether he knew in time of Almagro's execution. For most of a century the city showed visitors a mummy as his; it was someone else. A skull in a lead box, found in 1977, is now generally accepted. Of the siege of Cusco in 1536, Pedro Pizarro wrote that he saw the church fire go out of itself. Titu Cusi credited Black men defending the roof under fire. He also recorded a story of a white horse first into the fortress. Later devotion named the rider Santiago.",
    invented: "The old woman, the chessboard, the exchange with the cook’s man, the child's questions, the line on the floor, the inscription over the door, though its words are those granted with his arms. The conversation in the dark is ours.",
    sources: ["docs/research/06", "docs/research/05, siege of Cusco", "Titu Cusi Yupanqui, 1570", "docs/research/04, sections 1, 10", "docs/research/10, section 7", "docs/research/11, section 2", "docs/research/12, section 7", "Cieza de León, Guerra de Chupas", "Zárate, 1555", "Gómara, 1552", "Pedro Pizarro, 1571", "docs/research/14_new_rome"],
    quote: { text: "Dios también cansará de sufriros y vendrán otros que os midan como medistes", by: "An Andean noblewoman to fray Domingo de Santo Tomás, in Cieza de León. God will tire of suffering you too, and others will come who will measure you as you measured." },
  },
};
