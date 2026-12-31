/* A teaching cyclone crossing a coast, using Holland's (1980) pressure and wind profile.
   The sea is in the south, land in the north, northern hemisphere (winds turn anticlockwise).
   Surge is a simple estimate from onshore wind and low pressure; not a forecast. */
export const HOURS = 12, SPEED = 5;                      // storm moves north at 5 m/s
export const VMAX = [33, 43, 50, 58, 70];                // m/s for categories 1 to 5
export const RMAX = 30, COAST_Y = 0, TOWN_Y = 4;         // km
export const TOWNS = {on: 0, right: 40, left: -40};      // km east of the track
const RHO = 1.15, B = 1.5, F = 4.5e-5, PN = 1010;
export const deltaP = cat => VMAX[cat] ** 2 * RHO * Math.E / B / 100;          // hPa
export const centre = hours => [0, -140 + SPEED * 3.6 * hours];                // km

export function gradientWind(rKm, cat) {
  const r = Math.max(.5, rKm) * 1000, x = Math.pow(RMAX * 1000 / r, B), dp = deltaP(cat) * 100;
  return Math.sqrt(B / RHO * x * dp * Math.exp(-x) + (r * F / 2) ** 2) - r * F / 2;
}
export const pressureAt = (rKm, cat) => PN - deltaP(cat) * (1 - Math.exp(-Math.pow(RMAX / Math.max(.5, rKm), B)));

/* wind vector (east, north) in m/s at a place and time, including inflow and the storm's own motion */
export function windAt(x, y, hours, cat) {
  const [cx, cy] = centre(hours), dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) || .001;
  const v = gradientWind(r, cat), inflow = 20 * Math.PI / 180;
  const tx = -dy / r, ty = dx / r, ix = -dx / r, iy = -dy / r;
  const share = Math.min(1, r / RMAX) * Math.exp(-Math.max(0, r - RMAX) / 250);
  return [v * (tx * Math.cos(inflow) + ix * Math.sin(inflow)), v * (ty * Math.cos(inflow) + iy * Math.sin(inflow)) + SPEED * .6 * share];
}
export function rainAt(x, y, hours, cat) {
  const [cx, cy] = centre(hours), r = Math.hypot(x - cx, y - cy);
  if (r < RMAX * .55) return 2 * r / RMAX;
  const eyewall = (18 + cat * 6) * Math.exp(-(((r - RMAX * 1.1) / 18) ** 2));
  const bands = 14 * Math.exp(-r / 160) * Math.max(0, .5 + .5 * Math.sin(r / 14 - Math.atan2(y - cy, x - cx) * 2));
  return eyewall + bands * Math.min(1, r / (RMAX * 2));
}
/* sea level above normal at the coast (m): wind pushing water ashore plus the low-pressure bulge */
export function surgeAt(x, hours, cat) {
  const [cx, cy] = centre(hours), r = Math.hypot(x - cx, COAST_Y - cy);
  const onshore = windAt(x, COAST_Y, hours, cat)[1];
  return Math.sign(onshore) * 1.2e-3 * onshore * onshore + .01 * (PN - pressureAt(r, cat));
}
export function station(place, hours, cat) {
  const x = TOWNS[place], [u, v] = windAt(x, TOWN_Y, hours, cat), [cx, cy] = centre(hours), r = Math.hypot(x - cx, TOWN_Y - cy);
  return {u, v, speed: Math.hypot(u, v), from: (Math.atan2(-u, -v) * 180 / Math.PI + 360) % 360, pressure: pressureAt(r, cat), rain: rainAt(x, TOWN_Y, hours, cat), surge: surgeAt(x, hours, cat), r};
}
export const COMPASS = [['北', 'N'], ['东北', 'NE'], ['东', 'E'], ['东南', 'SE'], ['南', 'S'], ['西南', 'SW'], ['西', 'W'], ['西北', 'NW']];
export const compass = deg => COMPASS[Math.round(deg / 45) % 8];
