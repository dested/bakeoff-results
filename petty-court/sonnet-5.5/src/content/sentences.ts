import type { Category } from '@/types';
import type { SentenceT } from './types';

/**
 * Sentences: small, wholesome, voluntary acts of repair or silliness. Imperative, addressed to the convicted.
 * Every one is doable alone in under ~15 minutes (or a one-line text) and costs no more than a snack.
 * Vars: {P} (the wronged plaintiff) {D} (the convicted) {thing}. Possessives are avoided on purpose ("You's").
 */
export const SENTENCES: Record<Category, SentenceT[]> = {
  food: [
    { text: 'Replace what was taken. Same size. Present it on a plate, with a small bow.', short: 'Replacement + bow', effort: 'small' },
    { text: 'Write a five-star review of the {thing}. Send it to {P}. Mention the ambience.', short: 'Five-star review', effort: 'tiny' },
    { text: 'Give the {thing} a proper farewell speech (30 seconds, no notes).', short: 'Farewell speech', effort: 'small' },
    { text: "Text {P}: 'Next time, you get the first bite.' Then mean it.", short: 'First-bite pledge', effort: 'tiny' },
    { text: 'Announce your next snack out loud, like a game-show host. Share one bite with someone nearby. Or a houseplant.', short: 'Game-show snack', effort: 'small' },
    { text: 'Draw {P} a tiny menu. Three items. One of them is an apology. Send a photo.', short: 'Handmade menu', effort: 'medium' },
    { text: "Make a snack. Photograph it beside a napkin reading 'Compliments of the defendant.' Send it to {P}.", short: 'Snack, with ceremony', effort: 'medium' },
    { text: 'Hold a one-minute silence for the {thing}. End it with one very small clap.', short: 'Minute of silence', effort: 'tiny' },
  ],
  time: [
    { text: "Text {P}: 'Next time I'll be five minutes early. Hold me to it.' Do not take it back.", short: 'Early-bird pledge', effort: 'tiny' },
    { text: "Set an alarm called 'The court was right.' Let it ring once. Smile at it.", short: 'Named alarm', effort: 'tiny' },
    { text: "Apologise to {P} as a weather report: 'Sunny, with a strong chance of punctuality.'", short: 'Weather-report apology', effort: 'small' },
    { text: 'Be early to the next thing you do. Photograph the clock. Send it to {P}.', short: 'Early-bird photo', effort: 'small' },
    { text: "Offer {P} a five-minute IOU: 'I owe you five minutes. Pick any five.' Text it.", short: 'Five-minute IOU', effort: 'tiny' },
    { text: 'Write a 20-second apology. Read it aloud with a stopwatch. Send {P} the time.', short: 'Timed apology', effort: 'small' },
    { text: "Text {P} a real arrival time for next time. Add a little padding. Say 'thank you for your patience.'", short: 'Honest ETA', effort: 'tiny' },
    { text: "Write a one-line poem about 'five minutes.' Text it to {P}. Sign it with a flourish.", short: 'Ode to five minutes', effort: 'small' },
  ],
  borrow: [
    { text: "Photograph the {thing}, looking well-loved. Text {P}: 'Safe and sound. Return date?'", short: 'Safe-and-sound photo', effort: 'tiny' },
    { text: 'Return the {thing} in a gift bag. Any bag. Tissue paper optional but encouraged.', short: 'Gift-bag return', effort: 'small' },
    { text: "Write a one-page 'Certificate of Borrowing' for the {thing}. Sign it. Send {P} a photo.", short: 'Certificate of Borrowing', effort: 'medium' },
    { text: 'Text {P} a real return date for the {thing}. Put it in your calendar. Send a screenshot.', short: 'Real return date', effort: 'small' },
    { text: 'Return it with interest: one sincere, specific compliment about {P}. Text it.', short: 'Return with interest', effort: 'small' },
    { text: "Draft a 'Lending Policy' in three rules. Rule three: 'Be kind to the {thing}.' Send it to {P}.", short: 'Lending policy', effort: 'medium' },
    { text: 'Say goodbye to the {thing} out loud. Thirty seconds. Then send {P} a photo of the handover plan.', short: 'Goodbye + plan', effort: 'small' },
    { text: 'Tidy it up before it goes back. A wipe, a fold, a bow. Photograph the finished look.', short: 'Pre-return polish', effort: 'small' },
  ],
  chat: [
    { text: 'Reply to {P} in full sentences. Punctuation required. Greetings encouraged.', short: 'Full-sentence reply', effort: 'tiny' },
    { text: "Send {P} a ten-second voice note. Contents: 'Hi. Sorry. That's all.'", short: 'Ten-second apology', effort: 'tiny' },
    { text: "Text {P} the best photo on your phone that isn't of you. No explanation.", short: 'Photo, no context', effort: 'tiny' },
    { text: "Write {P} a three-line poem about the word 'seen.' Send it.", short: "Poem about 'Seen'", effort: 'small' },
    { text: 'Ask {P} one real question. Then read the whole answer. Slowly.', short: 'One real question', effort: 'small' },
    { text: "Send {P} a very short voice note that says only 'I heard you.'", short: 'I heard you', effort: 'tiny' },
    { text: "Text yourself 'k.' Feel it. Then send {P} a full, warm reply.", short: "The 'k' lesson", effort: 'small' },
    { text: "Watch the typing dots for ten seconds. Then actually say something to {P}.", short: 'Beat the typing dots', effort: 'small' },
  ],
  plans: [
    { text: "Pick a real date with {P}. Send a calendar invite titled 'The Overdue Hangout.'", short: 'Overdue-hangout invite', effort: 'small' },
    { text: "Write a Promissory Note for one hangout. Sign it. Photograph it. Send it to {P}.", short: 'Promissory note', effort: 'medium' },
    { text: "Text {P} three real dates and let {P} choose. Say 'we will,' not 'we should.'", short: 'Three real dates', effort: 'small' },
    { text: "Plan a pretend event for {P} on paper: venue, snacks, dress code ('smug'). Send it.", short: 'Pretend event plan', effort: 'medium' },
    { text: "Send {P} a photo of your shoes, ready by the door. Caption: 'Rehearsal.'", short: 'Shoes at the door', effort: 'tiny' },
    { text: "RSVP 'yes' to something you've been 'maybe'-ing. Tell {P} you did it.", short: 'Commit to a yes', effort: 'small' },
    { text: "Write 'WE WILL' on a sticky note. Put it where you'll see it. Text {P} a photo.", short: 'We-will note', effort: 'tiny' },
    { text: 'Text {P} one specific idea for a hangout. Include a snack. Include a time.', short: 'One specific idea', effort: 'small' },
  ],
  space: [
    { text: "Make a small 'Reserved' sign out of paper. Send {P} a photo of it on a seat.", short: 'Reserved sign', effort: 'small' },
    { text: 'Offer your favourite seat to the next person you see. Or to a houseplant. Announce it formally.', short: 'Seat offer', effort: 'tiny' },
    { text: 'Draw a map of the shared space with a polite zone for {P}. Label it. Send it.', short: 'Map of the polite zone', effort: 'medium' },
    { text: 'Sit in the smallest chair you own for two minutes. Reflect on the situation.', short: 'Smallest-chair reflection', effort: 'small' },
    { text: "Text {P}: 'I'll leave things better than I found them.' Then tidy one thing.", short: 'Tidy pledge', effort: 'small' },
    { text: "Stand in the exact spot you took. Say 'I see now.' Take one step back. Bow.", short: 'The step back', effort: 'tiny' },
    { text: "Look at the {thing} and say 'It was never mine.' Dramatically. Text {P} the same.", short: 'It was never mine', effort: 'tiny' },
    { text: 'Leave the next shared space you enter a little tidier. Text {P} a photo.', short: 'Tidier than found', effort: 'small' },
  ],
  noise: [
    { text: 'Spend ten minutes in total silence. Write {P} one sentence about what you heard.', short: 'Ten minutes, quiet', effort: 'medium' },
    { text: "Make a playlist called 'Sorry, {P}' with five songs that {P} would love. Send the link.", short: 'Apology playlist', effort: 'medium' },
    { text: "Text {P}: 'The aux is yours next time. All of it.' Do not take it back.", short: 'Aux hand-over', effort: 'tiny' },
    { text: 'Perform a one-minute mime apology. Photograph the finale. Send it to {P}.', short: 'Mime apology', effort: 'small' },
    { text: 'Whisper your next three sentences. Make one of them an apology to {P}.', short: 'Whisper mode', effort: 'small' },
    { text: 'Record a ten-second apology in your quietest voice. Send it to {P}.', short: 'Quiet apology', effort: 'tiny' },
    { text: 'Hum a gentle lullaby, softly, for sixty seconds. Dedicated to the {thing}.', short: 'Dedicated lullaby', effort: 'small' },
    { text: 'Give {P} a silent standing ovation. Film it (silent). Send it.', short: 'Silent ovation', effort: 'small' },
  ],
  spoilers: [
    { text: "Text {P}: 'Spoiler alert: you were right.' Nothing else.", short: 'Kind spoiler', effort: 'tiny' },
    { text: "Cover your ears and say 'la la la' for fifteen seconds. Then text {P}: 'Now we're even.'", short: 'La-la-la penance', effort: 'small' },
    { text: "Spoil one nice thing for {P}: say what you'll bring next time. In writing.", short: 'Nice spoiler', effort: 'small' },
    { text: "Write a 'No Spoilers' pledge on a card. Seal it. Open nothing. Send {P} a photo.", short: 'No-spoilers pledge', effort: 'medium' },
    { text: "Warn {P} loudly: 'Spoiler: the sun rises tomorrow.' Then stop. Full stop.", short: 'Harmless spoiler', effort: 'tiny' },
    { text: 'Recommend something to {P} in two sentences. Zero plot. All feeling.', short: 'Spoiler-free pitch', effort: 'small' },
    { text: 'Describe your favourite film using only emotions. No plot. Send it to {P}.', short: 'Emotions only', effort: 'small' },
    { text: "Send {P} a plain 'Surprise! Hi.' No plot twist. No second act.", short: 'Surprise hello', effort: 'tiny' },
  ],
  tech: [
    { text: "Fix one small tech thing for {P}: send a tip, a link, or the classic 'have you tried restarting it.'", short: 'One small fix', effort: 'small' },
    { text: 'Send {P} a screenshot of something lovely (a sunset, a cat, a ham sandwich). No context.', short: 'Lovely screenshot', effort: 'tiny' },
    { text: 'Silence your phone for fifteen minutes, in honour of {P}.', short: 'Fifteen quiet minutes', effort: 'small' },
    { text: "Write the Terms of Service for your apology: three clauses, one is 'snacks.' Send it.", short: 'Apology T&Cs', effort: 'medium' },
    { text: "Turn it off and on again. Yourself. One big breath. Then text {P}: 'I'm back.'", short: 'Restart yourself', effort: 'tiny' },
    { text: 'Back up one nice thing for {P}: a photo, a recipe, a joke. Send it. Now it is safe.', short: 'Safe backup', effort: 'tiny' },
    { text: 'Rename {P} in your phone to something kind. Send a screenshot.', short: 'Kind contact name', effort: 'small' },
    { text: "Clear ten old photos from your phone. Announce: 'Storage freed in honour of the court.'", short: 'Phone tidy', effort: 'small' },
  ],
  manners: [
    { text: 'Write {P} a formal thank-you note, on paper, for no reason. Send a photo.', short: 'Formal thank-you note', effort: 'medium' },
    { text: "Wash one dish that isn't yours. Dry it. Bow slightly.", short: 'One dish, one bow', effort: 'small' },
    { text: "Say 'after you' to the next door you meet. Say it with feeling.", short: 'The gracious door', effort: 'tiny' },
    { text: 'Tell a mug (any mug) it is valued. Out loud. Sincerely.', short: 'Mug appreciation', effort: 'tiny' },
    { text: "Practise a gracious 'thank you' three times in a mirror. Send {P} your best take.", short: 'Practised thanks', effort: 'small' },
    { text: "Write 'The court was right' on a napkin. Add a small drawing. Send {P} a photo.", short: 'Napkin note', effort: 'medium' },
    { text: "Tidy one small thing. Leave a note: 'Compliments of the Court.'", short: 'Compliments of the court', effort: 'small' },
    { text: 'Say please and thank you to a vending machine. Or a toaster. Mean it.', short: 'Polite to objects', effort: 'tiny' },
  ],
  misc: [
    { text: 'Draw a three-panel comic of the incident. Make the hero noble. Send it to {P}.', short: 'Three-panel comic', effort: 'medium' },
    { text: "Stand up and say 'I regret nothing.' Sincerely. Then add: 'Some.'", short: 'I regret nothing (some)', effort: 'tiny' },
    { text: 'Tell {P} the whole story in under a minute, as a breaking-news bulletin.', short: 'Breaking-news bulletin', effort: 'small' },
    { text: "Give {P} a sincere compliment disguised as a legal ruling: 'The court finds you wonderful.'", short: 'Compliment as ruling', effort: 'small' },
    { text: 'Write the incident as a haiku. Seventeen syllables. Count them. Send it to {P}.', short: 'Incident haiku', effort: 'small' },
    { text: 'Narrate the next thing you do like a nature documentary. Sixty seconds.', short: 'Nature-doc narration', effort: 'small' },
    { text: 'Take a bow in the direction of {P}. Quiet. Humble. Brief.', short: 'A small bow', effort: 'tiny' },
    { text: 'Write a one-sentence apology in the voice of a medieval herald. Send it to {P}.', short: 'Herald apology', effort: 'small' },
  ],
};

