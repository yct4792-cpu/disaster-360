/* Every lesson: scene, each view / level / option, transport, diagrams, tabs, prediction, quiz,
   English with no Chinese left behind, and no sideways scrolling. ONLY=id,id limits the run. */
import {LESSONS, quizOf} from '../../src/content/lessons.js';

const settle = async p => { await p.waitForTimeout(120); await p.waitForFunction(() => !document.querySelector('.vp-status.busy'), null, {timeout: 90000}); };
const alertText = p => p.evaluate(() => document.querySelector('.vp-status.show[role="alert"]')?.textContent || '');
/* visible text and spoken labels that still contain Chinese while the language is English */
const leftovers = p => p.evaluate(() => {
  const cjk = /[\u3400-\u9fff]/, out = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const el = n.parentElement;
    if (!cjk.test(n.textContent) || !el || el.closest('[data-setlang],.langs,script,style,[hidden]')) continue;
    if (el.closest('option') || el.getClientRects().length) out.push(n.textContent.trim().slice(0, 40));
  }
  for (const e of document.querySelectorAll('[aria-label]')) if (!e.closest('[data-setlang],.langs') && cjk.test(e.getAttribute('aria-label'))) out.push('aria: ' + e.getAttribute('aria-label').slice(0, 40));
  return [...new Set(out)].slice(0, 6);
});
const overflow = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

export default async function ({s, newPage, check}) {
  const only = process.env.ONLY?.split(',');
  const p = await newPage();
  await p.addInitScript(() => localStorage.setItem('d360v2:motion', 'true'));
  await p.goto(s.base + 'v2/#/explore');
  for (const l of LESSONS) {
    const id = l.id;
    if (only && !only.includes(id)) continue;
    const bad = [];
    let step = 'open';
    try {
      p.errors.length = 0;
      await p.click('[data-setlang="bi"]');
      await p.evaluate(h => { location.hash = h; }, '#/d/' + id);
      await p.waitForSelector('.lesson .vp-layer canvas', {timeout: 90000});
      await settle(p);
      const counts = {};
      for (const [name, sel] of [['view', '.modes [data-mode]'], ['level', '.levels [data-level]'], ['option', '.opts [data-opt]']]) {
        step = name;
        const n = await p.locator(sel).count();
        counts[name] = n;
        for (let i = 0; i < n; i++) {
          await p.locator(sel).nth(i).click(); await settle(p);
          const a = await alertText(p); if (a) bad.push(`${name} ${i}: ${a}`);
          if (await p.locator(sel).nth(i).getAttribute('aria-pressed') !== 'true') bad.push(`${name} ${i} not marked as chosen`);
        }
      }
      step = 'transport';
      const scrub = p.locator('.scrub'), max = +(await scrub.getAttribute('max'));
      await scrub.fill(String(max)); await p.waitForTimeout(150);
      step = 'unfocused slider';
      const want = +(max * .4).toFixed(1);
      await p.evaluate(v => { document.activeElement?.blur(); const el = document.querySelector('.lesson .scrub'); el.value = v; el.dispatchEvent(new Event('input', {bubbles: true})); }, String(want));
      await p.waitForTimeout(150);
      if (Math.abs(+(await scrub.inputValue()) - want) > .3) bad.push(`slider without focus jumped back to ${await scrub.inputValue()}`);
      await scrub.fill(String(max)); await p.waitForTimeout(150);
      step = 'transport';
      await p.click('.replay'); await p.waitForTimeout(250);
      if (+(await scrub.inputValue()) > max / 2) bad.push('replay did not restart');
      await p.click('.play'); const t0 = await scrub.inputValue(); await p.waitForTimeout(500);
      if (await scrub.inputValue() !== t0) bad.push('pause did not hold the time');
      await scrub.fill(String((max / 2).toFixed(2))); await p.click('.back5');
      if (Math.abs(+(await scrub.inputValue()) - (max / 2 - 5)) > .3) bad.push('back 5 s is wrong');
      await p.selectOption('.speed', '0.25').catch(() => bad.push('no slow speed'));
      for (const sel of ['[data-zoom="0.84"]', '[data-zoom="1.18"]', '[data-reset]']) await p.click('.lesson ' + sel);
      await p.click('.lesson [data-cine]'); await p.waitForTimeout(200); await p.keyboard.press('Escape');
      if (await p.locator('.player.cinema').count()) bad.push('cinema mode did not close');

      step = 'diagram';
      await p.click('.lesson [data-dim]');
      await p.waitForSelector('.lesson .diagram svg', {timeout: 20000});
      const dv = await p.locator('.dviews [data-dview]').count();
      for (let i = 0; i < dv; i++) { await p.locator('.dviews [data-dview]').nth(i).click(); if (!(await p.locator('.diagram svg *').count())) bad.push('empty diagram ' + i); }
      await p.click('.lesson [data-dim]'); await p.waitForSelector('.lesson .vp-layer canvas', {timeout: 60000}); await settle(p);

      step = 'tabs';
      for (const tab of ['how', 'try', 'quiz', 'evidence', 'safety', 'learn']) {
        await p.click(`[data-tab="${tab}"]`);
        if ((await p.textContent('.panel')).trim().length < 30) bad.push('empty tab ' + tab);
      }
      for (const age of ['912', 'adv', '68']) await p.click(`.panel [data-age="${age}"]`);
      step = 'quiz';
      await p.click('[data-tab="try"]'); await p.click(`[data-guess="${l.predict[2]}"]`);
      if (!(await p.locator('.panel .result.good').count())) bad.push('prediction gives no answer');
      await p.click('[data-tab="quiz"]');
      const qs = quizOf(l);
      for (let i = 0; i < qs.length; i++) await p.click(`[data-q="${i}"][data-ans="0"]`);
      if (!(await p.textContent('.panel')).includes(`${qs.length} / ${qs.length}`)) bad.push('no full score shown');

      step = 'language';
      await p.click('[data-setlang="en"]');
      for (const tab of ['learn', 'how', 'try', 'quiz', 'evidence', 'safety']) {
        await p.click(`[data-tab="${tab}"]`);
        const left = await leftovers(p); if (left.length) bad.push(`Chinese left in English (${tab}): ${left.join(' / ')}`);
      }
      if (await overflow(p) > 1) bad.push('sideways scroll in English ' + await overflow(p));
      await p.click('[data-setlang="zh"]');
      if (await p.locator('.be:visible').count()) bad.push('English shown in Chinese mode');
      await p.click('[data-setlang="bi"]');
      if (await overflow(p) > 1) bad.push('sideways scroll in bilingual ' + await overflow(p));
      step = 'worksheet';
      await p.evaluate(h => { location.hash = h; }, '#/worksheet/' + id);
      await p.click('[data-key]');
      if (await p.locator('.paper').count() !== 2) bad.push('worksheet or answer key missing');

      const errs = p.errors.filter(e => !/GPU stall|GL Driver Message/.test(e));
      if (errs.length) bad.push(...errs.slice(0, 4));
      check(`${id}: all controls work (views ${counts.view}, levels ${counts.level}, options ${counts.option}, diagrams ${dv})`, !bad.length, [...new Set(bad)].slice(0, 6).join(' | '));
    } catch (e) {
      check(`${id}: all controls work`, false, `at ${step}: ${e.message.split('\n').slice(0, 2).join(' ')} ${bad.join(' | ')}`);
    }
  }
}
