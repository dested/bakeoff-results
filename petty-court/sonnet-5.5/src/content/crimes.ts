import type { CrimePreset } from './types';

/**
 * The charge sheet. `text` is the plaintiff's accusation: past tense, first person, no subject.
 * `thing` is a noun that slots into "the {thing}" in other templates.
 */
export const CRIMES: CrimePreset[] = [
  // ---------------------------------------------------------------- FOOD
  { id: 'ate-my-fries', text: 'Ate my fries.', title: 'The Fries Incident', category: 'food', exhibit: 'fries', thing: 'fries', silly: 2 },
  { id: 'last-slice', text: 'Took the last slice and called it "quality control."', title: 'Quality Control', category: 'food', exhibit: 'pizza', thing: 'slice', silly: 2 },
  { id: 'empty-carton', text: 'Put the empty carton back in the fridge.', title: 'The Hollow Carton', category: 'food', exhibit: 'generic', thing: 'carton', silly: 2 },
  { id: 'one-bite', text: 'Said "just one bite." Returned the wrapper.', title: 'One Bite (Allegedly)', category: 'food', exhibit: 'generic', thing: 'burrito', silly: 2 },
  { id: 'double-dip', text: 'Double-dipped. At the party. Maintained eye contact.', title: 'The Double Dip', category: 'food', exhibit: 'generic', thing: 'dip', silly: 3 },
  { id: 'pepperoni-heist', text: 'Picked off every pepperoni and put the slice back.', title: 'The Pepperoni Heist', category: 'food', exhibit: 'pizza', thing: 'pizza', silly: 3 },

  // ---------------------------------------------------------------- TIME
  { id: 'on-my-way-shower', text: 'Said "on my way" from the shower.', title: 'The Shower ETA', category: 'time', exhibit: 'shower', thing: 'ETA', silly: 3 },
  { id: 'five-minutes', text: 'Said "five minutes" forty minutes ago.', title: 'Five-Minute Fiction', category: 'time', exhibit: 'phone', thing: 'five minutes', silly: 2 },
  { id: 'dinner-eventually', text: 'Arrived at 8:47 for a 7:30 dinner and asked what we ordered.', title: 'Dinner, Eventually', category: 'time', exhibit: 'receipt', thing: 'dinner', silly: 2 },
  { id: 'two-minutes-away', text: 'Said "two minutes away" from a different town.', title: 'The Two-Minute Commute', category: 'time', exhibit: 'phone', thing: 'ETA', silly: 3 },

  // ---------------------------------------------------------------- BORROW
  { id: 'charger-since-march', text: 'Has had my charger since March.', title: 'The Charger Situation', category: 'borrow', exhibit: 'charger', thing: 'charger', silly: 2 },
  { id: 'hoodie-rebrand', text: 'Borrowed my hoodie and started calling it "my hoodie."', title: 'The Hoodie Rebrand', category: 'borrow', exhibit: 'hoodie', thing: 'hoodie', silly: 2 },
  { id: 'tupperware-retrospective', text: 'Has had my Tupperware since 2023.', title: 'Tupperware: A Retrospective', category: 'borrow', exhibit: 'tupperware', thing: 'Tupperware', silly: 2 },
  { id: 'pen-exodus', text: 'Borrowed a pen. Left with the pen.', title: 'The Pen Exodus', category: 'borrow', exhibit: 'generic', thing: 'pen', silly: 1 },
  { id: 'folded-page', text: 'Returned my book with a whole page folded. Not the corner. The page.', title: 'The Folded Page', category: 'borrow', exhibit: 'generic', thing: 'book', silly: 2 },
  { id: 'umbrella-seasons', text: 'Borrowed my umbrella for one storm and kept it through four seasons.', title: 'The Umbrella Seasons', category: 'borrow', exhibit: 'generic', thing: 'umbrella', silly: 2 },

  // ---------------------------------------------------------------- CHAT
  { id: 'left-on-read', text: 'Left me on read.', title: 'Seen, Not Heard', category: 'chat', exhibit: 'phone', thing: 'message', silly: 2 },
  { id: 'voice-note', text: 'Sent a four-minute voice note that opened with "long story short."', title: 'The Four-Minute Note', category: 'chat', exhibit: 'speaker', thing: 'voice note', silly: 2 },
  { id: 'lone-k', text: 'Replied "k" to a whole paragraph.', title: 'The Lone Letter', category: 'chat', exhibit: 'phone', thing: 'reply', silly: 2 },
  { id: 'muted-chat', text: 'Muted the group chat, then asked what I missed.', title: 'Muted and Curious', category: 'chat', exhibit: 'generic', thing: 'group chat', silly: 2 },

  // ---------------------------------------------------------------- PLANS
  { id: 'hangout-hoax', text: 'Said "we should hang out" and didn\'t.', title: 'The Hangout Hoax', category: 'plans', exhibit: 'generic', thing: 'plans', silly: 2 },
  { id: 'rain-check', text: 'Cancelled an hour before. Said "rain check." It was sunny.', title: 'Rain Check, Clear Skies', category: 'plans', exhibit: 'generic', thing: 'rain check', silly: 2 },
  { id: 'maybe-era', text: 'Replied "maybe" to the invite. Then "maybe" to the reminder.', title: 'The Maybe Era', category: 'plans', exhibit: 'phone', thing: 'invite', silly: 2 },
  { id: 'try-to-make-it', text: 'Said "I\'ll try to make it." Did not try.', title: 'The Trying Phase', category: 'plans', exhibit: 'generic', thing: 'party', silly: 2 },

  // ---------------------------------------------------------------- SPACE
  { id: 'parking-spot', text: 'Parked in my spot.', title: 'The Parking Affair', category: 'space', exhibit: 'parking', thing: 'spot', silly: 2 },
  { id: 'full-recline', text: 'Reclined the whole flight.', title: 'The Full Recline', category: 'space', exhibit: 'seat', thing: 'seat', silly: 3 },
  { id: 'armrests', text: 'Took both armrests. With a single elbow.', title: 'The Armrest Annexation', category: 'space', exhibit: 'seat', thing: 'armrest', silly: 2 },
  { id: 'sofa-starfish', text: 'Starfished across the whole sofa on movie night.', title: 'The Sofa Land Grab', category: 'space', exhibit: 'generic', thing: 'sofa', silly: 2 },
  { id: 'two-inches', text: 'Moved my chair two inches and never moved it back.', title: 'Two Inches', category: 'space', exhibit: 'seat', thing: 'chair', silly: 1 },

  // ---------------------------------------------------------------- NOISE
  { id: 'aux-hour', text: 'Took the aux for an hour.', title: 'The Aux Coup', category: 'noise', exhibit: 'speaker', thing: 'aux', silly: 2 },
  { id: 'kazoo-road-trip', text: 'Brought a kazoo on the road trip. Used it.', title: 'The Kazoo Situation', category: 'noise', exhibit: 'speaker', thing: 'kazoo', silly: 3 },
  { id: 'live-commentary', text: 'Narrated the whole film out loud. Accurately.', title: 'Live Commentary', category: 'noise', exhibit: 'generic', thing: 'commentary', silly: 2 },
  { id: 'open-air-premiere', text: 'Played videos at full volume on the train. No headphones.', title: 'The Open-Air Premiere', category: 'noise', exhibit: 'speaker', thing: 'video', silly: 2 },
  { id: 'humming', text: 'Hummed one song through an entire grocery shop.', title: 'The Humming', category: 'noise', exhibit: 'generic', thing: 'humming', silly: 2 },

  // ---------------------------------------------------------------- SPOILERS
  { id: 'no-spoilers-spoilers', text: 'Said "no spoilers" and then did spoilers.', title: 'No Spoilers (Spoilers)', category: 'spoilers', exhibit: 'generic', thing: 'ending', silly: 3 },
  { id: 'finale-leak', text: 'Spoiled the finale with "oh, you hadn\'t seen it?"', title: 'The Finale Leak', category: 'spoilers', exhibit: 'generic', thing: 'finale', silly: 3 },
  { id: 'twist-tease', text: 'Said "oh, you\'re going to LOVE the twist." Then nothing else. For days.', title: 'The Twist Tease', category: 'spoilers', exhibit: 'generic', thing: 'twist', silly: 2 },
  { id: 'who-ends-up', text: 'Told me who ends up together. Before episode two.', title: 'Who Ends Up Together', category: 'spoilers', exhibit: 'phone', thing: 'ending', silly: 3 },

  // ---------------------------------------------------------------- TECH
  { id: 'ringtone-heist', text: 'Borrowed my phone to "check one thing" and changed my ringtone.', title: 'The Ringtone Heist', category: 'tech', exhibit: 'phone', thing: 'ringtone', silly: 3 },
  { id: 'wifi-coup', text: 'Changed the wifi password and told no one.', title: 'The Password Coup', category: 'tech', exhibit: 'generic', thing: 'wifi', silly: 2 },
  { id: 'screenshot-leak', text: 'Screenshotted my message and shared it "for context."', title: 'The Screenshot Leak', category: 'tech', exhibit: 'phone', thing: 'screenshot', silly: 2 },
  { id: 'unplugged-14', text: 'Unplugged my charger at 14% "for a second." The second was an hour.', title: 'The Unplugging', category: 'tech', exhibit: 'charger', thing: 'charger', silly: 2 },
  { id: 'login-loan', text: 'Used my streaming login for "one episode." It has been eight months.', title: 'The Login Loan', category: 'tech', exhibit: 'generic', thing: 'login', silly: 2 },

  // ---------------------------------------------------------------- MANNERS
  { id: 'good-mug', text: 'Used the good mug. The one on the high shelf. On a Tuesday.', title: 'The Good Mug', category: 'manners', exhibit: 'mug', thing: 'mug', silly: 2 },
  { id: 'microwave-fish', text: 'Microwaved fish in the shared kitchen at 9 a.m.', title: 'Fish Before Noon', category: 'manners', exhibit: 'fish', thing: 'fish', silly: 3 },
  { id: 'dishwasher-doctrine', text: 'Reloaded the dishwasher after I loaded it. In silence. With a sigh.', title: 'The Dishwasher Doctrine', category: 'manners', exhibit: 'generic', thing: 'dishwasher', silly: 2 },
  { id: 'basically-the-same', text: 'Said "basically the same thing" about two different things.', title: 'Basically the Same Thing', category: 'manners', exhibit: 'generic', thing: 'phrase', silly: 1 },
  { id: 'my-treat', text: 'Said "my treat" and then showed me the receipt.', title: 'My Treat (Itemised)', category: 'manners', exhibit: 'receipt', thing: 'receipt', silly: 2 },
  { id: 'door-moment', text: 'Let the door close on me. Maintained eye contact.', title: 'The Door Moment', category: 'manners', exhibit: 'generic', thing: 'door', silly: 2 },

  // ---------------------------------------------------------------- MISC
  { id: 'remote-caper', text: 'Hid the remote "as a bit." The bit lasted a week.', title: 'The Remote Caper', category: 'misc', exhibit: 'remote', thing: 'remote', silly: 3 },
  { id: 'birthday-fib', text: 'Told the waiter it was my birthday. It was not my birthday.', title: 'The Birthday Fib', category: 'misc', exhibit: 'generic', thing: 'birthday', silly: 3 },
  { id: 'bit-explained', text: 'Explained the bit.', title: 'The Bit, Explained', category: 'misc', exhibit: 'generic', thing: 'bit', silly: 2 },
  { id: 'early-laugh', text: 'Laughed before the punchline, then asked me to explain it.', title: 'The Early Laugh', category: 'misc', exhibit: 'generic', thing: 'joke', silly: 2 },
  { id: 'wrap-debate', text: 'Called a wrap "a sandwich" and refused to elaborate.', title: 'The Wrap Debate', category: 'misc', exhibit: 'generic', thing: 'wrap', silly: 2 },
];