/** Work for any crime. Vars: {P} {D}. */
export const SENTENCES_ANY: SentenceT[] = [
  { text: "Text {P}: 'The court was right.' Do not elaborate.", short: 'The court was right', effort: 'tiny' },
  { text: 'Read {P} a one-minute apology, in the voice of a nature documentary.', short: 'Nature-doc apology', effort: 'small' },
  { text: 'Give {P} a compliment so specific it could stand trial.', short: 'Compliment with details', effort: 'tiny' },
  { text: 'Send {P} a photo of something that reminds you of {P}. No caption.', short: 'Photo, no caption', effort: 'tiny' },
  { text: "Make {P} a tiny certificate reading 'Wronged, Officially.' Sign it. Send a photo.", short: 'Certificate of Wronged', effort: 'medium' },
  { text: 'Perform a dramatic reading of the charge. One take. Voice note to {P}.', short: 'Dramatic reading', effort: 'small' },
  { text: "Hold a twenty-second moment of silence for the incident. Then text {P}: 'Moment held.'", short: 'Moment held', effort: 'small' },
  { text: "Write 'Sorry' on a sticky note. Add one tasteful doodle. Photograph it for {P}.", short: 'Sorry sticky note', effort: 'small' },
  { text: 'Do one small kind thing for {P} that costs nothing and takes five minutes. Surprise counts.', short: 'Mystery kindness', effort: 'small' },
  { text: "Say 'my bad' to {P} in three voices: opera, robot, whisper. Send the best take.", short: 'Three-voice apology', effort: 'small' },
  { text: "Award {P} the title 'Honorary Winner of the Court.' Announce it by text, with fanfare.", short: 'Honorary winner', effort: 'tiny' },
  { text: "Take a ceremonial lap of the room, saying 'The court was right' three times.", short: 'Ceremonial lap', effort: 'tiny' },
  { text: 'Write a one-star review of the incident and a five-star review of {P}. Send both.', short: 'Two reviews', effort: 'medium' },
  { text: "Bow in the general direction of {P}. Say 'sorry' out loud. Mean it.", short: 'A directional bow', effort: 'tiny' },
  { text: "Draw {P} a cake. It doesn't need to be good. Caption: 'Compliments of the court.'", short: 'Cake drawing', effort: 'small' },
  { text: "Write {P} a limerick about the incident. Five lines. Rhyme if you can.", short: 'Incident limerick', effort: 'medium' },
  { text: 'Send {P} a thank-you for something unrelated and nice. Surprise attack.', short: 'Unrelated thank-you', effort: 'tiny' },
];

