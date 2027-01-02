// VI. A ROOM FULL OF GOLD. Cajamarca, 16 November 1532 to early August 1533. Gold in darkness. Verb: intrigue, chess. ZERO COMBAT.
// Spine: two men who cannot read, each depending on what others tell him, become something like friends. Then one signs for the other's death.
// Gold enters as things (birds, maize, a fountain) and leaves as bars of one size. Chess is the clock: four games, the fourth unfinished.
// Atahualpa (cast atahualpa_captive) has learned Castilian and now speaks it directly: plain, correct, a little formal. His own-tongue lines
// stay subtitled. He is good company. He is also killing his brother. Never soften the one with the other.
export default {
  // ---------------------------------------------------------------- SUPPER, the night of the square
  // The same table. He wears plain cloth Pizarro had found for him. Food between them; neither eats. Attested: his answer, 'half laughing' (Mena).
  supper: [
    ['pizarro', "You shouldn't take it as shame. I have beaten greater lords than you, with fewer men.", { mood: 'neutral' }],
    ['atahualpa_captive', "I was not thinking about that. I was thinking that it has gone the other way round.", { mood: 'smirk' }],
    ['pizarro', "What has?", { mood: 'neutral' }],
    ['atahualpa_captive', "I came to take you.", { mood: 'neutral' }],
  ],
  // THE THREE (Trujillo). Said as one tells a guest a thing he will enjoy. Camera finds them in the hall: the barber, the farrier, the tumbler, all alive.
  supper_three: [
    ['atahualpa_captive', "My man walked through your camp. He said: I will bring them to you tied. But there are three you should not kill.", { mood: 'neutral' }],
    ['pizarro', "Which three?", { mood: 'closed' }],
    ['atahualpa_captive', "The one who puts metal on the animals' feet. The one who makes old men young. And the one who falls down and gets up.", { mood: 'neutral' }],
    ['pizarro', "Not me.", { mood: 'closed' }],
    ['atahualpa_captive', "He said you seemed tired.", { mood: 'smirk' }],
  ],
  // The envoy's verdict (Betanzos). He quotes it without contempt: it was good work.
  supper_mending: [
    ['atahualpa_captive', "Some said you were gods. I sent him to find out. He said: they eat, they carry their water in jars, they mend their shirts.", { mood: 'neutral' }],
    ['atahualpa_captive', "He wanted to put you all to sleep in one house, and burn it.", { mood: 'neutral' }],
    ['pizarro', "Why didn't you?", { mood: 'closed' }],
    ['atahualpa_captive', "I wanted to see the horses.", { mood: 'smirk' }],
  ],
  // CLUE confirmed (interlude before banos).
  supper_count: [
    ['atahualpa_captive', "He told me a hundred and ninety. I see fewer.", { mood: 'neutral' }],
    ['pizarro', "He counted well. Some stayed on the coast.", { mood: 'closed' }],
    ['atahualpa_captive', "When you took my arm, I noticed your hands. They had told me you wore other hands over them. I had not believed it.", { mood: 'neutral' }],
  ],
  // Later in the supper, or next morning: small returns on the road. Use whichever apply, one at a time.
  echo__sierra_count__true: [['atahualpa_captive', "He said you told him the true number. It worried him more than a lie.", { mood: 'neutral' }]],
  echo__sierra_count__more: [['atahualpa_captive', "He said you told him there were more behind. He told it very well. We laughed.", { mood: 'neutral' }]],
  echo__banos_mats__promise: [['atahualpa_captive', "They have still not found my father's mats.", { mood: 'neutral' }]],
  echo__banos_mats__ask: [['atahualpa_captive', "Your rider asked what was special about my father's mats. I have thought of a better answer. They smelled of him.", { mood: 'sorrow' }]],
  // He finally reaches for bread. Then, without changing his tone:
  supper_question: [
    ['atahualpa_captive', "My captains had two names for you. Those who undo people, and those who do people good. We could not decide.", { mood: 'neutral' }],
    ['atahualpa_captive', "Which is it?", { mood: 'neutral' }],
  ],
  resc_name__good: [['pizarro', "Good. In the end.", { mood: 'stern' }], ['atahualpa_captive', "I have heard myself say that.", { mood: 'neutral' }]],
  resc_name__undo: [['pizarro', "You saw the square.", { mood: 'closed' }], ['atahualpa_captive', "I saw it. I have done that to towns. That is why I ask.", { mood: 'neutral' }]],
  resc_name__eat: [['pizarro', "Eat something.", { mood: 'closed' }], ['atahualpa_captive', "You first. I have been told that is your custom.", { mood: 'smirk' }]],

  // ---------------------------------------------------------------- THE OFFER
  // A stone room, empty. He walks to the wall, stands on his toes, puts up his hand. A notary draws a WHITE line there. The player paces the floor.
  offer: [
    ['atahualpa_captive', "You keep asking my servants about gold. I will fill this to here. Silver, twice. Two months.", { mood: 'neutral' }],
    ['hernando', "He's mad.", { mood: 'neutral' }],
    ['atahualpa_captive', "And then?", { mood: 'neutral' }],
    ['pizarro', "Then you need have no fear.", { mood: 'stern' }],
  ],
  // The notary reads the act aloud. Two men who cannot read listen to it side by side, with the same expression.
  offer_signed: [
    ['atahualpa_captive', "What does it do, that?", { mood: 'neutral' }],
    ['pizarro', "It makes what we said stay said.", { mood: 'stern' }],
    ['atahualpa_captive', "Then it is alive. What do you feed it?", { mood: 'smirk' }],
  ],
  // THE SISTER. Attested: the giving, and words close to these. Quispe Sisa is perhaps fifteen. She is a lord's daughter and understands the act
  // better than anyone present. Player's only business here is to offer her a chair. No romance anywhere in this script.
  sister: [
    ['atahualpa_captive', "Here is my sister, my father's daughter, whom I love. I give her to your house.", { mood: 'neutral' }],
    ['pizarro', "I thank him.", { mood: 'neutral' }],
    ['quispe_sisa', "You say it as if he gave you a horse. He has made you his brother. Did no one explain?", { mood: 'stern' }],
    ['pizarro', "No.", { mood: 'closed' }],
    ['quispe_sisa', "No. I thought not.", { mood: 'closed' }],
  ],

  // ---------------------------------------------------------------- THE GOLD
  // AWE, in stages between scenes. First load: a jar like a child's head. A hundred porters, silent, unload, back out without turning.
  gold_first: [
    ['atahualpa_captive', "You have stopped talking.", { mood: 'smirk' }],
    ['pizarro', "It's brighter than I thought it would be.", { mood: 'neutral' }],
  ],
  // The Coricancha plates, like planks from a box, nail holes along the edges. Player puts a finger through one.
  gold_plates: [
    ['pizarro', "These were fixed to something.", { mood: 'neutral' }],
    ['atahualpa_captive', "My father's house. Not that father. The other one.", { mood: 'neutral' }],
  ],
  // What gold is. In this room at noon one shaft comes in and the heap answers. His hand in the light.
  gold_talk: [
    ['atahualpa_captive', "What will you do with it?", { mood: 'neutral' }],
    ['pizarro', "Divide it.", { mood: 'neutral' }],
    ['atahualpa_captive', "And then?", { mood: 'neutral' }],
    ['pizarro', "Each man does what he wants with his.", { mood: 'neutral' }],
    ['atahualpa_captive', "I have never had anything like that. Everything I have has to be somewhere. It has work to do.", { mood: 'neutral' }],
  ],
  // The fountain: gold birds, gold men drawing water. The player can turn a tiny handle; it works. Juan laughs aloud. Later: it is gone. See 'melt'.
  gold_fountain: [
    ['juan', "Look. They're filling their jars. He's made one of them yawning.", { mood: 'joy' }],
  ],

  // The heap at half height, two men carrying past. Atahualpa is NOT in the room. Xerez offers it as a compliment, and hears it himself on the last word.
  // Nobody answers. Hold on the men carrying. It is never mentioned again.
  triumph: [
    ['Xerez', "In Rome they carried the gold through the streets, and the captured king walked in front of the general.", { mood: 'neutral' }],
    ['pizarro', "And afterwards?", { mood: 'neutral' }],
    ['Xerez', "A supper. But they strangled the king first.", { mood: 'closed' }],
  ],

  // ---------------------------------------------------------------- FOUR GAMES OF CHESS (talk plays between moves; each pause is a move)
  // That he played is early hearsay, not eyewitness. He learns by watching, and asks about nothing twice.
  chess_1: [
    ['atahualpa_captive', "This one goes crooked.", { mood: 'neutral' }],
    ['pizarro', "That's the horse.", { mood: 'neutral' }],
    ['atahualpa_captive', "Of course it is.", { mood: 'smirk' }],
    ['atahualpa_captive', "And the one that can go anywhere?", { mood: 'neutral' }],
    ['pizarro', "The Queen. It was a queen who signed my paper.", { mood: 'neutral' }],
    ['atahualpa_captive', "And the King stands behind everyone and moves one step. Good. Whoever made this had seen one.", { mood: 'neutral' }],
  ],
  chess_1_end: [
    ['pizarro', "That is mate. He can't go anywhere.", { mood: 'neutral' }],
    ['atahualpa_captive', "And now you kill him.", { mood: 'neutral' }],
    ['pizarro', "No. It stops there. Nobody takes the King.", { mood: 'neutral' }],
    ['atahualpa_captive', "You only tell him.", { mood: 'neutral' }],   // pays off in 'last_game' and lima
  ],
  // Second game. Rain. Being a god. He answers because the question is asked without reverence or contempt; nobody has done that before.
  chess_2: [
    ['pizarro', "What is it like?", { mood: 'neutral' }],
    ['atahualpa_captive', "One keeps still. If I scratch, somebody must decide what it meant.", { mood: 'smirk' }],
    ['pizarro', "And do you believe it?", { mood: 'neutral' }],
    ['atahualpa_captive', "When I came into a town, they wept. Old men. They were not pretending. So where was it, if it was not in me?", { mood: 'neutral' }],
    ['atahualpa_captive', "Do you believe you are Governor?", { mood: 'neutral' }],
    ['pizarro', "I have a paper.", { mood: 'smirk' }],
  ],
  riddle_answer: [   // during chess_2, only if the player heard the mamacona's riddle
    ['pizarro', "There's an old woman on the road who asks what every herder sees and you never have.", { mood: 'neutral' }],
    ['atahualpa_captive', "A face. They look at the ground. I know the tops of a great many heads.", { mood: 'neutral' }],
    ['atahualpa_captive', "Yours was the first in some years. You were very close, and shouting.", { mood: 'neutral' }],
  ],
  // Third game. Night, door open, no moon; the Milky Way. Time, and the sky. He points BEHIND himself for the future.
  chess_3: [
    ['pizarro', "We shall see what lies ahead.", { mood: 'neutral' }],
    ['atahualpa_captive', "Ahead? You have seen it?", { mood: 'neutral' }],
    ['pizarro', "No one has seen it.", { mood: 'neutral' }],
    ['atahualpa_captive', "Then it is behind you. My father, the war, yesterday: I can see those. They are in front. The rest comes up from the back.", { mood: 'neutral' }],
    ['pizarro', "I would rather face it.", { mood: 'closed' }],
    ['atahualpa_captive', "Everyone would. You would have to walk backwards.", { mood: 'smirk' }],
  ],
  chess_3_sky: [
    ['atahualpa_captive', "Not the stars. The dark between. Her neck, her two eyes. At midnight she comes down and drinks, or the sea would cover us.", { mood: 'neutral' }],
    ['pizarro', "Who told you that?", { mood: 'neutral' }],
    ['atahualpa_captive', "Who told you about the stable?", { mood: 'neutral' }],
  ],
  // His cups are staked against a soldier's spoon. He loses on purpose, or he does not; he always pays. (Andagoya.)
  chess_wager: [
    ['atahualpa_captive', "You have locked up my cups.", { mood: 'stern' }],
    ['pizarro', "You were losing them to corporals.", { mood: 'neutral' }],
    ['atahualpa_captive', "I was paying what I owed. He will think I am not a great lord.", { mood: 'stern' }],
  ],
  resc_cups__return: [['pizarro', "Give him back his cups.", { mood: 'neutral' }], ['atahualpa_captive', "Thank you. I owe a man for last night.", { mood: 'smirk' }]],
  resc_cups__keep: [['pizarro', "It all has to go to the room.", { mood: 'closed' }], ['atahualpa_captive', "Even that. Well. It is your room.", { mood: 'neutral' }]],

  // ---------------------------------------------------------------- WHAT HE IS DOING MEANWHILE
  // Supper. He weeps. Attested test: he says his captains have killed Huascar without orders, and watches Pizarro's face.
  huascar_test: [
    ['atahualpa_captive', "My captains have killed my brother. I did not order it.", { mood: 'sorrow' }],
    ['pizarro', "Huascar is dead?", { mood: 'neutral' }],
    ['atahualpa_captive', "What will you do to me for it?", { mood: 'sorrow' }],
  ],
  resc_huascar__comfort: [
    ['pizarro', "Nothing. Men die in wars. Sit down.", { mood: 'neutral' }],
    ['atahualpa_captive', "You are kind.", { mood: 'closed' }],
  ],
  resc_huascar__doubt: [
    ['pizarro', "When did you hear?", { mood: 'closed' }],
    ['atahualpa_captive', "It is always news when one hears it.", { mood: 'neutral' }],
    ['pizarro', "Nothing will be done to you. Sit down.", { mood: 'closed' }],
  ],
  // TWIST. Three weeks later, at the well. Quispe Sisa has worked it out from the runner's road-dust. Invented witness; attested fact.
  huascar_truth: [
    ['quispe_sisa', "The runner left after that supper. Not before.", { mood: 'closed' }],
    ['pizarro', "What runner?", { mood: 'neutral' }],
    ['quispe_sisa', "My brother asked you whether my other brother's death would cost him anything. You said no. So he sent the order.", { mood: 'sorrow' }],
    ['quispe_sisa', "I thought you should know what you said.", { mood: 'stern' }],
  ],
  // The player may confront him. He does not pretend. OPTIONAL but strongly placed.
  huascar_confront: [
    ['pizarro', "You had him killed from that chair.", { mood: 'anger' }],
    ['atahualpa_captive', "He had offered you more gold than I did. What would you have done?", { mood: 'neutral' }],
    ['pizarro', "He was your brother.", { mood: 'stern' }],
    ['atahualpa_captive', "Yes. I have several. So have you.", { mood: 'neutral' }],
  ],
  // The other game. An incised stick for a die, beans on a board: pichca, his own (research 11 s.11). He is better at it than at chess. OPTIONAL.
  pichca: [
    ['atahualpa_captive', "Yours has no luck in it. That is what is wrong with it.", { mood: 'neutral' }],
    ['pizarro', "That's what is good about it.", { mood: 'neutral' }],
    ['atahualpa_captive', "We throw this beside a dead man, to let him say a last thing. What would he say with yours?", { mood: 'neutral' }],   // PLANT: lima
  ],
  // THE BAT CLOAK (Pedro Pizarro). One drop of food on his tunic; he rises, changes, comes back in something dark the light slides off.
  bat_cloak: [
    ['page', "What's it made of, lord? It's softer than silk.", { mood: 'joy' }],
    ['atahualpa_captive', "The birds that fly at night. At Tumbes.", { mood: 'neutral' }],
    ['page', "There must be thousands. Who caught them all?", { mood: 'neutral' }],
    ['atahualpa_captive', "Those dogs of Tumbes. What else had they to do?", { mood: 'smirk' }],   // attested in substance; stays in character
  ],
  // THE EAR. Wind in the doorway lifts the mantle he keeps tied under his chin. A torn lobe. He covers it without hurry. An ear torn in a man of his rank
  // meant ill luck for life (research 11 s.12). Nobody in the room knows that but Quispe Sisa, who looks at the floor. OPTIONAL.
  ear: [
    ['page', "Does it hurt, sir?", { mood: 'neutral' }],
    ['atahualpa_captive', "What?", { mood: 'closed' }],
    ['page', "...Nothing, sir.", { mood: 'fear' }],
  ],
  // What he touches is kept in chests, and burned each year, and the ash thrown to the air. A servant gathers up a maize husk. OPTIONAL.
  chests: [
    ['pizarro', "She has put away what you left on your plate.", { mood: 'neutral' }],
    ['atahualpa_captive', "It will be burned in its month. Otherwise somebody could have me.", { mood: 'neutral' }],
  ],
  // ECLIPSE, real sky: 9 February 1533, before dawn. The moon goes the colour of a scab. Outside, all the town: drums, conches, dogs beaten till
  // they howl, children calling to her. He stands at the door in his blanket. Invented scene. Do not explain it; say the date in the Chronicle.
  eclipse: [
    ['page', "What are they shouting?", { mood: 'fear' }],
    ['atahualpa_captive', "'Mother.' They want her to know we are still here.", { mood: 'neutral' }],
    // Apocalypse 6:12, 17. The boy hears an omen. The friar has an almanac.
    ['page', "Father, is this the sixth seal?", { mood: 'fear' }],
    ['valverde', "It is the shadow of the earth. Any almanac has it.", { mood: 'stern' }],
    ['atahualpa_captive', "Then it will stop whether we shout or not.", { mood: 'neutral' }],
    ['valverde', "Yes.", { mood: 'stern' }],
    ['atahualpa_captive', "I would still not like to be the one who kept quiet.", { mood: 'neutral' }],
  ],
  resc_eclipse__shout: [['atahualpa_captive', "Louder. She does not know your voice.", { mood: 'joy' }]],
  resc_eclipse__watch: [['pizarro', "And who shall be able to stand?", { mood: 'closed' }], ['atahualpa_captive', "You are praying. Which one of them is it to?", { mood: 'neutral' }]],

  // ---------------------------------------------------------------- GODS THAT LIE
  // He tells Pizarro to go and take the gold of the coast oracle. His reason is a grievance. Attested in Pedro Pizarro.
  pachacamac: [
    ['atahualpa_captive', "There is an oracle on the coast, with gold in it. Take it. He is a liar.", { mood: 'stern' }],
    ['valverde', "You say so yourself?", { mood: 'joy' }],
    ['atahualpa_captive', "He said my father would get well in the sun. My father died. He told Huascar he would win. He told me I should beat you.", { mood: 'neutral' }],
  ],
  pachacamac_hill: [   // Valverde has gone. Lower.
    ['pizarro', "There was another one that told you the truth. On a hill.", { mood: 'closed' }],
    ['atahualpa_captive', "...Who have you been talking to?", { mood: 'stern' }],
    ['pizarro', "An old man with a cloth full of dust.", { mood: 'neutral' }],
    ['atahualpa_captive', "I thought we had got all of it.", { mood: 'neutral' }],
  ],
  // Hernando back from Pachacamac, April. Dry salt on his boots, horses shod in silver. He broke the idol himself. He is not boasting, for once.
  hernando_back: [
    ['hernando', "They fast a year to reach the top door. I walked up. It was a cupboard, it stank, and there was a stick in it with a face.", { mood: 'neutral' }],
    ['hernando', "The people thought the roof would come down on me. I'll tell you, Francisco, for a moment I looked up.", { mood: 'closed' }],
  ],
  // CHALCUCHIMAC. Broad as a door. At the threshold he takes a load off a porter's back and puts it on his own; goes in barefoot; weeps; kisses his
  // face, hands, feet. Atahualpa does not look at him. Attested. Player watches from the corner. Hold on the general's face, not the Inca's.
  chalcuchimac_in: [
    ['chalcuchimac', "If I had been there, this would not have happened.", { mood: 'sorrow' }],
    ['atahualpa_captive', "Be welcome there, Chalcuchimac.", { mood: 'closed' }],
  ],
  // Afterward. The player has been moved, and says so. His turn: what the general walked into for.
  chalcuchimac_after: [
    ['pizarro', "He walked in of his own accord. He had thirty-five thousand men.", { mood: 'neutral' }],
    ['atahualpa_captive', "Yes.", { mood: 'closed' }],
    ['pizarro', "You didn't look at him.", { mood: 'neutral' }],
    ['atahualpa_captive', "If I had looked at him he would have known I was afraid. Now he can still hope I am angry.", { mood: 'neutral' }],
  ],
  // Soto and a stake, and straw (Mena). They ask the general where the gold is. Atahualpa, across the room, moves one eyelid: say nothing. OPTIONAL, brief.
  chalcuchimac_fire: [
    ['chalcuchimac', "Take him away from in front of me. I can't speak while he is looking.", { mood: 'pain' }],
    ['soto', "He told you to keep quiet. I saw him wink.", { mood: 'stern' }],
  ],

  // ---------------------------------------------------------------- THE OTHER PARTNER
  // Easter eve. A hundred and twenty men, hungry, late. Almagro's one eye goes round the room of gold once, from the floor to the line.
  almagro_arrives: [
    ['almagro', "You've done well, Francisco. I've been a whole year buying horses on your name. It's a good name. Long.", { mood: 'smirk' }],
    ['pizarro', "There is a share for you.", { mood: 'neutral' }],
    ['almagro', "There's a line on that wall. What was on my side of it?", { mood: 'closed' }],
  ],
  // Atahualpa sees them from the door. (Attested: seeing them arrive, he understood he would die.)
  almagro_seen: [
    ['atahualpa_captive', "How many more are there, where you come from?", { mood: 'neutral' }],
    ['pizarro', "Many.", { mood: 'neutral' }],
    ['atahualpa_captive', "I had thought you were the ones who were sent. You are only the first.", { mood: 'fear' }],
  ],
  // RADA. PLANT. Almagro's man, grave, courteous. Garcilaso alone names him the Inca's protector. He teaches the captive to write on his thumb.
  rada_protector: [
    ['rada', "They have named me to look after him. I don't know what it means. I mean to do it.", { mood: 'neutral' }],
    ['pizarro', "See that he lacks nothing.", { mood: 'neutral' }],
    ['rada', "I'll remember you said it, Governor.", { mood: 'closed' }],
  ],
  // THE THUMBNAIL (Garcilaso; no eyewitness). Atahualpa has had Rada write 'Dios' there. Each soldier he shows it to says the same word. He is delighted:
  // here at last is a thing that says the same to everybody. Then he shows Pizarro.
  thumbnail: [
    ['atahualpa_captive', "That one said 'God.' And that one. And that one, over there, who was not listening. Now you.", { mood: 'joy' }],
  ],
  resc_nail__admit: [
    ['pizarro', "I can't read it.", { mood: 'closed' }],
    ['atahualpa_captive', "No?", { mood: 'neutral' }],
    ['pizarro', "Never could.", { mood: 'closed' }],
    ['atahualpa_captive', "So when they bring you a paper to put your mark on, you look at the man's face.", { mood: 'neutral' }],
    ['pizarro', "Yes.", { mood: 'closed' }],
    ['atahualpa_captive', "So do I.", { mood: 'neutral' }],
  ],
  resc_nail__pretend: [
    ['pizarro', "It says what they told you.", { mood: 'closed' }],
    ['atahualpa_captive', "It does. But you looked at me before you looked at it.", { mood: 'neutral' }],
  ],
  // HERNANDO LEAVES for Spain with the King's fifth, June. Atahualpa weeps; attested. He had counted on the rude one.
  hernando_leaves: [
    ['atahualpa_captive', "When you are gone, these will kill me. That fat one, and the one with one eye.", { mood: 'sorrow' }],
    ['hernando', "My brother won't allow it.", { mood: 'stern' }],
    ['atahualpa_captive', "You were rude to me from the first day. I always knew where you stood.", { mood: 'sorrow' }],
  ],
  // MELT. Nine forges; Andean smiths at the blowpipes, faces lit. The player carries pieces to the fire: the jar, the maize, the little fountain.
  // No comment is allowed in this scene. The smith looks at the fountain, and at the player, and waits to be told.
  melt: [
    ['Smith', "This one too?", { mood: 'neutral' }],
  ],
  resc_melt__burn: [['pizarro', "All of it. It has to be the same for everyone.", { mood: 'closed' }]],
  resc_melt__send: [['pizarro', "Set that by. For the King.", { mood: 'closed' }], ['Smith', "Will he look at it?", { mood: 'neutral' }]],   // some pieces did go to Spain whole; they were melted there
  // The room, empty. A white line on a wall with nothing under it. Bars in a chest the height of a bench.
  room_empty: [
    ['atahualpa_captive', "It was a large room. Where did it go?", { mood: 'neutral' }],
    ['pizarro', "It's all there. That is what it comes to.", { mood: 'closed' }],
    ['atahualpa_captive', "You had them cry it in the square that I have paid. I heard the trumpet.", { mood: 'neutral' }],
    ['pizarro', "You have paid.", { mood: 'closed' }],
    ['atahualpa_captive', "And I am to stay.", { mood: 'neutral' }],
  ],
  // Xerez reports a fiery sign toward Cusco. Its appearance and these words are a reconstruction.
  comet: [
    ['atahualpa_captive', "A great lord will die here. Soon.", { mood: 'neutral' }],
    ['page', "Which, sir?", { mood: 'fear' }],
  ],

  // ---------------------------------------------------------------- THE RUMOUR AND THE COUNCIL
  // Gold collar gone; a chain on his neck. 'Are you laughing at me?' is his, from Xerez; the rest is near it.
  rumour: [
    ['pizarro', "They say you have an army coming. I treated you as a brother.", { mood: 'anger' }],
    ['atahualpa_captive', "Are you laughing at me? You are always making jokes when you speak to me.", { mood: 'smirk' }],
    ['atahualpa_captive', "If there were an army, I should be the first man it killed. You sleep in my room. Think.", { mood: 'neutral' }],
  ],
  // FELIPILLO, before the inquiry. Came with Almagro's party. He loves one of the Inca's wives; that is attested, and punishable by more than death.
  felipillo_want: [
    ['pizarro', "They tell me you have been seen at the women's door.", { mood: 'stern' }],
    ['felipillo', "He told you that. He said, worse than the chain is that a boy like that should look at her.", { mood: 'anger' }],
    ['felipillo', "Two years I have said everybody's words. I thought I might have something of my own.", { mood: 'sorrow' }],
  ],
  // THE INQUIRY. A frightened witness speaks for a long while, weeping. Subtitle it. Then the interpreter's version. The player may press him.
  inquiry: [
    ['commoner_m', "I saw men on the road. They were carrying maize. I think they were going home.", { mood: 'fear' }],
    ['felipillo', "He saw men on the road.", { mood: 'closed' }],
    ['almagro', "How many?", { mood: 'stern' }],
    ['felipillo', "He says, very many.", { mood: 'closed' }],
  ],
  resc_tongue__press: [
    ['pizarro', "He talked for longer than that.", { mood: 'stern' }],
    ['felipillo', "He was crying. I don't translate crying.", { mood: 'anger' }],
    ['almagro', "We've heard him, Francisco.", { mood: 'stern' }],
  ],
  resc_tongue__let: [['pizarro', "Write it down.", { mood: 'closed' }]],   // he knows, and the camera should know he knows
  // COUNCIL, by candle, until late. Soto is away on a scout to look for the army. His empty stool is on screen throughout.
  council: [
    ['almagro', "While he's alive we can't move, and my men can't be paid. I have nothing against him.", { mood: 'stern' }],
    ['Riquelme', "The Crown's interest is that the road to Cusco be open.", { mood: 'stern' }],
    ['rada', "He was promised. I was there when it was read out.", { mood: 'anger' }],
    ['valverde', "On the evidence we have been given, it may be done. I will put my name to that.", { mood: 'closed' }],
    ['pizarro', "Soto isn't back.", { mood: 'closed' }],
    ['almagro', "And if he comes back with them behind him?", { mood: 'neutral' }],
  ],
  // FIXED: he gives the sentence. The choice is what he says first.
  resc_verdict__spain: [
    ['pizarro', "Send him to the King. Let the King judge a king.", { mood: 'stern' }],
    ['almagro', "Through which pass? With how many men? Say how, and I'll hold his horse.", { mood: 'stern' }],
    ['pizarro', "...Give me the paper.", { mood: 'closed' }],
  ],
  resc_verdict__wait: [
    ['pizarro', "We wait for Soto.", { mood: 'stern' }],
    ['almagro', "You sent him away, Francisco. I did wonder.", { mood: 'closed' }],
    ['pizarro', "Give me the paper.", { mood: 'closed' }],
  ],
  resc_verdict__sign: [
    ['pizarro', "Give me the paper.", { mood: 'closed' }],
    ['rada', "You haven't asked what it says.", { mood: 'anger' }],
  ],
  // He makes his two flourishes; the secretary writes the name between them. Player draws them: two strokes, and a space.

  // ---------------------------------------------------------------- SATURDAY, 26 JULY
  // LAST GAME. Late afternoon. He sets out the pieces himself. He knows. Board left mid-game, his move pending: DO NOT CLEAR THE BOARD. Lima returns to it.
  last_game: [
    ['atahualpa_captive', "You have not looked at me today. So they have done it.", { mood: 'neutral' }],
    ['pizarro', "Yes.", { mood: 'closed' }],
    ['atahualpa_captive', "It is my move. Leave it. I should like to think about it.", { mood: 'neutral' }],
  ],
  last_game_fire: [
    ['atahualpa_captive', "They will burn me?", { mood: 'fear' }],
    ['pizarro', "That is the sentence.", { mood: 'closed' }],
    ['atahualpa_captive', "I burned a god once, so that there should be nothing left of him. You can't do that to me. I have to be somewhere.", { mood: 'fear' }],
  ],
  // THE SQUARE, sunset; torches. A trumpet. Andeans lie flat on the ground as he passes, 'like drunken men'. Pizarro stands far off: the player controls
  // only where he stands and where he looks. These words of his are from Cieza, who was not there.
  square: [
    ['atahualpa_captive', "Why do they kill me? What have I done, I, and my children, and my women?", { mood: 'sorrow' }],
  ],
  // THE WATER. Valverde, the stake, kindling. Nobody has asked Valverde a question since November. Now he is asked one.
  baptism: [
    ['atahualpa_captive', "If I take your water, is there no fire?", { mood: 'fear' }],
    ['valverde', "There is no fire.", { mood: 'closed' }],
    ['atahualpa_captive', "Then give me the water.", { mood: 'closed' }],
    ['valverde', "You must want it. Not only...", { mood: 'pain' }],
    ['atahualpa_captive', "I want it.", { mood: 'neutral' }],
  ],
  // Which name he was given is DISPUTED: Francisco, or Juan. We follow the 1555 proof by his sons. Valverde hesitates. Atahualpa looks past him to the one
  // man standing far off. Camera on Pizarro when the name is said. Do not underline it with music.
  name: [
    ['valverde', "What shall he be called?", { mood: 'neutral' }],
    ['valverde', "...Francisco, ego te baptizo in nomine Patris, et Filii, et Spiritus Sancti.", { mood: 'closed' }],
  ],
  children: [
    ['atahualpa_captive', "I have small sons in Quito. Governor. I give them to you.", { mood: 'sorrow' }],
  ],
  // THE CORD. Spaniards say the Creed, aloud, together, badly. CUT TO Pizarro's face before the cord is turned and do not cut back. The Creed stops
  // one line at a time as men fall silent. Attested: he wept. Then the square, empty, one post, all night. The llama in the sky straight overhead.
  cord: [
    ['valverde', "Credo in Deum, Patrem omnipotentem, creatorem caeli et terrae...", { mood: 'closed' }],
  ],
  // NIGHT. Valverde at the foot of the post with a bucket. His turn.
  valverde_after: [
    ['valverde', "I gave him the water. It is valid. It doesn't matter why he asked.", { mood: 'pain' }],
    ['pizarro', "Then he's in Heaven.", { mood: 'closed' }],
    ['valverde', "Before either of us. I have been trying to be glad.", { mood: 'sorrow' }],
  ],
  // SOTO RETURNS, days later, dusty, in a good temper, calling for him by name. Pizarro in a black felt hat pulled low (hat and answer are from a later
  // tradition). Soto sees the post. TWIST: there was no army.
  soto_returns: [
    ['soto', "Where is he? I want to tell him. We rode to Huamachuco, and all we met were people coming in to work.", { mood: 'joy' }],
    ['soto', "...Where is he?", { mood: 'fear' }],
    ['pizarro', "I was told there was an army.", { mood: 'closed' }],
    ['soto', "By whom?", { mood: 'anger' }],
  ],
  soto_after: [
    ['soto', "I would have taken him to Spain myself. I'd have put him on a ship and sat on the deck outside his door.", { mood: 'sorrow' }],
    ['soto', "You had only to wait for me.", { mood: 'anger' }],
  ],
  // EPILOGUE, real sky: 4 August 1533. Sun down; the full moon rises over the empty square already dark. The whole town begins to shout to her.
  // Player alone at the chessboard. He may shout, or not. End on the board, Atahualpa's move. No line is required; this one is optional.
  moon: [
    ['page', "Shall I close the door, sir?", { mood: 'fear' }],
    ['pizarro', "No.", { mood: 'closed' }],
  ],
  choices: {
    resc_name: { id: 'resc_name', prompt: "\"Which is it?\"", options: [
      { id: 'good', text: "\"Good. In the end.\"", hint: "" },
      { id: 'undo', text: "\"You saw the square.\"", hint: "" },
      { id: 'eat', text: "\"Eat something.\"", hint: "" } ] },
    resc_cups: { id: 'resc_cups', prompt: "He wants his cups back, to go on losing them.", options: [
      { id: 'return', text: "Give them back", hint: "" },
      { id: 'keep', text: "Keep them for the room", hint: "" } ] },
    resc_huascar: { id: 'resc_huascar', prompt: "He is weeping for his brother. He is also watching you.", options: [
      { id: 'comfort', text: "Comfort him", hint: "" },
      { id: 'doubt', text: "Ask when he heard", hint: "" } ] },
    resc_eclipse: { id: 'resc_eclipse', prompt: "The whole town is shouting at the moon.", options: [
      { id: 'shout', text: "Shout with them", hint: "Valverde is watching." },
      { id: 'watch', text: "Say a prayer under your breath", hint: "" } ] },
    resc_nail: { id: 'resc_nail', prompt: "Four letters on a thumbnail. Everyone in the room can read them.", options: [
      { id: 'admit', text: "\"I can't read it.\"", hint: "" },
      { id: 'pretend', text: "\"It says what they told you.\"", hint: "" } ] },
    resc_melt: { id: 'resc_melt', prompt: "The little fountain. One of the men is yawning.", options: [
      { id: 'burn', text: "Put it in the fire", hint: "" },
      { id: 'send', text: "Set it aside for the King", hint: "" } ] },
    resc_tongue: { id: 'resc_tongue', prompt: "The witness spoke for a minute. The interpreter spoke for a breath.", options: [
      { id: 'press', text: "Press the interpreter", hint: "" },
      { id: 'let', text: "Let it stand", hint: "" } ] },
    resc_verdict: { id: 'resc_verdict', prompt: "They have all spoken. The pen is on your side of the table.", options: [
      { id: 'spain', text: "\"Send him to the King.\"", hint: "" },
      { id: 'wait', text: "\"We wait for Soto.\"", hint: "" },
      { id: 'sign', text: "\"Give me the paper.\"", hint: "" } ] },
  },
  barks: {
    gold_guards: ["I leaned on a dog yesterday. It was gold.", "I used to dream about this. Now I dream about bread again.", "You stop seeing it. Then the sun gets in."],
    prices: ["Two thousand for a horse. And it bites.", "He paid me in a lump. Neither of us weighed it.", "Ten pesos, for one sheet of paper. And I can't write."],
    captive: ["(hums, stops when he is looked at)", "You have moved that. It was there.", "Tell them they may cough."],
    almagristas: ["So that's what it looks like.", "We get to guard it. That's our share.", "My horse died at Tumbes. I walked here to look at a wall."],
    square: ["(The Creed, in many accents, going out like candles.)"],
  },
  chronicle: {
    title: "A Room Full of Gold",
    happened: "Atahualpa offered to fill a room with gold to a white line on the wall, and silver twice over. At supper after his capture he had said, half laughing, that he had meant to capture the Governor and it had turned out the other way. From captivity he had his brother Huascar killed. The gold came, and nearly all of it was melted by Andean smiths: more than 1,300,000 pesos. Pizarro had it proclaimed that the debt was paid, and kept him. Xerez later wrote that Atahualpa saw a fiery sign toward Cusco about twenty days before his death and said a great lord would soon die. On a rumour of an army a council condemned him. On Saturday 26 July 1533, tied to a stake, he accepted baptism and was strangled with a cord instead of burned. Soto came back from his scouting and reported no army. A kinsman wrote that he saw Pizarro weep.",
    disputed: "Whether the light was the comet seen in Europe that summer is uncertain. His Christian name: Francisco in his sons' legal proof of 1555, Juan in Garcilaso. Whether there was an army; Pizarro's two secretaries say yes, Cieza and Pedro Pizarro no. Who pressed for death. That he played chess is early but second-hand. The word on the thumbnail, and Rada as his protector, are in Garcilaso alone. 'The three to be spared' is in Trujillo.",
    invented: "The conversations, including the page’s fear of the sixth seal. Quispe Sisa discovering the order. The two eclipses are real: the moon was totally eclipsed before dawn on 9 February 1533, and rose in eclipse at sunset on 4 August. No chronicle we know mentions either; the scenes under them are ours.",
    sources: ["docs/research/04", "docs/research/10, sections 1-2, 9", "docs/research/11, sections 1, 11", "docs/research/12, sections 3, 7", "Mena, 1534", "Xerez, 1534", "Pedro Sancho, 1534", "Pedro Pizarro, 1571", "Diego de Trujillo, 1571", "Cieza de León", "Betanzos, 1550s", "Garcilaso, 1617", "docs/research/14_new_rome", "Revelation 6:12–17"],
    quote: { text: "la más mala hazaña que los españoles han hecho en todo este imperio de Indias", by: "Pedro Cieza de León, on the killing of Atahualpa" },
  },
};
