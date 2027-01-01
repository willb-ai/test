// IV. THE EMBASSY TO THE SUN. Pultumarca, the royal baths, late afternoon of 15 November 1532. Bone white, steam, gold.
// Player is HERNANDO DE SOTO (cast 'soto'). Verb: horsemanship and parley. No combat.
// Spine: a vain man goes to frighten a king and comes back having met one.
// First-encounter thread: the cup. In this country nobody drinks alone; to refuse the cup is to refuse the man. Soto thinks it is poison.
// Atahualpa's own-tongue lines subtitled as in puna/sierra. Martinillo interprets. HE SPEAKS LAST, LOW, AND NEVER TWICE.
export default {
  // Edge of town, sky like a slate. Soto and some twenty riders form up. Hail has just stopped; it crunches. Pizarro on foot at the stirrup.
  orders: [
    ['pizarro', "Ask him to come and eat with me. Be civil. Look at everything.", { mood: 'stern' }],
    ['soto', "And if he isn't civil?", { mood: 'smirk' }],
    ['pizarro', "Then come back and tell me.", { mood: 'closed' }],
  ],
  // The causeway, a league of it, marsh both sides. Martinillo on the crupper of a horse, holding on with his eyes shut.
  causeway: [
    ['soto', "When we get there, say what I say. Don't mend it.", { mood: 'neutral' }],
    ['martinillo', "Some of it has no words, sir.", { mood: 'fear' }],
    ['soto', "Which?", { mood: 'neutral' }],
    ['martinillo', "'Emperor.' 'Friend.' I have been saying 'the one far away' and 'he who doesn't fight today.'", { mood: 'neutral' }],
  ],
  // DAUNTING. The ranks: thousands standing by their tents, pikes upright in the earth like a sown field. NOT ONE SOUND but the horses' bells.
  // No lines while the lane is open. Player holds a walk; trotting makes the bells obscene. After the middle, one line, whispered:
  ranks: [['jinete', "Why don't they look at us?", { mood: 'fear' }]],
  ranks_answer: [['martinillo', "They haven't been told to.", { mood: 'closed' }]],
  // The stream. A bridge beside it. Soto fords, because he would not put a horse on a bridge he had not tested, and because it looks better.
  ford: [
    ['soto', "Leave the others here. If you hear me shout, don't come. There would be no use.", { mood: 'neutral' }],
  ],
  // AWE. The court. Red walls glossy as wet clay, white vaults, steam, an orchard. Some hundreds of guards. A low stool, and in front of it
  // two women holding a veil of gauze. A shape behind it. Everyone's eyes on the ground. Player walks the horse in. Hold as long as it can be held.
  veil_speech: [
    ['soto', "I come from the Governor Don Francisco Pizarro, who comes from the Emperor of the Christians, to be your friend.", { mood: 'stern' }],
    ['martinillo', "He comes from an old man, who comes from one far away. They say they do not fight today.", { mood: 'fear' }],
    ['atahualpa', "You. Where are you from?", { mood: 'neutral' }],   // first words, from behind the gauze, to the boy and not to Soto
    ['martinillo', "From Poechos, lord. My uncle is Maizavilca.", { mood: 'fear' }],
    ['atahualpa', "Then you are mine.", { mood: 'neutral' }],
  ],
  // Attested (Betanzos). He does not pass it on. Soto has heard four exchanges and been told of one.
  veil_untranslated: [
    ['soto', "What did he say?", { mood: 'stern' }],
    ['martinillo', "He greeted me.", { mood: 'closed' }],
  ],
  // Nothing. Steam. A bird. The player can only wait and keep the horse still. Then a noble answers, without raising his head.
  veil_silence: [
    ['inca_noble', "It is well.", { mood: 'closed' }],
    ['soto', "I would like to hear it from him.", { mood: 'stern' }],
    ['martinillo', "I will not say that.", { mood: 'fear' }],
  ],
  // Hooves: Hernando Pizarro with twenty more. He pushes in alongside, muddy, loud.
  hernando_arrives: [
    ['hernando', "Is he ill? Tell him to come out.", { mood: 'anger' }],
    ['soto', "He is out. Lower your voice.", { mood: 'neutral' }],
    ['martinillo', "This one is the old man's brother.", { mood: 'fear' }],
  ],
  // The veil is lowered. First a hand, then the ear-spool, then the crimson fringe, and he is looking at the ground. Then he raises his eyes.
  // Hold the close-up longer than is comfortable. About thirty; broad; the whites of his eyes red. He speaks so quietly the steam is louder.
  he_speaks: [
    ['atahualpa', "A man of mine on the coast sent me an iron collar you had put on a lord. He says he has killed three of you.", { mood: 'neutral' }],
    ['hernando', "He is a liar. None of them could kill a hen.", { mood: 'anger' }],
    ['martinillo', "He says they are all like birds. The ones you keep in the house.", { mood: 'fear' }],
    ['atahualpa', "I see.", { mood: 'smirk' }],
  ],
  // The account. He has every item, from the coast upward. This is the khipu from the storehouse, arriving.
  he_counts: [
    ['atahualpa', "You have eaten maize at eleven of my storehouses. You have taken cloth. That is done on roads. It can be settled.", { mood: 'neutral' }],
    ['atahualpa', "At one house you took the mats from a room where my father used to sleep.", { mood: 'neutral' }],
    ['martinillo', "He wants the mats back.", { mood: 'fear' }],
    ['soto', "...Mats?", { mood: 'neutral' }],
  ],
  banos_mats__promise: [
    ['soto', "Tell him they will be found.", { mood: 'neutral' }],
    ['atahualpa', "He does not know which ones I mean.", { mood: 'neutral' }],
    ['martinillo', "He thanks you.", { mood: 'closed' }],
  ],
  banos_mats__ask: [
    ['soto', "Ask him what was special about them.", { mood: 'neutral' }],
    ['atahualpa', "Nothing. He slept on them.", { mood: 'neutral' }],
  ],
  // Small, seen, never mentioned: when he spits, a woman puts out her hand; when a hair falls on his tunic, another takes it (Ruiz de Arce).
  // THE CUP. Women come with gold cups. He only looks at them. They go back, quickly, and return with larger ones. Two cups, a pair:
  // one for the guest, one for himself. That is how it is always done. Nobody explains.
  cup: [
    ['atahualpa', "Drink with me.", { mood: 'neutral' }],
    ['hernando', "Say we are fasting.", { mood: 'closed' }],
    ['martinillo', "They do not eat today. Nor drink. It is for their god.", { mood: 'fear' }],
    ['atahualpa', "I also fast. I have stopped, to drink with them.", { mood: 'neutral' }],
  ],
  banos_cup__drink: [
    ['soto', "To your health, then.", { mood: 'smirk' }],
    ['soto', "It's beer. Hernando, it is only beer.", { mood: 'joy' }],
  ],
  banos_cup__after: [
    ['soto', "You first. Tell him it's our custom.", { mood: 'closed' }],
    ['atahualpa', "They think it is poison. Look at them. Who taught them to be afraid of a cup?", { mood: 'neutral' }],
    ['martinillo', "He will drink first.", { mood: 'closed' }],
  ],
  // Poured out. For one breath the court approves: the first drops belong to the earth. Then they see his face, and that he means to pour it all.
  banos_cup__pour: [
    ['inca_noble', "He gives it to the ground. Good.", { mood: 'neutral' }],
    ['inca_noble', "...All of it?", { mood: 'anger' }],
    ['atahualpa', "Bring him another. He did not know what it was.", { mood: 'neutral' }],
  ],
  // THE TEST (Betanzos). The Spaniards hand every gold cup back, rather pleased with themselves. He watches each one counted in.
  cup_returned: [
    ['inca_noble', "All of them, lord. They kept none.", { mood: 'neutral' }],
    ['atahualpa', "Today.", { mood: 'neutral' }],
  ],
  // Hernando is given a gold cup, Soto silver (Trujillo). Hernando says there is no difference between captains. It is the first thing he has said that Soto likes.
  cup_silver: [
    ['hernando', "Mine is gold and yours is silver. Martinillo, say there's no difference between us.", { mood: 'stern' }],
    ['atahualpa', "He is the brother. The other one is the better rider. I have given each of them what he is.", { mood: 'neutral' }],
    ['martinillo', "He says, as you wish.", { mood: 'closed' }],
  ],
  // He has not stopped looking at the horse. He speaks to Soto directly for the first time.
  horse_question: [
    ['atahualpa', "Does it know that it is stronger than you?", { mood: 'neutral' }],
    ['martinillo', "He asks if the horse knows it is the stronger.", { mood: 'neutral' }],
    ['soto', "No. We take care that it doesn't find out.", { mood: 'smirk' }],
    ['atahualpa', "Yes. I should like to see it run.", { mood: 'neutral' }],   // he asked to see it: attested, Ruiz de Arce
  ],
  // THE CHARGE. Player: spur, straight at the throne, and stop. Guards fall over each other at the edge. Atahualpa does not move at all.
  // Foam on the mantle; the horse's breath lifts the fringe. Extreme close-up: he has not blinked. His eyes are very bright. Hold. No music.
  after_charge: [
    ['soto', "...Good boy. Back. Back.", { mood: 'fear' }],
  ],
  banos_horse__fringe: [['atahualpa', "Its breath is warm.", { mood: 'neutral' }], ['martinillo', "...He says it is a fine animal.", { mood: 'fear' }]],
  banos_horse__short: [['atahualpa', "He could have come nearer.", { mood: 'neutral' }], ['martinillo', "He says it is a fine animal.", { mood: 'fear' }]],
  // He looks, without turning his head, toward the men who stepped back. Martinillo hears it and does not pass it on until the causeway.
  those_who_moved: [['atahualpa', "The ones who moved. Have their names tied.", { mood: 'neutral' }]],
  he_answers: [
    ['atahualpa', "Tell the old man I will come tomorrow.", { mood: 'neutral' }],
    ['martinillo', "He will come tomorrow.", { mood: 'neutral' }],
  ],
  // RETURN, night, no moon yet. Somebody has broken up the causeway behind them; lead the horses through the marsh by feel. Behind, fires lighting.
  return_dark: [
    ['soto', "What did he say at the end? About his own men.", { mood: 'closed' }],
    ['martinillo', "That he wants to know who they were.", { mood: 'sorrow' }],
    ['soto', "For stepping back from a horse?", { mood: 'neutral' }],
    ['martinillo', "They had never seen one. He hadn't either.", { mood: 'closed' }],
  ],
  // Torches at the town gate; Pizarro waiting. Soto's turn: he has come back with less to say than he left with.
  report: [
    ['pizarro', "Well?", { mood: 'closed' }],
    ['soto', "I rode at him and he sat there. I have been thinking how I would tell it. That's all it was. He sat there.", { mood: 'neutral' }],
    ['pizarro', "How many?", { mood: 'stern' }],
    ['hernando', "Tell the men forty thousand. Soto and I made it eighty.", { mood: 'closed' }],   // ATTESTED (Mena): they told the men 40,000 to hearten them, because it was over 80,000
  ],
  choices: {
    banos_mats: { id: 'banos_mats', prompt: "He wants his father's mats.", options: [
      { id: 'promise', text: "\"They will be found.\"", hint: "" },
      { id: 'ask', text: "Ask what was special about them", hint: "" } ] },
    banos_cup: { id: 'banos_cup', prompt: "The cup is heavier than it looks. Nobody in the court is breathing.", options: [
      { id: 'drink', text: "Drink", hint: "" },
      { id: 'after', text: "Let him drink first", hint: "" },
      { id: 'pour', text: "Pour it on the ground", hint: "It may be poison." } ] },
    banos_horse: { id: 'banos_horse', prompt: "He has never seen one run.", options: [   // may also be set by how close the player actually stops
      { id: 'fringe', text: "Right up to him", hint: "" },
      { id: 'short', text: "Stop at the edge of the mat", hint: "" } ] },
  },
  barks: {
    ride: ["Walk. Walk him.", "Take the bells off. No. Leave them. It's too late.", "Count the tents. I keep losing my place at four hundred.", "Keep your hands where they can see them."],
    horse: ["Easy. They're only people.", "He can smell the steam.", "Shh. Shh."],
    court: ["(Water running in two pipes, one hot, one cold.)", "(A hundred people not coughing.)"],
  },
  chronicle: {
    title: "The Embassy to the Sun",
    happened: "On the afternoon of 15 November 1532 Hernando de Soto, followed by Hernando Pizarro, rode through the army to the baths. Atahualpa sat behind a veil held by two women, let a noble answer for him, then spoke. He complained of thefts, down to the mats from a room where his father had slept. They pleaded a fast, and drank. Soto made his horse charge. Men who flinched were afterwards put to death. He promised to come the next day.",
    disputed: "How close the horse came: Cieza and Betanzos both have its breath lift the royal fringe, though neither was there. How many were executed; only Trujillo says three hundred. Whether the cup was drunk or poured out: the Spaniards say they drank; Titu Cusi, the Inca's nephew, says a Spaniard tipped it on the ground. That he claimed the interpreter as his own, and counted the gold cups back in, is Betanzos. Who interpreted.",
    invented: "Most of the talk, including what was lost between one language and the other, and the question about the horse.",
    sources: ["docs/research/03, section 4", "docs/research/12, section 5", "Betanzos, 1550s", "Cieza de León", "Xerez, 1534", "Hernando Pizarro, letter of 1533", "Pedro Pizarro, 1571", "Diego de Trujillo, 1571", "Titu Cusi Yupanqui, 1570"],
    quote: { text: "smiled like a man who did not think so much of us", by: "Hernando Pizarro, letter of 1533" },
  },
};
