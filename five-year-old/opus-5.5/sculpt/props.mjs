// Every prop in the game, by name. Each returns a toy with a .mesh().
import { food } from './props-food.mjs';
import { hats } from './props-hats.mjs';
import { critters } from './props-critters.mjs';
import { land } from './props-land.mjs';
import { royal } from './props-royal.mjs';
export const props = { ...food, ...hats, ...critters, ...land, ...royal };
