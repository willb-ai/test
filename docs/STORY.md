# STORY: 168, God, Gold & Glory

The script is `game/js/data/script/*.js` (one file per level, plus `index.js` with the nine interludes). This file says what it is for, what must be staged, what pays off where, and what is true. Levels stage the script; they do not rewrite it. Refs like "R04 s.6" are `docs/research/04`, section 6.

---

## 1. THE SECRET. SPOILER. Team only

**Never in UI, codex, save data, store text, chapter cards, file names a player can see, or the subtitle name plate.**

The game is one confession, made by Francisco Pizarro on the floor of his house in Lima on 26 June 1541, between the sword in his throat and the Cross he draws. He believes he is speaking to a priest. He is speaking to Atahualpa: strangled in 1533, baptised a few minutes before, and given (by one account) Pizarro's own name.

- **The Voice** is courteous, curious and never in a hurry. He never claims to be a priest, never says "my son", never absolves, never threatens. He asks things a priest would not.
- **Rule of the second reading.** He never says anything Pizarro did not know or could not have wondered. He may be a ghost, a dying man's conscience, or a grace. The script does not decide. The natural reading: Martín de Alcántara falls shouting "Francisco!", and a dying brain does the rest.
- **He does not absolve**, because he cannot: he had the water, not orders. What is left to Pizarro is what the Church of his time taught was left to a man with no priest: sorrow for love of God rather than for fear of punishment, and an act. He draws the Cross. What God does with it is off screen.
- **The line.** In Gallo the player draws one level stroke and men cross it. In Lima the same stroke is scored on the floor. The last input draws the other one down through it.
- **The last word**, over black, is "Francisco." There are two of them. Do not tell anyone who says it.

Reveal order in `lima.js`: `cry`, `reveal_voice`, `reveal_name`, `reveal_why`, `reveal_absolve`, `who_called`, `third_piece`, choice `lima_piece` and its reply, `contrition`, `the_move`, (`morning` if the player waits), the Cross, black, `last_word`.

---

## 2. Spine and themes

**In one sentence:** a man who cannot read, and has been lied to by paper all his life, puts his mark to the death of the only man who ever looked at him as an equal, and spends eight years not saying so.

1. **Two illiterates.** Everything each man knows reaches him through someone else's mouth. Interpreters, clerks, friars, envoys and khipu keepers hold the power.
2. **Mutual incomprehension** (main thread of levels 1-5). Nobody is stupid. Each reading is sensible from inside. The player, who sees subtitles Pizarro does not, is the only one who knows both halves.
3. **Hospitality as a weapon.** Tumala's feast, Atahualpa's cup, the supper at Cajamarca, the oranges. Every betrayal in the game is an invitation.
4. **Debt and count.** Someone is always keeping the account.
5. **Winning as being left alone in large rooms.** Each level after Cajamarca is grander and emptier.

**Tone.** Plain, specific, slightly strange. Nobody explains the theme. Big moments go to silence and action. Comedy is dry and belongs to a person. The script does not preach at the Spaniards or sanctify the Inca: Atahualpa has his brother killed between two games of chess.

---

## 3. People: secret, want, turn

Secrets are extrapolated from what each man is recorded as doing. None is a conspiracy or hidden parentage.

| Who | What he hides | What he wants | Turn |
|---|---|---|---|
| **Pizarro** | He can't read, and he knew the rumour was thin | To have done one thing | Carries the hand as a shame, because it was mercy (`hand`, `lima_piece__hand`) |
| **Atahualpa** | He burned an oracle that told him to stop | To see what these people are; not to be reduced to nothing | Answers a question with "I have to be somewhere" (`last_game_fire`) |
| **Almagro** | How much the Toledo paper hurt | To be asked for, by name | On the night ride he hears it at last, or doesn't (`vilca_partner`) |
| **Soto** | He came back from the baths impressed | To arrive somewhere before Pizarro has | "You had only to wait for me" (`soto_after`) |
| **Hernando** | At Pachacamac he looked up | To be right | The rude one is the one Atahualpa trusted (`hernando_leaves`) |
| **Juan** | He can imagine the other side | For his brother to be good | Made to look, or let off (`puna_justice`), and it stays with him |
| **Valverde** | He is terrified of being useless | One soul who asks a question | Gets the question, and answers with a battle cry (`book_3`, `valverde_book`) |
| **Candia** | The lions at Tumbes were one small cat | To be believed | Three versions, each smaller (see s.5) |
| **Felipillo** | He loves a woman of the Inca's household | Something of his own, after years of other people's words | Says one thing exactly, when it no longer matters (`felipillo_goes`) |
| **Martinillo** | What he leaves out | To be exact | Keeps back "Then you are mine" (`veil_untranslated`) |
| **Ciquinchara** | He proposed burning them in their beds | An accurate report | Sees a man darn a shirt and knows they are men |
| **Quispe Sisa** | She worked out how Huascar died | To be understood as a treaty, not a gift | Tells Pizarro what his kindness cost (`huascar_truth`) |
| **Chalcuchimac** | He could have stayed away | His lord's look | Never gets it; asks after it at the stake (`vilca_general`) |
| **Manco** | He is counting too | His house back, and them gone | Stops lowering his eyes (`manco_fringe`) |
| **Rada** | He was once told to keep a man safe | To have kept his word once | "I think of it when people tell me I am safe" (`oranges_gate`) |

