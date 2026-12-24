import canyon from './canyon';
import canyonRelief from './canyon.relief?url';
import cavern from './cavern';
import cavernRelief from './cavern.relief?url';

/** The home page shows a random one that suits the theme. Add new scenes here. */
export const scenes = [
  { scene: cavern, relief: cavernRelief },
  { scene: canyon, relief: canyonRelief },
];
