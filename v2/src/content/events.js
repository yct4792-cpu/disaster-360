/* Every historical row from V1 (90), with its audit record laid on top. A row with no record stays
   "unverified" and its figure is not shown. Records live in audit.js. */
import {D} from './base.js';
import {AUDIT} from './audit.js';

export const keyOf = (hazard, year, en) => `${hazard}|${year}|${en}`;
export const EVENTS = D.flatMap(d => d.events.map((e, i) => {
  const [year, name, lat, lon, v1value, wiki] = e;
  const a = AUDIT[keyOf(d.id, year, name[1])] || {};
  return {
    id: `${d.id}-${i + 1}`, hazard: d.id, year, date: a.date || String(year), name: a.name || name, lat, lon,
    coord: a.coord || ['示意位置（地图标注点）', 'Approximate map marker'], scope: a.scope || null,
    measure: a.measure || ['数字', 'Figure'], value: a.value || null, unit: a.unit || '',
    status: a.status || 'unverified', parent: a.parent || null, publisher: a.publisher || '', url: a.url || '',
    asof: a.asof || '', reviewed: a.reviewed || '', note: a.note || null, search: wiki, v1value
  };
}));
