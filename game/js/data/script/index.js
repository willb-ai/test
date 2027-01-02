// SCRIPT: every spoken word in the game, by level. INTERLUDES: two voices in the dark, one exchange before each level.
// SPOILERS: docs/STORY.md section 1 says who the Voice is. Never let UI, codex, save data or subtitles name him before
// lima.js 'reveal_name'. The name plate for speaker 'voice' is BLANK.
//
// Line = [speaker, text, {mood}]. speaker = CAST id | 'voice' | 'pizarro' (player, whatever cast he wears) | plain display name.
// Each level: beats (arrays of lines) + choices{} + barks{} + chronicle{}. Choice replies live in beat `${choiceId}__${optionId}`;
// later consequences in `echo__${choiceId}__${optionId}`.
//   const S = SCRIPT.gallo;  await L.say(...S.wake);
//   await L.say(...reply(S, 'gallo_line', await L.choice(S.choices.gallo_line)));
//   await L.say(...echo(S, 'gallo_line', G.progress.choices));
import gallo from './gallo.js';
import puna from './puna.js';
import sierra from './sierra.js';
import banos from './banos.js';
import cajamarca from './cajamarca.js';
import rescate from './rescate.js';
import vilcaconga from './vilcaconga.js';
import cusco from './cusco.js';
import lima from './lima.js';

export const SCRIPT = { gallo, puna, sierra, banos, cajamarca, rescate, vilcaconga, cusco, lima };

/** lines that answer a choice just made ([] if none) */
export const reply = (S, choiceId, optionId) => S[`${choiceId}__${optionId}`] || [];
/** lines that remember an earlier choice; falls back to S[`echo__${choiceId}`], then [] (level jumped to directly) */
export const echo = (S, choiceId, choices = {}) => S[`echo__${choiceId}__${choices?.[choiceId]}`] || S[`echo__${choiceId}`] || [];