---

## 4. Beat sheet

Order is the order in each file. *Italic* = optional. "Choice" lists the ids.

**I. gallo.** Survive and choose. `wake`, `candia_crabs`, choice **gallo_crab**, *`sick_shelter`*, *`ruiz_shell`*, `fire_hush`, `lookout_sail`, `tafur_lands`, `tafur_yarn`, `tafur_verse`, choice **gallo_verse**, `men_leave`, `line_draw`, choice **gallo_line**, `cross_*`, `thirteen`, `tafur_refuses`, `tide`, `coda_song`.
Twist: the yarn Pizarro himself carried to the boat had the accusation inside. Awe: the continent from the lookout. Daunting: footprints on one side only.

**II. puna.** Command and surf. `embark`, *`hernando_contract`*, `raft_lashings`, *`candia_washing`*, *`candia_gun`*, `sunset`, `tumala_offer`, choice **puna_raft**, `lashings_go`, `lashings_held`, `cross_children`, `molina_dead`, `feast`, `felipillo_report`, choice **puna_word**, `tumala_bound`, `night_barber`, `night_drums`, `alarm`, `hernando_hit`, `reckoning`, choice **puna_justice**, `tumala_freed`, `tumbes_ash`, `soto_arrives`, `the_name`.
Twist: was there a plot? Everyone who says so is from Tumbes. It is never settled.

**III. sierra.** Climb. `fork`, choice **sierra_fork**, `envoy_arrives`, `envoy_barber` / `envoy_farrier` / `envoy_tumbler` (any order), `envoy_beard`, `envoy_count`, choice **sierra_count**, `envoy_gift`, `envoy_mending`, `khipu_store`, `khipu_hold`, choice **sierra_paper**, `fort_empty`, *`shirt_banner`*, `mamacona_riddle`, `huaca_keeper`, `huaca_story`, choice **sierra_huaca**, `valverde_climb`, `summit_1` to `summit_3`, *`camp_talk`*, `huascar_news`, `chase_end`, `overlook`, `overlook_after`, echo gallo_line.
Twist: the forts are empty because they are being let in. News of them reached Atahualpa while he was destroying the god that told him to stop.

**IV. banos.** Horsemanship and parley; the player is Soto. `orders`, `causeway`, `ranks`, `ranks_answer`, `ford`, `veil_speech`, `veil_untranslated`, `veil_silence`, `hernando_arrives`, `he_speaks`, `he_counts`, choice **banos_mats**, `cup`, choice **banos_cup**, `cup_returned`, `cup_silver`, `horse_question`, choice **banos_horse** (or set by stopping distance), `after_charge`, reply, `those_who_moved`, `he_answers`, `return_dark`, `report`.
Twist: the men who flinched are to die for it. Two smaller ones the Spaniards never learn: he claims the interpreter, and the gold cups were a test.

**V. cajamarca.** Night watch, ambush, half an hour. `fires`, `council`, echo puna_word, posts (`post_candia`, *`candia_beasts`*, `post_horse`, `post_young`, `post_song`, *`post_juan`*), `confess_open`, choice **caja_confess**, `absolution`, `valverde_asks`, choice **caja_guns**, `posts_done`, `mass`, choice **caja_speech**, `wait_noon`, *`wait_boy`*, `wait_hide`, `wait_message`, `empty_square`, `book_1` to `book_4`, `salid`, `santiago`, `hand`, `hand_after`, `after`, *`valverde_book`*, `table`. Echoes of the crab and the cup sit in the watch or the aftermath.
Twist: Atahualpa asks them, as a courtesy to frightened people, to tie the horses and stay indoors. They take it as God's permission.

