/* Lazy scene registry: each family is its own chunk, loaded only when a lesson that needs it opens. */
const fam = {
  geo: () => import('./geo.js'), water: () => import('./water.js'), wind: () => import('./wind.js'),
  heat: () => import('./heat.js'), space: () => import('./space.js'), flood: () => import('./flood_scene.js'),
  n1: () => import('./new_ground.js'), n2: () => import('./new_sky.js'), n3: () => import('./new_water.js')
};
const flagship = {tsunami: () => import('./flag_tsunami.js'), earthquake: () => import('./flag_quake.js'), volcano: () => import('./flag_volcano.js'), cyclone: () => import('./flag_cyclone.js')};
const WHERE = {
  earthquake: 'geo', volcano: 'geo', landslide: 'geo', avalanche: 'geo', sinkhole: 'geo',
  tsunami: 'water', flood: 'water', surge: 'water', limnic: 'water',
  tornado: 'wind', cyclone: 'wind', thunder: 'wind', hail: 'wind', blizzard: 'wind', icestorm: 'wind', sandstorm: 'wind',
  wildfire: 'heat', drought: 'heat', heatwave: 'heat', locust: 'heat',
  asteroid: 'space', solar: 'space',
  liquefaction: 'n1', subsidence: 'n1', rockfall: 'n1', lahar: 'n1',
  haze: 'n2', downburst: 'n2', waterspout: 'n2',
  rip: 'n3', glof: 'n3', erosion: 'n3', marineheat: 'n3'
};
export async function sceneFor(id) {
  if (id === 'urbanflood') { const [f, m] = await Promise.all([fam.flood(), import('../app/flood_items.js')]); return m.lessonItem(f); }
  const f = WHERE[id];
  if (!flagship[id] && !f) return null;
  const mod = await (flagship[id] || fam[f])();
  const scn = Object.values(mod).find(s => s && s.id === id && s.build);
  return scn ? {scn} : null;
}
