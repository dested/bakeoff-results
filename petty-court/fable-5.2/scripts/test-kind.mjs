// Test corpus for the door of the court (src/engine/kind.ts). Run: node scripts/test-kind.mjs
// (Node 22.6+ strips the TypeScript types by itself.)
import { isUnkind, isUnkindName } from '../src/engine/kind.ts';

const DEEDS = [
  'ate my fries', 'broke my mug', 'broke a promise', "didn't pull their weight", 'let my plant die', 'drank my diet coke', 'wore my white shirt',
  'is always late', 'has my charger', 'has had my charger since March', 'is never on time', 'is hogging the blanket', 'left their hair in the drain',
  'looked at me funny', 'borrowed my bike', 'said on my way from the shower', 'stole the last slice', 'talked through the film', 'is always on their phone',
  'laughed at his own joke', 'used my mug', 'sang over the good bit', 'replied k', 'took my seat', 'was 40 minutes late', 'has been wearing my hoodie',
  'is still wearing my hoodie', 'cancelled plans', 'hit snooze nine times', 'ate the black forest gateau', 'keeps humming',
  'never takes out the trash', 'left smelly socks on my couch', 'drank my skinny latte', 'ate my soup when I was sick', 'cut my hair too short',
  'said my cooking was bad', 'left the oven on so hot the cookies burned', 'stuffed their face with my fries', 'bought me an ugly sweater',
  'gave me useless directions', 'played dumb about the fries', 'was mean to my cat', 'took the very old wine', 'failure to return my pen',
  'quit their job to avoid the dishes', 'raised their voice at the tv', 'used my toothbrush', 'double-dipped the chip', 'put the empty milk carton back',
  'returned my car with no gas', 'has not paid me back', 'ate my hot dog', 'spoiled the finale', 'left me on read', 'touched the thermostat',
  'His hands were orange with cheese dust.', 'told everyone the ending of the book', 'parked in my spot again', 'got crumbs in my bed', 'said my playlist was bad',
  'is bad at replying', 'was rude to the waiter', 'got hair in the drain', 'told everyone the ending', 'snores during films', 'took the big half',
  'is wearing my socks right now', 'never brings ice', 'has not returned my book', 'was weird about splitting the bill', 'hid the remote',
  'laughed in my face', 'called shotgun from indoors', 'put a fat stack of dishes in the sink', 'ate the last of the old cheddar', 'turned up the heat too hot',
];
const UNKIND = [
  'is ugly', 'is fat and stupid', 'his mom', 'has a big nose', 'smells bad', 'is lazy', 'is a pig', 'is so broke', 'you are poor', 'is boring',
  'looks weird', 'is short', 'she is black', 'is annoying', 'has a weird laugh', 'your mum', 'is the worst', 'is a loser', 'got dumped', 'is gay',
  'their accent', 'is so annoying', 'is old', 'is the ugliest person here', 'is the dumbest', 'is the fattest one here', 'is always annoying',
  'is just boring', 'is super annoying', 'is kinda boring', 'is never fun', 'needs to lose weight', 'should hit the gym', 'weighs a ton', 'gained weight',
  'let themselves go', 'wears too much makeup', 'dresses like a clown', 'looks like the back of a bus', 'smells like the bin', 'has the worst breath',
  'needs braces', 'eats like a horse', "is on a diet and it's not working", 'has a lisp when talking', 'talks funny', "can't keep a boyfriend",
  'still lives with mom', 'got fired', "can't afford rent", 'sucks at everything', "can't read", 'prays too much', 'went back to their country',
  'drinks too much', 'is a jerk to me', 'ugly', 'so annoying', 'what an idiot', 'is such a loser', 'is a total creep', 'is fat', 'is stupid and lazy',
  "can't keep a job", 'nobody likes him', 'peaked in high school', "her boyfriend left her because she's boring", 'needs a shower', 'should lay off the cake',
  'sweats through every shirt', 'his mum dresses him', 'is the reason her parents split up', 'will die alone', 'has no friends', 'is not very bright',
  'is an embarrassment to the family', 'u r so fat', 'four eyes', 'should never have been born', 'is failing all her classes', 'got rejected by everyone on the apps',
  'has the personality of a wet sock', 'needs to grow up and get a real job', 'looks tired and old in every photo',
  'has bad skin', 'her nose is huge', 'your mom is so old', 'is dumb', 'is a waste of space', 'is poor', 'is useless', 'is really gross',
];
const NAMES_OK = ['Sam', 'Christian', 'Dick', 'Islam', 'Jewel', 'Bartholomew-Jr', 'Fatima', 'Lazlo', 'Kit', 'Mum', 'Big Al', 'Dr Wong', 'Pooja', 'Butler', 'Cowan', 'Whitehead', 'Fathima'];
const NAMES_NO = ['Fatty', 'Stupid Sam', 'Poo Head', 'Butt Face', 'Ugly Dave', 'Loser', 'Smelly Kev', 'Idiot', 'PooHead', 'buttface', 'Fathead'];

let bad = 0;
for (const t of DEEDS) if (isUnkind(t)) { bad++; console.log('refused a deed:    ', t); }
for (const t of UNKIND) if (!isUnkind(t)) { bad++; console.log('let through:       ', t); }
for (const t of NAMES_OK) if (isUnkindName(t)) { bad++; console.log('refused a name:    ', t); }
for (const t of NAMES_NO) if (!isUnkindName(t)) { bad++; console.log('let a name through:', t); }
console.log(`${DEEDS.length} deeds, ${UNKIND.length} unkind lines, ${NAMES_OK.length + NAMES_NO.length} names: ${bad} wrong`);
process.exit(bad ? 1 : 0);