// Staging, all nine: black. No image, no name plates, no music. Room tone: one breath, slightly uneven, a little slower each time.
// Pizarro close and hoarse; the other voice near, calm, courteous, unhurried. One line on screen at a time, 1.2 s between lines.
// Cut to the chapter card on the last line, not after it.
// RULE: the Voice never says anything Pizarro himself did not know, or could not have wondered. Every clue has that second reading.
export const INTERLUDES = {
  gallo: [
    ['pizarro', "Confession. Is there a priest?", { mood: 'pain' }],
    ['voice', "I am here.", { mood: 'neutral' }],
    ['pizarro', "Bless me, Father. It has been a long time.", { mood: 'closed' }],
    ['voice', "It is a long time since anyone called me father. Begin.", { mood: 'neutral' }],
    ['pizarro', "Where?", { mood: 'pain' }],
    ['voice', "At the last place where you could have gone home.", { mood: 'neutral' }],
  ],
  // Toledo, 1529, and the partner it made small. CLUE: he knows about the eye.
  puna: [
    ['pizarro', "I went to Spain. I came back with a paper from the Queen.", { mood: 'closed' }],
    ['voice', "With your name on it.", { mood: 'neutral' }],
    ['pizarro', "And my partner's. I can't read. I had the clerk show me with his fingers how long each of us was.", { mood: 'pain' }],
    ['voice', "And the one-eyed man, when you showed him the fingers?", { mood: 'neutral' }],
    ['pizarro', "I did not say he had one eye.", { mood: 'stern' }],
    ['voice', "Did you not? Go on. There was an island.", { mood: 'neutral' }],
  ],
  // CLUE: the sound of the book.
  sierra: [
    ['voice', "You carried a book up the mountain. What does it sound like?", { mood: 'neutral' }],
    ['pizarro', "Sound? I have no letters. Others read it to me.", { mood: 'closed' }],
    ['voice', "Then you never heard the book. You heard a man.", { mood: 'neutral' }],
    ['pizarro', "I believed the book.", { mood: 'stern' }],
    ['voice', "Yes. I did not understand that, then.", { mood: 'neutral' }],
    ['pizarro', "When?", { mood: 'closed' }],
    ['voice', "Was it cold, on the last pass?", { mood: 'neutral' }],
  ],
  // CLUE: 190 is the envoy's count (confirmed in rescate 'supper_count').
  banos: [
    ['voice', "How many of you came over the mountain?", { mood: 'neutral' }],
    ['pizarro', "A hundred and sixty-eight.", { mood: 'closed' }],
    ['voice', "I was told a hundred and ninety.", { mood: 'neutral' }],
    ['pizarro', "Some had died. Some stayed. I sent Soto ahead.", { mood: 'closed' }],
    ['voice', "With how many?", { mood: 'neutral' }],
    ['pizarro', "I thought you had a man counting us.", { mood: 'stern' }],
  ],
  // CLUES: the fires from the other side; an Inca confesses to no man, only to the Sun (research 10 s.7); the question about morning.
  // The ride has to be seen before anyone can ask what it meant.
  cajamarca: [
    ['voice', "Did Soto say why the man never blinked?", { mood: 'neutral' }],
    ['pizarro', "Pride, he said.", { mood: 'closed' }],
    ['voice', "It may be that his eyes were full.", { mood: 'neutral' }],
    ['pizarro', "Nobody slept that night.", { mood: 'closed' }],
    ['voice', "No. One could see your fires.", { mood: 'neutral' }],
    ['pizarro', "We were shriven, every man. I saw to that.", { mood: 'pain' }],
    ['voice', "You tell it to a man. And then he knows it?", { mood: 'neutral' }],
    ['pizarro', "You should know.", { mood: 'closed' }],
    ['voice', "Yes. Tell me something else. Does your god come back in the morning?", { mood: 'neutral' }],
    ['pizarro', "He came back once. On the third day. It was enough.", { mood: 'stern' }],
  ],
  // CLUE: the hand.
  rescate: [
    ['voice', "Give me your hand. The one that was cut.", { mood: 'neutral' }],
    ['pizarro', "It healed. It was one of ours who did it.", { mood: 'closed' }],
    ['voice', "You put it between the sword and him.", { mood: 'neutral' }],
    ['pizarro', "I needed him alive.", { mood: 'stern' }],
    ['voice', "I know what you needed. I am asking about the hand.", { mood: 'neutral' }],
    ['pizarro', "It went by itself.", { mood: 'pain' }],
    ['voice', "Yes. I thought so.", { mood: 'neutral' }],
  ],
  // After the execution. CLUE: he will not absolve, and does not answer to 'priest'. Longest silence of the nine before line one.
  vilcaconga: [
    ['voice', "You have stopped.", { mood: 'neutral' }],
    ['pizarro', "I wept for him.", { mood: 'pain' }],
    ['voice', "Yes.", { mood: 'neutral' }],
    ['pizarro', "Then say it is forgiven.", { mood: 'pain' }],
    ['voice', "That is not mine to give.", { mood: 'neutral' }],
    ['pizarro', "You are a priest.", { mood: 'stern' }],
    ['voice', "There was a road, afterwards. South. Go on.", { mood: 'neutral' }],
  ],
  // CLUE: he was on his way there.
  cusco: [
    ['voice', "Slowly now. What could you see from the road?", { mood: 'neutral' }],
    ['pizarro', "You have never been to Cusco?", { mood: 'closed' }],
    ['voice', "Not as I meant to. I was on my way.", { mood: 'neutral' }],
    ['pizarro', "What kept you?", { mood: 'closed' }],
    ['voice', "I was asked to supper. Go on.", { mood: 'neutral' }],
  ],
  // CLUE: an Andean confessor crushed a red bead; in two pieces, the penitent is hiding something; in three, it is a good confession.
  // Hold three full seconds on black after the last line. Then one small church bell, and white morning.
  lima: [
    ['voice', "Is that all of it?", { mood: 'neutral' }],
    ['pizarro', "Yes.", { mood: 'closed' }],
    ['voice', "No. It has come in two pieces. There is one you are keeping.", { mood: 'neutral' }],
    ['pizarro', "It's dark. Is it late?", { mood: 'pain' }],
    ['voice', "It is a little after noon.", { mood: 'neutral' }],
    ['pizarro', "I can't feel the bed.", { mood: 'fear' }],
    ['voice', "You are not in a bed.", { mood: 'neutral' }],
    ['pizarro', "Who are you?", { mood: 'fear' }],
    ['voice', "There is only the morning left. It is a Sunday. You are up before the light, as always.", { mood: 'neutral' }],
  ],
};
export default SCRIPT;