/** The PLAINTIFF lost badly. A light, kind, funny sour-grapes sentence for the plaintiff. Vars: {D} (the defendant, who won) {thing}. */
export const SENTENCES_FRIVOLOUS: SentenceT[] = [
  { text: "Text {D}: 'The court says I overreacted. The court is correct.' Add a heart, however you can.", short: 'Overreaction confession', effort: 'tiny' },
  { text: "Send {D} a photo of a snack, captioned: 'Peace offering. No hard feelings.'", short: 'Peace-offering snack', effort: 'tiny' },
  { text: "Tell a plant, out loud: 'I might have been a little petty.' Wait for the plant to forgive you.", short: 'Confess to a plant', effort: 'small' },
  { text: "Write 'I filed over the {thing}' on a card. Put it in a drawer. Close the drawer gently.", short: 'Card in a drawer', effort: 'small' },
  { text: "Draw a medal for {D}: 'Acquitted, Gracefully.' Send a photo.", short: 'Acquittal medal', effort: 'small' },
  { text: "Give a thirty-second sour-grapes speech to a mirror. End with 'Congratulations, I suppose.'", short: 'Sour-grapes speech', effort: 'small' },
  { text: "Send {D} a drawing of a trophy. Caption: 'You win. Barely.'", short: 'Trophy for the winner', effort: 'small' },
  { text: "Admit, in one sentence, that the {thing} business was 'probably fine.' Send it to {D}.", short: 'Probably fine', effort: 'tiny' },
  { text: "Say 'good game' to {D}, out loud, with a handshake in the air.", short: 'Good game', effort: 'tiny' },
  { text: "Eat a grape (or something grape-adjacent). Declare: 'Sweeter than expected.'", short: 'Grapes, reconsidered', effort: 'tiny' },
];

