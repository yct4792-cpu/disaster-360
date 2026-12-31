/* All lessons in one shape: the 22 V1 entries (unchanged ids) with V2 layers, plus 12 added modules. */
import {D, CATS as C1, GOBAG} from './base.js';
import A from './aug_a.js';
import B from './aug_b.js';
import N from './new12.js';
import PREDICT from './predict.js';

export const CATS = {...C1, life: ['生物', 'Biological', '#5d7d2b']};
export {GOBAG};
const AUG = {...A, ...B};
const CAT_FIX = {locust: 'life'};
export const CORE_IDS = D.map(d => d.id);
export const ADDED_IDS = N.map(d => d.id);
export const LESSONS = [...D.map(d => ({...d, ...AUG[d.id], cat: CAT_FIX[d.id] || d.cat, added: false})), ...N.map(d => ({...d, added: true}))];
for (const l of LESSONS) l.predict = PREDICT[l.id];
export const BY = Object.fromEntries(LESSONS.map(l => [l.id, l]));

/* three questions each: the first from V1 (with a new explanation), two added */
export const quizOf = l => {
  const first = {q: l.quiz.q, a: l.quiz.a, why: l.why1};
  return [first, ...(l.q || []).map(([q, a, why]) => ({q, a, why}))];
};
/* priority order asked for in the brief */
export const PRIORITY = ['urbanflood', 'haze', 'rip', 'liquefaction'];
export const FLAGSHIP = ['tsunami', 'earthquake', 'volcano', 'cyclone'];

/* cause and effect between hazards */
export const LINKS = [
  ['earthquake', 'tsunami'], ['earthquake', 'landslide'], ['earthquake', 'liquefaction'], ['earthquake', 'rockfall'],
  ['volcano', 'lahar'], ['volcano', 'tsunami'],
  ['cyclone', 'surge'], ['cyclone', 'flood'], ['surge', 'erosion'],
  ['thunder', 'urbanflood'], ['thunder', 'tornado'], ['thunder', 'hail'], ['thunder', 'downburst'], ['thunder', 'waterspout'],
  ['urbanflood', 'flood'], ['flood', 'landslide'],
  ['avalanche', 'glof'], ['glof', 'flood'],
  ['drought', 'wildfire'], ['wildfire', 'haze'], ['drought', 'subsidence'], ['subsidence', 'flood'],
  ['heatwave', 'marineheat'], ['heatwave', 'drought'], ['drought', 'sandstorm'], ['rip', 'erosion']
];

export const MALAYSIA = [
  ['urbanflood', ['午后强雷雨常让城市街道几十分钟内积水。', 'Afternoon downpours can flood town streets within an hour.']],
  ['flood', ['东北季风期间，东海岸等地常发生大范围水灾。', 'The northeast monsoon often brings wide floods, especially on the east coast.']],
  ['landslide', ['丘陵开发区和雨季要留意山泥倾泻。', 'Watch hillside developments, especially in wet seasons.']],
  ['haze', ['干季的区域性火灾会把烟霾带到马来西亚。', 'Fires across the region in dry seasons can bring haze to Malaysia.']],
  ['tsunami', ['2004 年印度洋海啸影响到槟城和吉打。', 'The 2004 Indian Ocean tsunami reached Penang and Kedah.']],
  ['thunder', ['马来西亚雷暴和闪电非常频繁。', 'Lightning is very frequent in Malaysia.']],
  ['waterspout', ['槟城等沿海偶见水龙卷。', 'Waterspouts are sometimes seen off Penang and other coasts.']],
  ['erosion', ['多处海岸需要应对侵蚀。', 'Several stretches of coast are eroding.']],
  ['marineheat', ['珊瑚岛礁会受海水异常偏热影响。', 'Coral islands feel marine heatwaves.']],
  ['sinkhole', ['石灰岩地区和老旧管线要留意地陷。', 'Limestone areas and old pipes can lead to collapses.']]
];
