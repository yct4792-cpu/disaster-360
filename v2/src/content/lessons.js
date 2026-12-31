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

/* Version 1 wrote a few table headings in Chinese only; give each an English partner. */
const HEADS = {
  '崩塌 Fall': ['崩塌', 'Fall'], '滑坡 Slide': ['滑坡', 'Slide'], '泥石流 Debris flow': ['泥石流', 'Debris flow'], '蠕动 Creep': ['蠕动', 'Creep'],
  '缓慢沉降型': ['缓慢沉降型', 'Slow sag'], '覆盖塌陷型': ['覆盖塌陷型', 'Cover collapse'],
  '河流洪水': ['河流洪水', 'River flood'], '山洪': ['山洪', 'Flash flood'], '城市内涝': ['城市内涝', 'City flood'], '冰湖溃决': ['冰湖溃决', 'Glacier lake burst'],
  '风速与范围': ['风速与范围', 'Wind and size'], '海底坡度': ['海底坡度', 'Seabed slope'], '潮汐': ['潮汐', 'Tide'],
  '云内': ['云内', 'Inside a cloud'], '云地': ['云地', 'Cloud to ground'], '云间': ['云间', 'Cloud to cloud'],
  '冻伤': ['冻伤', 'Frostbite'], '失温': ['失温', 'Hypothermia'],
  '浮尘': ['浮尘', 'Floating dust'], '扬沙': ['扬沙', 'Blowing sand'], '沙尘暴': ['沙尘暴', 'Sandstorm'], '强沙尘暴': ['强沙尘暴', 'Severe sandstorm'],
  '地下火': ['地下火', 'Ground fire'], '地表火': ['地表火', 'Surface fire'], '树冠火': ['树冠火', 'Crown fire'],
  '气象干旱': ['气象干旱', 'Weather drought'], '农业干旱': ['农业干旱', 'Farm drought'], '水文干旱': ['水文干旱', 'Water drought'], '社会经济干旱': ['社会经济干旱', 'Social drought'],
  '警戒 Level 1': ['警戒（1 级）', 'Alert (level 1)'], '热浪 Level 2': ['热浪（2 级）', 'Heatwave (level 2)'], '极端热浪 Level 3': ['极端热浪（3 级）', 'Extreme (level 3)'],
  '日食量': ['日食量', 'Eats per day']
};
for (const l of LESSONS) l.scale = {...l.scale, rows: l.scale.rows.map(([head, text]) => [HEADS[head] || head, text])};
