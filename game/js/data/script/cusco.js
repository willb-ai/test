// VIII. THE NAVEL OF THE WORLD. Cusco, 14-15 November 1533 and the weeks after. Gold and black stone. Verbs: wonder; rooftops and hush.
// Spine: he has won the city and finds it is fully occupied, mostly by the dead. Two men think they are using each other. One is twenty.
// Everyone here is courteous. The level grows quieter as it grows grander; its last shot is one man in a hall.
export default {
  // Morning after the stake. Mist on the slope. A young man in a yellow mantle walks out of it with three or four others, mud to the knee, no litter.
  // Held shot and his name. He has been hiding from the men of Quito for a year. He looks at the Spaniards as at a river he has been told he can cross.
  manco_meets: [
    ['manco', "I am Manco, son of Huayna Capac. The people who did this to your friends did it to my family first.", { mood: 'neutral' }],
    ['manco', "They tell me you burned one of them yesterday. I came when I heard.", { mood: 'neutral' }],
  ],
  // Riding together. He is walking; he refuses a horse, then asks a great many questions about it.
  manco_walk: [
    ['manco', "You have come to put the men of Quito out of my city.", { mood: 'neutral' }],
    ['pizarro', "Yes.", { mood: 'neutral' }],
    ['manco', "And then you will go home, with your gold.", { mood: 'neutral' }],
  ],
  cusco_home__yes: [
    ['pizarro', "When you are settled.", { mood: 'closed' }],
    ['manco', "Good. That is what I have been telling them.", { mood: 'neutral' }],
  ],
  cusco_home__no: [
    ['pizarro', "No.", { mood: 'closed' }],
    ['manco', "...Martinillo. Did you say it properly?", { mood: 'neutral' }],
    ['martinillo', "Yes, lord.", { mood: 'closed' }],
    ['manco', "Then I didn't hear it. Ask me to hear it again when I am Inca.", { mood: 'smirk' }],
  ],
  cusco_home__silence: [
    ['manco', "He didn't answer.", { mood: 'neutral' }],
    ['martinillo', "No, lord.", { mood: 'closed' }],
    ['manco', "That's all right. Neither did I, when they asked me about you.", { mood: 'smirk' }],
  ],
  // AWE. SUNRISE over the city from Carmenca. Thatch smoking, stone channels silver down every street, one band of gold on one dark wall taking light.
  // NO ONE SPEAKS for ten seconds. Then one man does, and only this:
  sunrise: [['juan', "People live there.", { mood: 'neutral' }]],
  // THE ENTRY, no resistance. Crowds on every wall and hill, silent, then not. A street one horse wide each side of running water.
  entry: [
    ['soto', "I thought I should feel something else.", { mood: 'neutral' }],
    ['pizarro', "What did you think?", { mood: 'neutral' }],
    ['soto', "That it would stop.", { mood: 'closed' }],
  ],
  // THE GREAT WALL above the city. OPTIONAL. Pedro Sancho did write it, in 1534: neither the bridge of Segovia nor anything Hercules or the Romans built.
  // Pizarro's father was called, among other things, the Roman. Why is disputed. He was not a man this son could ask.
  sancho_walls: [
    ['Pedro Sancho', "I have written that nothing the Romans built is so worth seeing.", { mood: 'neutral' }],
    ['pizarro', "They called my father the Roman. He never said why. Not to me.", { mood: 'closed' }],
  ],
  // CORICANCHA. Walls that fit without mortar; along them, at a man's height, rows of small square holes. Player puts a finger in one. He has done this before.
  nail_holes: [
    ['priest_sun', "There were seven hundred. Three of yours took them off with copper bars. We were asked to hold the ladder.", { mood: 'neutral' }],
    ['pizarro', "I have seen the plates.", { mood: 'closed' }],
    ['priest_sun', "Are they well?", { mood: 'neutral' }],
  ],
  // THE SUN. A slot, a dark room, a covered shape on a bench. The player is stopped at the sill by an old man's flat hand.
  sun_room: [
    ['priest_sun', "He is asleep. He has a long way to go.", { mood: 'neutral' }],
    ['valverde', "You keep the sun in a room.", { mood: 'stern' }],
    ['priest_sun', "You keep your god in a box with a little door. I was shown it. I took my sandals off.", { mood: 'neutral' }],
  ],
  // THE GARDEN. Maize of gold, planted so firmly that no wind uproots it. Moonlight; rooftop approach. A real moth on a gold leaf. Eyewitness Pedro Pizarro
  // saw maize only; the llamas and shepherds are Cieza's. A gardener is watering it.
  garden: [
    ['commoner_m', "Mind the row.", { mood: 'neutral' }],
    ['pizarro', "It's metal.", { mood: 'neutral' }],
    ['commoner_m', "Yes. I do this row first. Then the other one, outside. That way they both come up.", { mood: 'neutral' }],
  ],
  cusco_maize__take: [['commoner_m', "That one was nearly ready.", { mood: 'closed' }]],
  cusco_maize__leave: [['commoner_m', "Somebody else will. But it was nice of you.", { mood: 'neutral' }]],
  // DAUNTING. NOON IN HAUKAYPATA. Pale sand; two facing lines of seated figures, robed, masked, parasols over them, each with his attendants. All face
  // the player. It takes him a while to notice none of them breathes. Food burns; a man cries out; the whole square sits and DOES NOT COUGH. Player must stop.
  mummies_hush: [
    ['Keeper of Huayna Capac', "Lower your voice. They are at dinner.", { mood: 'stern' }],
  ],
  // THE EMBASSY TO A DEAD MAN. Attested, and it happened to young Pedro Pizarro: one of Manco's captains wants to marry a woman in a dead king's household,
  // and somebody must go and ask him. The page is sent and comes back unable to report. So the Governor goes himself. Play it with perfect gravity.
  dead_errand: [
    ['page', "I thought I was going to see a man, sir. They took me to a bundle, with a lady one side of it and a gentleman the other.", { mood: 'fear' }],
    ['page', "I asked him. I didn't know where to look.", { mood: 'fear' }],
    ['pizarro', "What did he say?", { mood: 'neutral' }],
    ['page', "He wanted to know why you hadn't come.", { mood: 'neutral' }],
  ],
  // HUAYNA CAPAC, father of Huascar, Atahualpa, Manco, Quispe Sisa. His keeper speaks with his voice, looking at no one, without any change of tone.
  // Whole, robed, 'lacking only the tip of the nose'. Two cups: one is put in the player's hand; the other is emptied for him into the drained stone.
  huayna_capac: [
    ['Keeper of Huayna Capac', "He says, she may marry. He says, sit. You have come a long way to ask for something small.", { mood: 'neutral' }],
    ['Keeper of Huayna Capac', "He says, which of my sons are you with now?", { mood: 'neutral' }],
    ['pizarro', "Manco.", { mood: 'closed' }],
    ['Keeper of Huayna Capac', "He says, and the one from Quito?", { mood: 'neutral' }],
  ],
  cusco_dead__tell: [
    ['pizarro', "I killed him.", { mood: 'closed' }],
    ['Keeper of Huayna Capac', "He says, drink. It is rude to say that with a full cup.", { mood: 'neutral' }],
  ],
  cusco_dead__pious: [
    ['pizarro', "He died a Christian.", { mood: 'closed' }],
    ['Keeper of Huayna Capac', "He says, where have you put him? He should be sitting there.", { mood: 'sorrow' }],   // the empty place in the line
  ],
  // THE THIRD NAME (Sarmiento). He tells it himself, through her or him, as one tells an old joke. It is the whole civil war. And the covered box (Pachacuti
  // Yamqui, c. 1613) as what people said afterward. Player may leave at any time; if he does, the keeper goes on telling it to the bundle.
  huayna_story: [
    ['Keeper of Huayna Capac', "He says, when I was ill they opened a llama to see who should follow me. My eldest: no. They opened another. Huascar: no.", { mood: 'neutral' }],
    ['Keeper of Huayna Capac', "They came back to ask me for a third name, and I had died.", { mood: 'neutral' }],
    ['pizarro', "So nobody knew.", { mood: 'neutral' }],
    ['Keeper of Huayna Capac', "One man knew. He took Huascar the crown, and left that part out.", { mood: 'neutral' }],
  ],
  huayna_box: [
    ['pizarro', "What did you die of?", { mood: 'neutral' }],
    ['Keeper of Huayna Capac', "They say a man in a black cloak brought me a box, and I opened it, and it was full of moths.", { mood: 'neutral' }],
    ['Keeper of Huayna Capac', "He says, it was spots. But he likes how they tell it.", { mood: 'smirk' }],
  ],
  // THE SECOND SET OF BOOKS. A khipu keeper from Jauja with a great coil over his shoulder. He has walked here behind the army, knotting. (Cieza met the lord
  // who kept these, and was astounded.) If the player held the cord in the sierra, this one answers it: the place left empty has been used.
  khipu_jauja: [
    ['Khipu keeper', "Maize. Llamas. Cloth. Eight hundred and thirty-seven porters, of whom one hundred and two did not come back. This is since Jauja.", { mood: 'neutral' }],
    ['Khipu keeper', "Here is the place for the dead. When you came up the mountain it was empty.", { mood: 'neutral' }],
    ['pizarro', "Who is this for?", { mood: 'closed' }],
    ['Khipu keeper', "For when it is settled.", { mood: 'neutral' }],
    ['pizarro', "And if it isn't?", { mood: 'neutral' }],
    ['Khipu keeper', "It is only string. It keeps.", { mood: 'neutral' }],
  ],
  // FELIPILLO, leaving with Almagro's people for good. He has new boots. His last scene; he will be killed in Chile. Martinillo stands a little way off.
  felipillo_goes: [
    ['felipillo', "I never told you what Tumala said, when you let him go.", { mood: 'neutral' }],
    ['pizarro', "He thanked me.", { mood: 'neutral' }],
    ['felipillo', "He said you had never met anyone here. Only me.", { mood: 'closed' }],
    ['pizarro', "Why tell me now?", { mood: 'stern' }],
    ['felipillo', "I wanted there to be one thing I had said exactly.", { mood: 'sorrow' }],
  ],
  // ROOFTOPS. Night. Stealth, not fighting: the plaza guards are Cañari, the wanderers are his own men with crowbars. Player follows a lantern to a storehouse of
  // dried birds (Sancho saw it: they were kept for the feathers). Candia is sitting in there, in the dark. The truth of the beasts, last version.
  candia_birds: [
    ['candia', "I came in for silver. It's birds. Look. Thousands.", { mood: 'sorrow' }],
    ['candia', "You remember the lions at Tumbes? There was a cat on a cord. Small. It came over and sat on my foot.", { mood: 'neutral' }],
    ['pizarro', "Why didn't you tell it like that?", { mood: 'neutral' }],
    ['candia', "I couldn't make it mean anything.", { mood: 'closed' }],
  ],
  // THE FRINGE. Plaza, full sun. Manco takes the crimson braid. The dead are carried out to see it. A notary reads the Crown's demand; Castile's flag goes up.
  // The lords raise it. A few of them are laughing, politely. The player has heard of that laugh: Cieza puts the first one on the coast, in 1528.
  coronation: [
    ['Notary', "...as vassals of His Majesty the Emperor Charles...", { mood: 'neutral' }],
    ['inca_noble', "What is he saying?", { mood: 'smirk' }],
    ['martinillo', "...That you are all friends.", { mood: 'closed' }],
  ],
  // Same day, a colonnade of shade. Manco in the fringe; he does not lower his eyes any more. Echo of cusco_home. His turn is a very small one.
  manco_fringe: [
    ['manco', "You don't take your shoes off.", { mood: 'neutral' }],
    ['pizarro', "No.", { mood: 'neutral' }],
    ['manco', "No. I thought I would see whether you noticed.", { mood: 'closed' }],
  ],
  echo__cusco_home__no: [['manco', "I am ready to hear it now.", { mood: 'neutral' }], ['pizarro', "We are staying.", { mood: 'closed' }], ['manco', "Yes.", { mood: 'closed' }]],
  echo__cusco_home__yes: [['manco', "I am settled.", { mood: 'neutral' }]],   // and Pizarro does not answer; hold it
  echo__cusco_home__silence: [['manco', "You still haven't answered me.", { mood: 'neutral' }]],
  // LAST SHOT. The Casana, a hall that could hold a small town. One camp bed, one chest, one candle. His boots echo. Quispe Sisa at the door with a brazier.
  casana: [
    ['quispe_sisa', "This belongs to one of my grandfathers. You saw him in the square.", { mood: 'neutral' }],
    ['pizarro', "Will he mind my staying?", { mood: 'neutral' }],
    ['quispe_sisa', "He lives here. He is used to people staying.", { mood: 'neutral' }],
  ],
  echo__resc_huascar__comfort: [['quispe_sisa', "There should be two more of them out there, in that row. I think about who I told what.", { mood: 'sorrow' }]],
  echo__resc_huascar__doubt: [['quispe_sisa', "There should be two more of them out there, in that row. You did ask him when he heard. I'll say that.", { mood: 'sorrow' }]],
  echo__sierra_paper__boast: [['Khipu keeper', "They told me of a captain whose cloth keeps a man's words when he is dead. Come and see how we do it.", { mood: 'smirk' }]],
  echo__sierra_paper__truth: [['Khipu keeper', "They told me of a captain who couldn't read his own cloth and said so. Was that you? People liked it.", { mood: 'smirk' }]],
  choices: {
    cusco_home: { id: 'cusco_home', prompt: "\"And then you will go home.\"", options: [
      { id: 'yes', text: "\"When you are settled.\"", hint: "" },
      { id: 'no', text: "\"No.\"", hint: "" },
      { id: 'silence', text: "Say nothing", hint: "" } ] },
    cusco_maize: { id: 'cusco_maize', prompt: "A cob of gold, with the silk on it.", options: [
      { id: 'take', text: "Break it off", hint: "It bends before it breaks." },
      { id: 'leave', text: "Leave it", hint: "" } ] },
    cusco_dead: { id: 'cusco_dead', prompt: "\"And the one from Quito?\" He is waiting. So is everyone.", options: [
      { id: 'tell', text: "\"I killed him.\"", hint: "" },
      { id: 'pious', text: "\"He died a Christian.\"", hint: "" } ] },
  },
  barks: {
    seed: "She says to leave the red ones. Those are for seed.",
    streets: ["There's water down the middle of every street. Clean.", "You couldn't get a knife in there. I tried.", "Who are they all looking at? Oh."],
    plaza: ["Is that one real?", "Don't point. He's somebody.", "They gave him a drink before they gave me one."],
    roofs: ["(Thatch creaking under a boot.)", "(Two Cañari, talking about home.)", "(A crowbar. A whisper. A jar breaking.)"],
    soldiers: ["I staked the sun on a card last night. My piece of it.", "I have a palace. It has no door and a llama.", "We could stop now. I said, we could stop now."],   // the card story is a later legend told of one Leguizamón
    locals: ["They never take their hats off. It may be they can't.", "They ask where the gold is, and when you show them, they look sad."],
  },
  chronicle: {
    title: "The Navel of the World",
    happened: "On 15 November 1533 Pizarro entered Cusco unopposed, with Manco, a son of Huayna Capac, at his side as an ally. He lodged in the palace called the Casana. In the great square they saw the dead kings seated in order, dressed, attended, given food and drink. Young Pedro Pizarro was sent to ask one of them for a bride on behalf of one of Manco's captains, and found himself addressing a bundle with a spokesman. Manco was crowned. The temple's gold plates had already gone to Cajamarca; the nail holes were there.",
    disputed: "How much stood in the golden garden: Pedro Pizarro saw maize; Cieza heard of llamas and shepherds too. The death of Huayna Capac, usually put down to a pestilence; the story of the covered box is from about 1613. The llama omens are in Sarmiento alone. Whether Manco first met Pizarro before or after Chalcuchimac was burned.",
    invented: "The conversations, including everything the dead man says. The woman gathering seed on the road. The gardener. The walk across the roofs. In the record the errand to the dead was the page's alone.",
    sources: ["docs/research/05, sections 5-7", "docs/research/10, sections 4, 8, 12", "docs/research/11, sections 3, 7", "Mena, 1534", "Pedro Sancho, 1534", "Pedro Pizarro, 1571", "Cieza de León", "Sarmiento de Gamboa, 1572", "Santa Cruz Pachacuti Yamqui, c. 1613", "docs/research/14_new_rome"],
    quote: { text: "lacking only the tip of the nose", by: "Pedro Sancho, on the body of Huayna Capac" },
  },
};