**VI. rescate.** Intrigue, no combat. Supper (`supper`, `supper_three`, `supper_mending`, `supper_count`, echoes, `supper_question`, choice **resc_name**). Offer (`offer`, `offer_signed`, `sister`). Gold (`gold_first`, `gold_plates`, `gold_talk`, `gold_fountain`). Chess woven through (`chess_1`, `chess_1_end`, `chess_2`, *`riddle_answer`*, `chess_3`, `chess_3_sky`, `chess_wager`, choice **resc_cups**). Huascar (`huascar_test`, choice **resc_huascar**, `huascar_truth`, `huascar_confront`). Court (*`pichca`*, *`bat_cloak`*, *`ear`*, *`chests`*, `eclipse`, choice **resc_eclipse**). Gods (`pachacamac`, `pachacamac_hill`, `hernando_back`). `chalcuchimac_in`, `chalcuchimac_after`, *`chalcuchimac_fire`*. Almagro (`almagro_arrives`, `almagro_seen`, `rada_protector`, `thumbnail`, choice **resc_nail**, `hernando_leaves`). `melt`, choice **resc_melt**, `room_empty`, `comet`. Fall (`rumour`, `felipillo_want`, `inquiry`, choice **resc_tongue**, `council`, choice **resc_verdict**). 26 July (`last_game`, `last_game_fire`, `square`, `baptism`, `name`, `children`, `cord`). After (`valverde_after`, `soto_returns`, `soto_after`, *`moon`*).
Twists: he had come to capture them; Pizarro's comfort killed Huascar; the ransom is paid in full and changes nothing; there was no army.

**VII. vilcaconga.** Chase and rescue. `bridge_keeper`, *`sarpay`*, `messenger`, `ride_1`, `ride_2`, choice **vilca_partner**, `torches`, `trumpet_1` to `trumpet_3`, `soto_found`, `the_five`, `soto_truth`, choice **vilca_soto**, echo resc_verdict, `voices`, `dawn`, `chalcuchimac_asks`, choice **vilca_general**, `stake`, `stake_end`, `valverde_two`.
Twist: the same offer of water is made at the stake, and refused.

**VIII. cusco.** Wonder and hush. `manco_meets`, `manco_walk`, choice **cusco_home**, `sunrise`, `entry`, `nail_holes`, `sun_room`, `garden`, choice **cusco_maize**, `mummies_hush`, `dead_errand`, `huayna_capac`, choice **cusco_dead**, `huayna_story`, *`huayna_box`*, `khipu_jauja`, `felipillo_goes`, `candia_birds`, `coronation`, `manco_fringe`, echo cusco_home, `casana`.
Twists: the empty place on the cord has been filled; the whole civil war began with an omen one steward left out; Manco has understood "friends" differently.

**IX. lima.** A morning, a door, a gesture. Thursday: `oranges`, choice **lima_orange**, `oranges_gate`. Sunday: `dawn_page`, `old_woman`, `francisca_king`, `francisca_walk`, *`bowls`*, *`petition`*, *`almagro_grave`*, `mass_home`, `judge`, `square_cry`, `page_cry`, `the_door`, `arming`, `threshold`, `alcantara_falls`, `fight_rada`, `cry`. Then section 1.
Twist (SPOILER): section 1.

---

## 5. Motifs, plants and payoffs (contains SPOILERS)

