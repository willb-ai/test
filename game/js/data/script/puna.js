// II. BLOOD ON THE BALSAS. Isla Puná, the rains of 1531-32. Molten sea into blue night. Verb: command and surf.
// Spine: between two peoples at war stands one boy who speaks for both. Was there a plot? We never learn, and neither does he.
// First-encounter thread: translation. Tumala's lines are in his own tongue (subtitled in a second colour or italic): the PLAYER reads
// them, Pizarro does not. Every gap between what is said and what Felipillo passes on is visible on screen.
// Felipillo's birthplace is disputed; here he is from Tumbes. puna_chief = Tumala.
export default {
  // Mainland beach. Rafts loading, horses blindfolded. Player walks the shore; Felipillo half a step behind his elbow.
  embark: [
    ['hernando', "We are crossing on firewood.", { mood: 'stern' }],
    ['ruiz', "It is good firewood. They have carried it to the Inca and back.", { mood: 'smirk' }],
  ],
  // OPTIONAL. Almagro is still in Panama raising men. The contract is between them.
  hernando_contract: [
    ['hernando', "A letter from your partner. He asks when he will be given what you promised.", { mood: 'stern' }],
    ['pizarro', "What else?", { mood: 'closed' }],
    ['hernando', "Nothing else. It is a short letter. He had somebody write it, and I suppose he counted the words.", { mood: 'smirk' }],
  ],
  // On the raft, easy water. Felipillo runs a thumb along the lashings. PLANT.
  raft_lashings: [
    ['felipillo', "They drowned some of the Inca's nobles on this water. In the middle, they untied the knots.", { mood: 'neutral' }],
    ['pizarro', "Who says so?", { mood: 'closed' }],
    ['felipillo', "Everyone in Tumbes.", { mood: 'neutral' }],
    ['pizarro', "And what do they say here?", { mood: 'neutral' }],
    ['felipillo', "That Tumbes people will tell you that.", { mood: 'smirk' }],
  ],
  // OPTIONAL, same raft. First contact at Tumbes, 1528 (Cieza). The man is unnamed in every source; say so by having Candia not know it.
  candia_washing: [
    ['candia', "When we first came to Tumbes, a black man went ashore with Molina. They washed him, very politely, to see if it came off.", { mood: 'neutral' }],
    ['juan', "What did he do?", { mood: 'joy' }],
    ['candia', "Laughed. They washed him again to see him do it. He got nothing to eat all day.", { mood: 'smirk' }],
    ['juan', "What was his name?", { mood: 'neutral' }],
    ['candia', "...I don't think anyone asked.", { mood: 'closed' }],
  ],
  // A memory of Ruiz's reckoning on Gallo. Candía speaks to himself.
  shell_mat: "A gun apiece, Ruiz said. And I put one in the soup.",
  sails: "Two sails. There, off the beach.",
  street: "I know a way through.",
  // OPTIONAL, later on the water. His gun. PAYS OFF at Tumbes and in cajamarca.
  candia_gun: [
    ['candia', "I fired this for their lord. Everyone fell down. When he got up, he poured beer into the barrel.", { mood: 'neutral' }],
    ['juan', "To put it out?", { mood: 'smirk' }],
    ['candia', "To give it a drink. It had spoken, so it was thirsty.", { mood: 'neutral' }],
  ],
  // AWE. The fleet under sail at sunset. Eight seconds of nothing. Then a voice from the next raft, across water.
  sunset: [['juan', "Francisco. Look behind you.", { mood: 'joy' }]],
  // Mid-crossing. Tumala's raft closes; girdle of mother-of-pearl and gold. He is enjoying himself.
  tumala_offer: [
    ['puna_chief', "My paddlers know the short way. Let them take your men. You and I will go slowly and talk.", { mood: 'joy' }],
    ['felipillo', "He says his people will take yours ahead. You go with him.", { mood: 'neutral' }],
    ['felipillo', "That is all he said. It isn't all I heard.", { mood: 'closed' }],
  ],
  puna_raft__beside: [
    ['pizarro', "Tell him I would rather talk here, on my raft. His sons too.", { mood: 'stern' }],
    ['puna_chief', "Good. Somebody raised him.", { mood: 'smirk' }],
    ['felipillo', "He says he is honoured.", { mood: 'neutral' }],
  ],
  puna_raft__trust: [
    ['pizarro', "Tell him I accept.", { mood: 'neutral' }],
    ['felipillo', "He says you are not like other guests.", { mood: 'closed' }],
  ],
  // The ropes go slack under load. Player relashes while the raft yaws. Natural reading: old rope, heavy horses.
  lashings_go: [
    ['juan', "The knots are going!", { mood: 'shout' }],
    ['pizarro', "Lie down on it! Hold the logs together! Somebody take the horse's head!", { mood: 'shout' }],
  ],
  lashings_held: [
    ['puna_chief', "It was old rope.", { mood: 'neutral' }],
    ['felipillo', "He says it was old rope.", { mood: 'neutral' }],
    ['pizarro', "Was it?", { mood: 'closed' }],
    ['felipillo', "It is now.", { mood: 'closed' }],
  ],
  // THE CROSS IN THE VILLAGE (Trujillo). Landfall at El Estero, dusk, rain shining. A tall cross where no Christian has any business
  // to have been. A crucifix painted on a door, badly, with love. A small bell on a cord: the player rings it. Thirty children run out.
  cross_children: [
    ['Children', "¡Loado sea Jesucristo! ¡Molina! ¡Molina!", { mood: 'joy' }],
    ['juan', "Do they know what it means?", { mood: 'neutral' }],
    ['child', "¡Molina!", { mood: 'joy' }],
  ],
  // An old woman by the painted door. Felipillo translates exactly, for once. Player may have carried Molina a crab.
  molina_dead: [
    ['commoner_f', "He fought for us against Tumbes. He is a month in the sea.", { mood: 'sorrow' }],
    ['felipillo', "He is dead. A month.", { mood: 'closed' }],
    ['commoner_f', "He said words wrong all day long, so the children followed him.", { mood: 'sorrow' }],
    ['felipillo', "She says the children liked how he spoke.", { mood: 'neutral' }],
    ['pizarro', "He wanted to know where you laugh.", { mood: 'sorrow' }],
    ['felipillo', "...I don't know how to ask her that.", { mood: 'neutral' }],
  ],
  // The feast. Fires, drums, dancers in gold girdles, rain. Nobody interprets it. Player walks through and looks: clubs beneath the mats.
  feast: [
    ['puna_chief', "Tomorrow we dance again. And the day after. Eat.", { mood: 'joy' }],
    ['felipillo', "He says eat.", { mood: 'neutral' }],
  ],
  // Dark fish-store behind the feast. Felipillo's own face for the first time.
  felipillo_report: [
    ['felipillo', "It is for tonight. Two of the dancers were talking. They didn't know where I was from.", { mood: 'fear' }],
    ['pizarro', "You are from Tumbes.", { mood: 'closed' }],
    ['felipillo', "Yes. So I may be lying. I would think so too, if I were you.", { mood: 'neutral' }],
    ['pizarro', "Are you?", { mood: 'stern' }],
    ['felipillo', "If I were, I would say no. That is the trouble with having only one of me.", { mood: 'closed' }],
  ],
  puna_word__believe: [
    ['pizarro', "Take the chief and his sons. Don't hurt them.", { mood: 'stern' }],
    ['hernando', "At his own supper?", { mood: 'neutral' }],
    ['pizarro', "He will be sitting down.", { mood: 'closed' }],   // PLANT for Cajamarca
  ],
  puna_word__look: [
    ['pizarro', "Show me.", { mood: 'stern' }],
    ['felipillo', "There, under the mats. They are clubs. I can't show you what they are for.", { mood: 'closed' }],
    ['pizarro', "Take the chief. God forgive me if it is a dance.", { mood: 'closed' }],
  ],
  // Tumala bound, seated, in Pizarro's hut. Not frightened. Interested.
  tumala_bound: [
    ['puna_chief', "You believed the boy. Did you ask where your tongue was born?", { mood: 'smirk' }],
    ['felipillo', "He denies it.", { mood: 'neutral' }],
    ['pizarro', "He said more than that.", { mood: 'stern' }],
    ['felipillo', "He denies it at length.", { mood: 'closed' }],
  ],
  // NIGHT WATCH. A ring of fires round one small camp. Walk the sentries. The barber is shaving a man by firelight.
  // PLANT (Trujillo's three): barber now; farrier and Morillo the tumbler in sierra; the bill is presented in rescate.
  night_barber: [
    ['The Barber', "Keep still, sergeant. There is a young man under here somewhere.", { mood: 'smirk' }],
    ['rodelero', "Then he can take my watch.", { mood: 'smirk' }],
  ],
  night_drums: [
    ['juan', "I tried to count the fires.", { mood: 'fear' }],
    ['pizarro', "And?", { mood: 'closed' }],
    ['juan', "They are lit in threes. I think they want us to count them.", { mood: 'fear' }],
  ],
  // The drums stop. Three seconds.
  alarm: [
    ['ballestero', "They've stopped.", { mood: 'fear' }],
    ['pizarro', "Saddle. Shields to the sea side. Wake the friar.", { mood: 'stern' }],
  ],
  // Hernando takes an arrow in the leg. Angry, white, embarrassed.
  hernando_hit: [
    ['hernando', "It is nothing. Get me back on the horse.", { mood: 'pain' }],
    ['juan', "It has gone right through, Hernando.", { mood: 'fear' }],
    ['hernando', "Then lift.", { mood: 'anger' }],
  ],
  // Noon. Bodies covered. Three lesser chiefs roped together. Men of Tumbes stand near with axes, very patient. Player is between them.
  reckoning: [
    ['felipillo', "Tumala names these three. My people ask if they may do it for you.", { mood: 'closed' }],
    ['hernando', "We need Tumbes tomorrow. We don't need these men at all.", { mood: 'stern' }],
    ['valverde', "You may judge them, Governor. But do not hand them to their enemies and call it judgement.", { mood: 'stern' }],
  ],
  // FIXED POINT: they are handed over and beheaded. The choice is only where he stands. Off screen: axes lifted, cut to gulls.
  puna_justice__watch: [
    ['pizarro', "Give them over. Juan, stay here with me.", { mood: 'stern' }],
    ['juan', "Do we have to look?", { mood: 'sorrow' }],
    ['pizarro', "Yes.", { mood: 'closed' }],
  ],
  puna_justice__turn: [
    ['pizarro', "Give them over. I must see to the horses.", { mood: 'closed' }],
    ['valverde', "I have just come from the horses.", { mood: 'stern' }],
  ],
  // Tumala is let go. He stops in front of Pizarro and speaks slowly, as to a child; then looks at Felipillo.
  tumala_freed: [
    ['puna_chief', "Learn to speak. Until you do, nobody here has met you. They have met him.", { mood: 'stern' }],
    ['pizarro', "What does he say?", { mood: 'neutral' }],
    ['felipillo', "He thanks you.", { mood: 'closed' }],
  ],
  // EPILOGUE. Tumbes, in rain. They were promised a city sheeted in silver. Ash, one standing wall, a red bird painted on it.
  tumbes_ash: [
    ['juan', "You drew us a plan of it. There was a garden.", { mood: 'anger' }],
    ['candia', "It was here. I stood here. He gave my gun a drink.", { mood: 'sorrow' }],
    ['felipillo', "This was our street.", { mood: 'closed' }],
    ['pizarro', "Who did it?", { mood: 'neutral' }],
    ['felipillo', "Puná.", { mood: 'closed' }],
  ],
  // Two sails; horses swimming in. Soto rides up out of the surf. A held shot and his name. Pizarro does not smile.
  soto_arrives: [
    ['soto', "Don Francisco. They told me in Nicaragua there was a city.", { mood: 'smirk' }],
    ['pizarro', "This is it.", { mood: 'closed' }],
    ['soto', "Well. Then it must be the next one.", { mood: 'joy' }],
  ],
  // Evening among the ruins. An old man who stayed behind talks; Felipillo passes it on. First time the name is spoken.
  the_name: [
    ['felipillo', "The old Inca died of a sickness. His sons have been fighting for five years. One of them has nearly won.", { mood: 'neutral' }],
    ['pizarro', "What is he called?", { mood: 'stern' }],
    ['felipillo', "Atabaliba. He is in the mountains with his army. He knows about us.", { mood: 'fear' }],
    ['pizarro', "Since when?", { mood: 'closed' }],
    ['felipillo', "The old man is surprised you ask. He says, since you landed. People walked there and told him.", { mood: 'neutral' }],
  ],
  choices: {
    puna_raft: { id: 'puna_raft', prompt: "Tumala offers to carry your men one way and you another.", options: [
      { id: 'beside', text: "Keep him on your own raft", hint: "He will not sink himself." },
      { id: 'trust', text: "Accept", hint: "And watch every knot." } ] },
    puna_word: { id: 'puna_word', prompt: "A Tumbes boy says Puná means to kill you.", options: [
      { id: 'believe', text: "Take the chief now", hint: "Before the next dance." },
      { id: 'look', text: "\"Show me.\"", hint: "There will be something to see. There always is." } ] },
    puna_justice: { id: 'puna_justice', prompt: "The men of Tumbes are waiting for your word.", options: [
      { id: 'watch', text: "Stay and see it done", hint: "" },
      { id: 'turn', text: "Go to the horses", hint: "" } ] },
  },
  barks: {
    raft: ["Lean! The other way!", "Keep his eyes covered. He is calmer than I am.", "Don't pray with both hands. Hold something."],
    camp_night: ["If I die, my boots are for Alonso. Tell him the left one leaks.", "My father was at Granada. He said they had drums too.", "Is that fire ours?"],
    battle: ["¡Santiago!", "Backs to the horses!", "They're in step. Look at them.", "Get the reins!"],
    enemy: ["The animals first!", "Push them to the water!", "Now! All together!"],
    song: ["(hummed) ...allá va el recogedor..."],
  },
  chronicle: {
    title: "Blood on the Balsas",
    happened: "Pizarro crossed to Puná on native rafts, seized its lord on a report of treachery, and was attacked in force before dawn. Diego de Trujillo, who was there, tells of a tall cross, a bell, and some thirty children crying the name of Molina, a man left on that coast years before. Afterwards chiefs were put to death and Tumala was freed. Tumbes, the promised city, was a ruin.",
    disputed: "Whether there was a plot at all: the interpreters came from Tumbes, Puná's enemy. Which Spaniards had lived on the island. Where Felipillo was born. The date: 'April 1531' is often printed, but the witnesses' own count of months points to late 1531 or early 1532.",
    invented: "The conversations, and the lashings failing on this crossing; Cieza tells of the islanders doing it to an Inca's nobles. Saint Michael fighting over the battlefield is a legend of the next century.",
    sources: ["docs/research/02, sections 3-4, 7", "docs/research/01, section 7", "Diego de Trujillo, 1571", "Pedro Pizarro, 1571", "Xerez, 1534", "Cieza de León"],
    quote: { text: "more gold in it than there is iron in Vizcaya", by: "From a note left by a lost Spaniard, as Pedro Pizarro remembered it" },
  },
};