/** Extra sentence for an appeal that backfired. Vars: {P} {D} {thing}. */
export const SENTENCES_CONTEMPT: SentenceT[] = [
  { text: "Write 'I appealed. It did not go well.' on a sticky note. Put it somewhere private. Smile at it.", short: 'Private sticky note', effort: 'small' },
  { text: "Bow to the nearest door and say 'Your Honour, I overdid it.'", short: 'Bow to a door', effort: 'tiny' },
  { text: 'Send {P} one more apology, shorter than the first. Five words, maximum.', short: 'Five-word apology', effort: 'tiny' },
  { text: "Text yourself: 'The court was patient.' Read it twice, slowly.", short: 'Note to self', effort: 'tiny' },
  { text: "Take a ceremonial step back. Then another. Then say 'The court may proceed.'", short: 'Two steps back', effort: 'tiny' },
  { text: "Draw the gavel. Make it slightly bigger than it should be. Label it 'Correct.'", short: 'Portrait of the gavel', effort: 'small' },
  { text: "Write the word 'overruled' ten times in your best handwriting. Admire it.", short: 'Ten overruleds', effort: 'small' },
  { text: "Perform a three-second dramatic gasp at your own appeal. Then text {P}: 'Fair.'", short: "Gasp, then 'Fair.'", effort: 'tiny' },
  { text: "Dedicate your next snack to the court. Announce it aloud: 'For the Court.'", short: 'Snack for the court', effort: 'tiny' },
];