| Motif | Planted | Paid |
|---|---|---|
| **The line** | gallo `line_draw`, one level stroke | rescate white line on the wall; lima `threshold`, then the Cross |
| **The song** | gallo `fire_hush`, `tafur_verse`, `coda_song` | hummed in puna; lima echo gallo_verse |
| **Laughing mid-word** | gallo `sick_shelter`, `cross_molina` | puna `cross_children`, `molina_dead` |
| **The count** | Ribera in gallo; sierra `khipu_store`, `khipu_hold` ("I leave the place") | banos `he_counts`; cusco `khipu_jauja` |
| **190 against 168** | interlude IV | rescate `supper_count` |
| **The three to be spared** | puna `night_barber`; sierra `envoy_barber`, `envoy_farrier`, `envoy_tumbler` | rescate `supper_three` |
| **The mended shirt** | sierra `envoy_mending` | rescate `supper_mending` |
| **A face** | sierra `mamacona_riddle`; banos `he_speaks` | rescate `riddle_answer`; lima `reveal_voice` ("Look at me") |
| **The cup** | banos `cup` | cusco `huayna_capac` (drinking with a dead man) |
| **Supper** | puna `puna_word__believe`; cajamarca `wait_message` ("I won't eat until he comes") | cajamarca `table`; interlude VIII; lima `reveal_why` |
| **The hand** | cajamarca `hand`, `hand_after` | interlude VI; lima `lima_piece__hand` |
| **Chess** | rescate `chess_1_end`, `last_game` (his move pending) | lima `francisca_king`, `the_move` |
| **Having to be somewhere** | sierra `huaca_story`; rescate `gold_talk`, `chests` | rescate `last_game_fire`; cusco `cusco_dead__pious` |
| **The morning** | interlude V ("Does your god come back in the morning?") | lima `morning` |
| **A promise to keep him safe** | rescate `rada_protector` | lima `oranges_gate` |
| **The bead in pieces** | interlude IX ("It has come in two pieces") | lima `third_piece`, `contrition` |
| **Real absolution** | cajamarca `absolution` | its absence in interlude VII and lima `reveal_absolve` |
| **Candia's beasts** | cajamarca `candia_beasts`, first correction | cusco `candia_birds` |
| **Bare feet and a small load** | rescate `chalcuchimac_in` | lima, staging of `reveal_name` |
| **The one Host in three** | vilcaconga `ride_2` | lima `lima_piece__diego` |
| **The mummies' empty seats** | cusco `cusco_dead__pious`, echo resc_huascar | interlude IX onward |

**Clues to section 1, in order.** "A long time since anyone called me father" (I). He knows about the eye (II). The sound of a book (III). 190; eyes too full to blink (IV). He saw the fires from the other side (V). He asks about the hand (VI). "That is not mine to give" (VII). He never reached Cusco, having been asked to supper (VIII). Two pieces; a little after noon; not in a bed (IX). A player should be able to guess by VII and still not want to.

---

## 6. Choices and where they come back

History's fixed points do not move. A choice changes what is said, who remembers it, and how it feels.

| Choice | Options | Later |
|---|---|---|
| gallo_crab | sick, lookout, self | `sick`: cajamarca |
| gallo_verse | laugh, own, silence | lima |
| gallo_line | god, gold, glory | sierra, at the overlook |
| puna_raft | beside, trust | in scene |
| puna_word | believe, look | cajamarca, at the council |
| puna_justice | watch, turn | vilcaconga, Juan at the stake |
| sierra_fork | shame, god | in scene |
| sierra_count | true, more | rescate, supper |
| sierra_paper | truth, boast | cusco, khipu keeper |
| sierra_huaca | ask, feed, leave | in scene; `pachacamac_hill` follows from having met him |
| banos_mats | promise, ask | rescate, supper |
| banos_cup | drink, after, pour | cajamarca, Soto |
| banos_horse | fringe, short | in scene |
| caja_confess | almagro, chiefs, tomorrow | in scene |
| caja_guns | fort, hall | placement, in play |
| caja_speech | god, plain | in scene |
| resc_name, resc_cups, resc_eclipse, resc_tongue | see file | in scene |
| resc_huascar | comfort, doubt | cusco, Quispe Sisa |
| resc_nail | admit, pretend | lima, the letter |
| resc_melt | burn, send | lima |
| resc_verdict | spain, wait, sign | vilcaconga, Soto |
| vilca_partner | sorry, queen, cusco | `sorry`: lima |
| vilca_soto, vilca_general | see file | in scene |
| cusco_home | yes, no, silence | same level, `manco_fringe` |
| cusco_maize | take, leave | lima, Francisca |
| cusco_dead | tell, pious | in scene |
| lima_orange | give, ask | in scene |
| lima_piece | cord, diego, hand | the last thing said |

Play **two or three** echoes in the Lima morning, never all.

---

## 7. Staging rules for level builders

1. **Two subtitle colours.** Lines an Andean speaks in his own tongue take a second colour or italic. Pizarro does not understand them; the player does. Nobody on screen reacts to what was not translated.
2. **Voice name plate is blank**, in the interludes and until `reveal_name`.
3. **Silences are written.** Where a comment says nobody speaks, no bark may fire: gallo lookout and the crossing; puna sunset; sierra fort and overlook; the ranks in banos; the procession; the melt; the torches; the Cusco sunrise; the mummies; the last minute of lima.
4. **The Gallo stroke is a single level line**, shot from straight above. Lima uses the same camera.
5. **Leave the chessboard** as it stands after `last_game`. It reappears in Lima with his move pending.
6. **No gore on the dead at Cajamarca, no camera on the fire at the stake or on the cord.** Hold faces.
7. **The dead kings are treated as people.** No music sting, no jump, no jokes in camera.
8. **The Cross** is drawn in white dust on the floor and kissed. In his own blood is a later legend (R06).
9. Optional beats stay optional. At most six lines before control returns.
10. In Puná, one man translates and may be lying. In the sierra, another translates and may be too careful. Keep the interpreter in frame.

