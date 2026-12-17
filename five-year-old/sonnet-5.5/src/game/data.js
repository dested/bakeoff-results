// What there is to find, and the order it turns up in.

export const PLACES = ['meadow', 'sea', 'sky', 'moon', 'candy'];

export const START = {
  places: ['meadow'],
  foods: ['strawberry', 'beans', 'apple', 'cupcake'],
  friends: ['frog'],
  hats: [],
};

// One of these arrives in a present bubble every time the rainbow fills up.
export const GIFTS = [
  { kind: 'hats', id: 'crown' },
  { kind: 'friends', id: 'duck' },
  { kind: 'places', id: 'sea', also: ['fish', 'octopus'] },
  { kind: 'foods', id: 'blueberry' },
  { kind: 'friends', id: 'pig' },
  { kind: 'foods', id: 'icecream' },
  { kind: 'places', id: 'sky', also: ['sheep'] },
  { kind: 'foods', id: 'broccoli' },
  { kind: 'hats', id: 'party' },
  { kind: 'friends', id: 'babycorn' },
  { kind: 'foods', id: 'popcorn' },
  { kind: 'friends', id: 'whale' },
  { kind: 'foods', id: 'chili' },
  { kind: 'places', id: 'moon', also: ['alien'] },
  { kind: 'hats', id: 'wizard' },
  { kind: 'friends', id: 'dragon' },
  { kind: 'foods', id: 'sock' },
  { kind: 'friends', id: 'crab' },
  { kind: 'hats', id: 'starglasses' },
  { kind: 'places', id: 'candy', also: ['bear'] },
  { kind: 'foods', id: 'donut' },
  { kind: 'hats', id: 'pirate' },
  { kind: 'friends', id: 'elephant' },
  { kind: 'foods', id: 'banana' },
  { kind: 'friends', id: 'mooncat' },
  { kind: 'hats', id: 'ducky' },
  { kind: 'foods', id: 'lemon' },
  { kind: 'friends', id: 'bird' },
  { kind: 'hats', id: 'propeller' },
  { kind: 'foods', id: 'rainbowcake' },
  { kind: 'friends', id: 'penguin' },
  { kind: 'hats', id: 'bow' },
  { kind: 'foods', id: 'watermelon' },
  { kind: 'hats', id: 'flowers' },
  { kind: 'foods', id: 'cheese' },
  { kind: 'hats', id: 'cowboy' },
  { kind: 'hats', id: 'chef' },
  { kind: 'hats', id: 'cake' },
];

export const PARTIES = ['bubbles', 'song', 'disco', 'snow', 'hearts'];

// home spot, size and voice of each friend
export const FRIEND_INFO = {
  frog: { place: 'meadow', spot: 'nearL', sound: 'frog', scale: 1.05 },
  duck: { place: 'meadow', spot: 'farL', sound: 'duck', scale: 0.82 },
  pig: { place: 'meadow', spot: 'farR', sound: 'pig', scale: 0.85 },
  octopus: { place: 'sea', spot: 'nearL', sound: 'octopus', scale: 1.05 },
  fish: { place: 'sea', spot: 'airL', sound: 'fish', scale: 0.95, floats: true },
  whale: { place: 'sea', spot: 'airR', sound: 'whale', scale: 1.05, floats: true },
  crab: { place: 'sea', spot: 'nearR', sound: 'crab', scale: 0.85 },
  sheep: { place: 'sky', spot: 'nearL', sound: 'sheep', scale: 1.0 },
  dragon: { place: 'sky', spot: 'nearR', sound: 'dragon', scale: 1.05 },
  bird: { place: 'sky', spot: 'airL', sound: 'bird', scale: 0.95, floats: true },
  alien: { place: 'moon', spot: 'nearL', sound: 'alien', scale: 1.0 },
  mooncat: { place: 'moon', spot: 'airR', sound: 'cat', scale: 1.0, floats: true },
  bear: { place: 'candy', spot: 'nearL', sound: 'giggle', scale: 1.0 },
  penguin: { place: 'candy', spot: 'farL', sound: 'penguin', scale: 0.95 },
  elephant: { place: 'candy', spot: 'farR', sound: 'elephant', scale: 0.95 },
  babycorn: { place: '*', spot: 'follow', sound: 'neigh', scale: 0.85 },
};

// What comes out the other end. `color`/`edge` paint the cloud.
export const FOOD_FX = {
  strawberry: { color: '#ff9cc8', edge: 'rgba(190,40,110,0.6)', sound: 'fart_sparkle', extra: 'hearts' },
  beans: { color: '#c9f27a', edge: 'rgba(90,130,30,0.6)', sound: 'fart_mega', extra: 'rainbow', mega: true },
  apple: { color: '#b4f28f', edge: 'rgba(50,130,60,0.6)', sound: 'fart_med', extra: 'apples' },
  cupcake: { color: '#ffd6f2', edge: 'rgba(160,60,170,0.55)', sound: 'fart_trumpet', extra: 'confetti' },
  blueberry: { color: '#a9c6ff', edge: 'rgba(50,70,170,0.6)', sound: 'fart_bubble', extra: 'bubbles', tint: 'blue' },
  icecream: { color: '#e4fbff', edge: 'rgba(60,140,190,0.6)', sound: 'fart_squeak', extra: 'snow', tint: 'ice' },
  chili: { color: '#ffae4a', edge: 'rgba(190,50,20,0.65)', sound: 'fart_big', extra: 'fire', tint: 'red' },
  broccoli: { color: '#b7dd55', edge: 'rgba(80,110,20,0.7)', sound: 'fart_wet', extra: 'stink', tint: 'green' },
  popcorn: { color: '#fff0c4', edge: 'rgba(170,120,30,0.6)', sound: 'popcorn', extra: 'popcorn' },
  donut: { color: '#ffc7a3', edge: 'rgba(160,80,40,0.6)', sound: 'fart_deep', extra: 'rings' },
  banana: { color: '#ffe96b', edge: 'rgba(170,120,10,0.6)', sound: 'fart_deep', extra: 'slide' },
  lemon: { color: '#f8ff7a', edge: 'rgba(130,140,10,0.65)', sound: 'fart_squeak', extra: 'squeaks' },
  rainbowcake: { color: '#d9b3ff', edge: 'rgba(110,50,170,0.6)', sound: 'fart_mega', extra: 'superrainbow', mega: true },
  watermelon: { color: '#ff8a9a', edge: 'rgba(170,30,60,0.6)', sound: 'fart_wet', extra: 'seeds' },
  cheese: { color: '#ffd24d', edge: 'rgba(170,100,0,0.65)', sound: 'fart_big', extra: 'stink' },
  sock: { color: '#d8c9e8', edge: 'rgba(90,70,120,0.6)', sound: 'bleh', extra: 'sock' },
};
