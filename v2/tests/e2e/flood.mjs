/* The mission from start to finish, and the fallback acceptance test from the brief. */
export default async function ({s, newPage, check, shot}) {
  for (const webgl of [true, false]) {
    const tag = webgl ? '3d' : '2d';
    const p = await newPage({webgl});
    await p.goto(s.base + 'v2/#/mission');
    await p.waitForSelector(webgl ? '.vp-layer canvas' : '.vp-layer svg', {timeout: 60000});
    check(`${tag}: mission opens`, await p.locator('.task h2').count() === 1);
    if (webgl) await shot(p, 'mobile-mission-1-look');
    await p.click('[data-act="next"]');
    check(`${tag}: cannot continue without a prediction`, await p.isDisabled('[data-act="next"]'));
    await p.click('[data-predict="B"]'); await p.click('[data-act="next"]');
    await p.click('[data-change="paved"]');
    await p.waitForTimeout(800);
    await p.click('[data-act="next"]');
    await p.waitForSelector('.hydro svg', {timeout: 60000});
    await p.click('[data-act="end"]');
    const outcome = await p.textContent('.outcome');
    check(`${tag}: outcome names a street`, /Street [ABC] flooded first/.test(outcome), outcome.slice(0, 80));
    check(`${tag}: gauge shows depth`, /[1-9]\d* cm/.test(await p.textContent('.gauge-val')));
    if (webgl) await shot(p, 'mobile-mission-4-run');
    await p.click('[data-act="next"]');
    await p.waitForFunction(() => /^\d+ min$/.test(document.querySelector('.clock')?.textContent || ''), null, {timeout: 60000});
    await p.click('[data-act="rewind"]');
    const clock = await p.textContent('.clock');
    check(`${tag}: rewind goes to first overflow`, parseInt(clock) > 0 && parseInt(clock) < 60, clock);
    if (webgl) await shot(p, 'mobile-mission-5-rewind');
    await p.click('[data-act="next"]');
    await p.waitForSelector(webgl ? '.vp-layer canvas' : 'svg[data-diagram="drain"]');
    await p.waitForTimeout(1500);
    if (webgl) await shot(p, 'mobile-mission-6-drain');
    await p.click('[data-act="next"]');
    await p.waitForTimeout(2500);
    check(`${tag}: comparison table has two runs`, await p.locator('table.compare tr').count() === 4);
    check(`${tag}: hydrograph has two lines`, await p.locator('.hydro polyline').count() === 2);
    if (!webgl) check('2d: two maps side by side', await p.locator('.pair svg').count() === 2);
    await shot(p, `mobile-mission-7-compare-${tag}`);
    await p.click('[data-act="next"]');
    await p.click('[data-answer="1"]');
    check(`${tag}: wrong answer is explained`, /no tide/.test(await p.textContent('.task .result')));
    await p.click('[data-answer="0"]');
    check(`${tag}: right answer offers retry`, await p.locator('[data-act="retry"]').count() === 1);
    const badge = await p.evaluate(() => JSON.parse(localStorage.getItem('d360v2:progress')).mission.done);
    check(`${tag}: mission saved`, badge === 1);
    await p.reload(); await p.waitForSelector('.task h2');
    check(`${tag}: reload keeps the place`, await p.locator('[data-act="retry"]').count() === 1);
    await p.click('[data-act="retry"]');
    check(`${tag}: retry restarts`, await p.locator('[data-act="skip"], [data-look="A"]').count() > 0);
    check(`${tag}: mission has no errors`, p.errors.length === 0, p.errors.slice(0, 4).join(' | '));
    await p.context().close();
  }

  /* brief acceptance: WebGL unavailable, #/d/tsunami, pick 28 m then the seabed section */
  const p = await newPage({webgl: false});
  await p.goto(s.base + 'v2/#/d/tsunami');
  await p.waitForSelector('svg[data-diagram]');
  await p.click('[data-level="3"]');
  const before = await p.innerHTML('.vp-layer');
  await p.click('[data-dview="1"]');
  check('fallback: seabed view changes the picture', (await p.innerHTML('.vp-layer')) !== before);
  await p.waitForTimeout(1500);
  check('fallback: progress moves', await p.evaluate(() => +document.querySelector('.scrub').value) > .5);
  for (let i = 0; i < 20; i++) { await p.click(`[data-level="${i % 4}"]`); await p.click(`[data-dview="${i % 2}"]`); }
  check('fallback: one diagram after 20 changes', await p.locator('.vp-layer svg[data-diagram]').count() === 1);
  check('fallback: at most one alert', await p.locator('[role="alert"]').count() <= 1);
  check('fallback: one status region', await p.locator('.vp-status').count() === 1);
  check('fallback: camera buttons hidden', await p.locator('.cam:visible').count() === 0);
  await p.locator('.scrub').fill('30');
  check('fallback: scrub moves to 30 s', /^30\//.test(await p.textContent('.clock')));
  check('fallback: no errors', p.errors.length === 0, p.errors.slice(0, 4).join(' | '));
  await shot(p, 'mobile-fallback-tsunami');
  await p.context().close();

  /* context lost while running */
  const q = await newPage();
  await q.goto(s.base + 'v2/#/d/urbanflood');
  await q.waitForSelector('.vp-layer canvas', {timeout: 60000});
  await q.waitForTimeout(2500);
  const t = await q.evaluate(() => +document.querySelector('.scrub').value);
  await q.evaluate(() => { const c = document.querySelector('.vp-layer canvas'); c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); });
  await q.waitForSelector('svg[data-diagram]', {timeout: 20000});
  check('context loss: diagram with a retry button', await q.locator('.vp-status.retry button').count() === 1 && await q.locator('.vp-layer canvas').count() === 0);
  check('context loss: place kept', await q.evaluate(() => +document.querySelector('.scrub').value) >= t - .1);
  await q.click('.vp-status.retry button');
  await q.waitForSelector('.vp-layer canvas', {timeout: 60000});
  await q.waitForTimeout(1000);
  check('context loss: retry restores 3D', await q.locator('.vp-layer svg').count() === 0 && await q.locator('.vp-status.show').count() === 0);
  await q.context().close();
}