---

## 8. Attested, disputed, invented

**Attested, including the twists** (the record supplied most of them):
- The verse and the Thirteen's names (R01). The cross, the bell and the children crying "Molina" (Trujillo, R02). Lashings untied under Inca nobles (Cieza, told of an earlier crossing).
- The envoy's gifts, the pulled beard, the shirt as banner (R02, R12). The three to be spared (Trujillo). The mended clothes and the plan to burn them asleep (Betanzos, R12 s.2-3).
- The oracle on the hill, and the news arriving with the hill half down (Betanzos, R10 s.1).
- The mats, the fast, the cup, the charge, the executions of those who flinched (R03 s.4). "He is mine", and the cups as a test (Betanzos, R12 s.5).
- The request to hide horses and men (Cieza). "He would not sup until the Inca came" (Hernando Pizarro). The hand (R03).
- "He had meant to seize the Governor" (Mena). The Huascar test, the bat-fur mantle, the burned leavings, Chalcuchimac's entry (R04, R11). No army found (R04 s.9).
- The trumpet answered by a trumpet; the five named dead; Chalcuchimac's refusal (R05).
- Young Pedro Pizarro's errand to a mummy (R10, R11). The llama omens (Sarmiento only). Khipu accounts of what the Spaniards took (Cieza, R11 s.7).
- The oranges, the single cloak, the rod in the judge's teeth, the door opened, the cry to his brother, the cry for confession (R06).

**Disputed, and how the game chooses:**
- The line in the sand: absent from the earliest writers. Shown, and said so.
- Atahualpa's baptismal name: Francisco (his sons' proof, 1555) or Juan (Garcilaso). We use Francisco.
- Whether there was a plot on Puná: left open.
- The book: breviary or Bible, and every word spoken. He does **not** hold it to his ear.
- The cup: drunk (Spanish accounts) or poured (Titu Cusi). Player's choice.
- Manco's first meeting before or after the burning: after, with Sancho.
- Did Pizarro know of Almagro's execution in time? "I rode slowly."
- Chess, the thumbnail, Rada as protector: early hearsay or Garcilaso alone. Used, and flagged.
- The dead on the Spanish side at Cajamarca: none, or one Black man (Estete). We follow Estete, and let the characters disagree about whether he counts.

**Invented:**
- The frame and all nine interludes. Nearly all conversation. Words that are attested are noted in comments beside the line.
- The keeper of dust coming north; the mamacona and her riddle; the tambo keeper; the gardener; the smith; the old woman at the gate; the chessboard surviving to Lima.
- Quispe Sisa as the one who works out the Huascar order. The act is attested, her discovery is not.
- Pizarro on the night ride. Almagro led it. The Chronicle says so.
- Pizarro speaking to the dead king himself. In the record it was the page alone.
- Atahualpa's line about "that fat one and the one with one eye", and the King's melting of the fountain in Seville: written from general knowledge, not traced in our research files. Treat as unverified.

**Two real eclipses** frame rescate: total, before dawn on 9 February 1533, and at moonrise on 4 August 1533. No chronicle we know mentions them. The February moon sets dark. The page’s fear of the sixth seal and Pizarro’s prayer draw on Revelation 6:12–17. Both reactions are invented. The calls to Mother Moon draw on the accounts collected in research note 10.

**Looked for and dropped:** a plan to castrate the captives (not found in the early texts we searched); the silent book held to the ear; "sweat of the sun" (no sixteenth-century source found); any prophecy that comes magically true; Saint Michael over Puná; the Cross drawn in blood.

---

## 9. Chronicle and codex

Each file has a `chronicle` with what happened, what is disputed, what is invented, and sources. Quotations there come verbatim from the research files. **No invented line may be presented as a historical quotation**, on any page, loading screen or trailer.

The codex (R09) can carry the story's second voice: at least three hands, arguing. It can show the khipu page with the player's own numbers on it and a friar's note, "I do not know what this says." It must not mention the frame.
