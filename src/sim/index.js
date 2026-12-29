/* every simulation, by id */
import * as geo from './geo.js';
import * as water from './water.js';
import * as wind from './wind.js';
import * as heat from './heat.js';
import * as space from './space.js';

export const SIMS = Object.fromEntries(Object.values({...geo, ...water, ...wind, ...heat, ...space}).filter(s => s && s.build && s.stages).map(s => [s.id, s]));
