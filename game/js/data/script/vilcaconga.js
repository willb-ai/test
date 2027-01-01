// VII. THE TRUMPET IN THE DARK. The Apurímac and the slope of Vilcaconga, 8-9 November 1533. Moon silver, torch orange. Verb: chase and rescue.
// Spine: Soto has ridden ahead and is going to die of it. Two old partners ride through the night to get him, and have time to talk.
// Pizarro's own presence on this ride is invented: he was a day behind, with twenty men. Almagro led it, and the trumpet was his.
export default {
  // THE GORGE, late afternoon. AWE: no lines until the player has walked to the edge and looked down. One bridge burned through; its twin, the lords'
  // bridge, singed and holding. The keeper sits by his osiers, hands idle. He has hidden the rope (attested at another crossing).
  bridge_keeper: [
    ['Bridge keeper', "The one on that side is for lords. It is the one they didn't manage to burn.", { mood: 'neutral' }],
    ['almagro', "Will it take a horse?", { mood: 'stern' }],
    ['Bridge keeper', "It took your friends, yesterday. They didn't ask.", { mood: 'closed' }],
    ['Bridge keeper', "Don't hold the sides. They are only there so that you won't be afraid.", { mood: 'neutral' }],
  ],
  // THE PAINTED HOUSE above the river: a post thick as a man, dark with old blood, gold girdle, women's fine dress. Its keeper, of Inca blood. OPTIONAL.
  // The name of the river means the lord who speaks. Attested that years later she covered her head and jumped, calling on him.
  sarpay: [
    ['mamacona', "Take your hat off or go out.", { mood: 'stern' }],
    ['pizarro', "What does he say, your lord?", { mood: 'neutral' }],
    ['mamacona', "Listen. That. All day and all night. You are the first who has asked me to make it shorter.", { mood: 'neutral' }],
  ],
  // Crossing done; horses shaking. A rider with no helmet, his horse's tail hacked short, comes down to them out of the dusk.
  messenger: [
    ['jinete', "He wouldn't wait. At noon we were on the slope, feeding the horses by hand, and the top of the hill stood up.", { mood: 'fear' }],
    ['pizarro', "How many are alive?", { mood: 'stern' }],
    ['jinete', "I don't know. They take hold of the tails. You hit at their hands, and there are more hands.", { mood: 'fear' }],
  ],
  // THE RIDE, first stretch. Moon. Almagro beside him, knee to knee, as they have not been for years. Speak over hooves; leave long gaps.
  ride_1: [
    ['almagro', "He has gone to be first into Cusco. I'd have done it.", { mood: 'smirk' }],
    ['pizarro', "I know you would.", { mood: 'closed' }],
    ['almagro', "We could let him.", { mood: 'neutral' }],
    ['pizarro', "No.", { mood: 'stern' }],
    ['almagro', "No. I only wanted to hear you say it quickly.", { mood: 'neutral' }],
  ],
  // Almagro cannot read either.
  // Second stretch, steeper; walking the horses. The one wafer shared in three is a tradition resting on a doubtful paper.
  ride_2: [
    ['almagro', "Do you think about Panama? The three of us at the rail. Luque broke the Host in three, and gave us each a piece.", { mood: 'neutral' }],
    ['pizarro', "Yes.", { mood: 'closed' }],
    ['almagro', "You came home from Spain with a paper. I had it read to me by four men. I thought the first three must be wrong.", { mood: 'sorrow' }],
  ],
  vilca_partner__sorry: [
    ['pizarro', "I said I would ask for you as I asked for myself. I didn't.", { mood: 'closed' }],
    ['almagro', "...That's all? I have been waiting four years to have that argument.", { mood: 'sorrow' }],
    ['almagro', "Mind your horse. There's a step.", { mood: 'closed' }],
  ],
  vilca_partner__queen: [
    ['pizarro', "They would only give it to one man.", { mood: 'stern' }],
    ['almagro', "I believe you. Was it very hard, deciding which?", { mood: 'closed' }],
  ],
  vilca_partner__cusco: [
    ['pizarro', "There is enough beyond Cusco for two.", { mood: 'neutral' }],
    ['almagro', "There is always enough a bit further on. I've noticed I am the one you send to look.", { mood: 'smirk' }],   // Chile, 1535
  ],
  // DAUNTING. From the shoulder of the pass: a mountain of enemy torches, and below it a small dark ring with one fire in it. NO LINES for six seconds.
  torches: [
    ['almagro', "There. In the middle. That bit that isn't moving.", { mood: 'fear' }],
  ],
  // THE TRUMPET. Dark again; the slope folds and hides everything. The trumpeter's lips are split with cold. Player blows; waits; listens. Three calls.
  // First answered by a conch, much too near. Second by nothing. Third by a Castilian trumpet, cracked and off the note.
  trumpet_1: [['almagro', "That was not one of ours.", { mood: 'fear' }]],
  trumpet_2: [['pizarro', "Again.", { mood: 'closed' }]],
  trumpet_3: [['almagro', "That's Soto's man. He never could hold the top one.", { mood: 'joy' }]],
  // INSIDE THE RING. They had feared the trumpet was a trick. A man is weeping against a horse's neck. Soto sits with his back to a saddle, helmet split.
  soto_found: [
    ['soto', "We argued about you. Half of them said it was the Inca with a stolen trumpet.", { mood: 'pain' }],
    ['pizarro', "And you?", { mood: 'neutral' }],
    ['soto', "I said it was too badly played.", { mood: 'smirk' }],
  ],
  // THE FIVE. Ribera's old habit has passed to others. Named by Cieza. Say them slowly; the player may uncover their faces or not.
  the_five: [
    ['jinete', "Hernández. Toro. Miguel Ruiz. Marquina. Francisco Martín.", { mood: 'sorrow' }],
    ['pizarro', "Where is Francisco Martín from?", { mood: 'neutral' }],
    ['jinete', "...I don't know, sir. He only joined us at Jauja.", { mood: 'sorrow' }],
  ],
  // SOTO'S TURN. Away from the fire. His motive is disputed: pride of place, or following up a victory. This is a third he might have told no one.
  soto_truth: [
    ['pizarro', "I ordered you to wait.", { mood: 'anger' }],
    ['soto', "I wanted to get there first.", { mood: 'closed' }],
    ['pizarro', "Before me.", { mood: 'stern' }],
    ['soto', "Before it was like the last place. I wanted to ride in once, somewhere, before you had told them why.", { mood: 'sorrow' }],
  ],
  vilca_soto__water: [['pizarro', "Drink. We go up at first light. You ride on my left.", { mood: 'closed' }], ['soto', "...Thank you.", { mood: 'closed' }]],
  vilca_soto__rebuke: [['pizarro', "Five men.", { mood: 'anger' }], ['soto', "I can count, Don Francisco.", { mood: 'pain' }]],
  // THE WAIT FOR LIGHT. The two camps are so near that voices carry. Somebody over there is singing low to the wounded. Martinillo listens.
  voices: [
    ['martinillo', "They are asking each other who it was with the trumpet. One says it was the wind.", { mood: 'neutral' }],
    ['martinillo', "The other one tells him to go to sleep.", { mood: 'neutral' }],
  ],
  // DAWN, mist. They come down; they see the ring has grown in the night; they stop. Hill by hill they go back into the white. Play the charge if you like;
  // the best of it is riding into fog toward people who are no longer there.
  dawn: [
    ['almagro', "They've counted us.", { mood: 'neutral' }],
    ['pizarro', "They always do.", { mood: 'closed' }],
  ],
  // THE GENERAL. Chalcuchimac is brought up with the column next day, in chains, his feet still bound from Cajamarca. He asks for Pizarro. Martinillo
  // interprets and wishes he did not have to. Invented talk. His secret is only a question.
  chalcuchimac_asks: [
    ['chalcuchimac', "You were there. When they did it to my lord. Did he speak of me?", { mood: 'closed' }],
  ],
  vilca_general__truth: [
    ['pizarro', "No.", { mood: 'closed' }],
    ['chalcuchimac', "No. He would have known you would use it. Thank you.", { mood: 'neutral' }],
  ],
  vilca_general__lie: [
    ['pizarro', "He did. He said you were faithful.", { mood: 'neutral' }],
    ['chalcuchimac', "He never said that to anyone. But it was kind of you.", { mood: 'smirk' }],
  ],
  // JAQUIJAHUANA, a square on the plain, noon, flat light. He is accused of directing the ambush; Cieza thought the informer was drunk. Pizarro gives the
  // order. FIXED. Player's only verb is to stay or go, and the scene is the same. Camera on Valverde, then on the general's face, never on the fire.
  // It is the same question as in July, and the other answer. Keep it under a minute.
  stake: [
    ['valverde', "There is water here. You need not burn. He didn't.", { mood: 'pain' }],
    ['chalcuchimac', "I don't know what that law is. I have been in the fire already. I know it better.", { mood: 'stern' }],
  ],
  stake_end: [
    ['chalcuchimac', "¡Pachacamac! ¡Quisquis!", { mood: 'shout' }],
  ],
  // After. Ash on everyone. Valverde and Pizarro, walking, looking straight ahead.
  valverde_two: [
    ['valverde', "I asked them both in the same words.", { mood: 'sorrow' }],
    ['valverde', "I have been asking which of them I would rather have been.", { mood: 'pain' }],
    ['pizarro', "Don't tell me.", { mood: 'closed' }],
  ],
  echo__resc_verdict__spain: [['soto', "They told me you said, send him to the King. I wish you had said it louder.", { mood: 'closed' }]],
  echo__resc_verdict__wait: [['soto', "They told me you wanted to wait for me. For about as long as it takes to say.", { mood: 'closed' }]],
  echo__resc_verdict__sign: [['soto', "They told me you didn't ask what the paper said.", { mood: 'closed' }]],
  echo__puna_justice__watch: [['juan', "You made me look, on Puná. I have been able to, ever since. I'm not sure it was a present.", { mood: 'sorrow' }]],   // at the stake; Juan rides with the rearguard
  echo__puna_justice__turn: [['juan', "Are you going to see to the horses?", { mood: 'sorrow' }]],
  choices: {
    vilca_partner: { id: 'vilca_partner', prompt: "Hooves, for a while. He is waiting.", options: [
      { id: 'sorry', text: "\"I didn't ask for you.\"", hint: "" },
      { id: 'queen', text: "\"They would only give it to one.\"", hint: "It may even be true." },
      { id: 'cusco', text: "\"There is enough beyond Cusco.\"", hint: "" } ] },
    vilca_soto: { id: 'vilca_soto', prompt: "Soto, on the ground, with five men under blankets.", options: [
      { id: 'water', text: "Give him your water", hint: "" },
      { id: 'rebuke', text: "Say the number", hint: "" } ] },
    vilca_general: { id: 'vilca_general', prompt: "\"Did he speak of me?\"", options: [
      { id: 'truth', text: "\"No.\"", hint: "" },
      { id: 'lie', text: "\"He said you were faithful.\"", hint: "" } ] },
  },
  barks: {
    bridge: ["Look at the far end. Not down.", "It's breathing. Why is it breathing?", "One at a time. Talk to him."],
    ride: ["Lights, on the left. No. Stars.", "He's lost a shoe.", "My hands have gone. I am steering with my teeth.", "Listen."],
    ring: ["Is that bread? Is that real bread?", "Don't take the saddles off.", "They wounded my horse in the face. He only looked surprised."],
    enemy: ["Hold the tails!", "Let them come up. Let them come up.", "They are tired! Look at the animals' mouths!"],
  },
  chronicle: {
    title: "The Trumpet in the Dark",
    happened: "Ordered to wait, Soto pressed on with the vanguard and was caught on the long slope of Vilcaconga on 8 November 1533 by warriors who let him climb and then came down on him, seizing the horses by the tails. Five Spaniards died. In the night a relief force sounded a trumpet and was answered. At dawn the attackers saw the numbers had grown, and withdrew into mist. Days later Chalcuchimac was burned on Pizarro's order. He refused baptism and called on Pachacamac and Quisquis.",
    disputed: "Why Soto did not wait. Whether Chalcuchimac had directed the attack: Sancho and Pedro Pizarro say so; Cieza doubted it. Whether he died before or after Manco joined the march. The one Host broken in three is a tradition that rests on a doubtful document.",
    invented: "Pizarro's part in the night ride: the relief was led by Almagro, and Pizarro was behind with a small guard. The bridge over the Apurímac had been burned, and the army forded the river or crossed on rafts; other rope bridges on this road were crossed with horses, as shown. All the conversations.",
    sources: ["docs/research/05, sections 2-4", "docs/research/10, section 12", "docs/research/11, section 8", "Pedro Sancho, 1534", "Cieza de León", "Pedro Pizarro, 1571"],
    quote: { text: "the very birds of the air", by: "Pedro Sancho, on the kind of traveller those stairs were made for" },
  },
};
