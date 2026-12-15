const assert = require('node:assert/strict');

// X sometimes removes the entire promoted list item after the initial render.
// Its next organic reply then occupies the former ad's index.
module.exports = async function checkRemovedAd(page, popup) {
  const go = path => page.evaluate(path => history.pushState({}, '', path), path);
  const settle = () => page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const byline = handle => `<div data-anchor-to-hovered-child><a href="/${handle}">${handle}</a>` +
    `<a href="/${handle}" tabindex="-1">@${handle}</a></div>`;
  const reply = (id, handle, promoted = false) =>
    `<div role="article" data-href="/${handle}/status/${id}">` +
    `<article role="none"${promoted ? ' data-ad-disclosure' : ''}>` +
    `<div class="x-middot-group">${byline(handle)}<a href="/${handle}/status/${id}">12小时</a></div>` +
    `<div dir="auto" class="whitespace-pre-wrap">回复 ${id}</div></article></div>`;
  const ad = id => `<li data-index="2" class="sponsor">${reply(id, 'myad', true)}</li>`;
  const markup = '<section id="removed-ad"><div><ul>' +
    `<li data-index="0"><article>${byline('base')}<a href="/base/status/800">今天</a></article></li>` +
    `<li data-index="1">${reply(801, 'base')}${reply(802, 'base')}</li>` +
    ad(803) + `<li data-index="3" class="reader">${reply(804, 'reader')}</li></ul></div></section>`;
  await popup.check('#ads');
  await popup.check('#badges');
  await go('/base/status/800');
  await page.locator('main').evaluate((main, html) => main.insertAdjacentHTML('beforeend', html), markup);
  const fixture = page.locator('#removed-ad');
  await fixture.scrollIntoViewIfNeeded();
  const panel = fixture.locator('[data-xshield-ui="notice"][data-kind="ad"]');
  const receipt = fixture.locator('[data-xshield-ui="receipt"]');
  const reader = fixture.locator('.reader article .whitespace-pre-wrap');
  const expectNeighbors = async () => {
    assert.ok(await reader.isVisible(), 'The new occupant of index 2 must stay readable');
    for (const id of [801, 802]) {
      assert.ok(await fixture.locator(`[data-href="/base/status/${id}"] [data-kind="author"]`).isVisible());
    }
  };
  async function removeAd() {
    await panel.locator('[aria-expanded="false"]').waitFor();
    assert.ok(await fixture.locator('.sponsor article .whitespace-pre-wrap').isHidden());
    assert.equal(await receipt.count(), 0);
    await fixture.evaluate(section => {
      section.querySelector('.sponsor').remove();
      section.querySelector('.reader').dataset.index = '2';
    });
    await receipt.waitFor();
    await settle();
    assert.equal(await panel.count(), 0);
    assert.match(await receipt.innerText(), /广告/);
    assert.match(await receipt.innerText(), /@myad/);
    assert.equal(await receipt.locator('button').count(), 1);
    assert.equal(await receipt.locator('[aria-expanded]').count(), 0);
    assert.ok(await receipt.evaluate(el => {
      const section = el.closest('section');
      const before = section.querySelector('[data-href="/base/status/802"]');
      const after = section.querySelector('.reader article');
      return !el.closest('article') && !!(before.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) &&
        !!(el.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING);
    }), 'Receipt should stay between the author replies and the ordinary reply');
    await expectNeighbors();
  }
  const reinsert = id => fixture.locator('.reader').evaluate((li, html) => {
    li.dataset.index = '3';
    li.insertAdjacentHTML('beforebegin', html);
  }, ad(id));

  await panel.waitFor();
  await page.waitForTimeout(800);
  await removeAd();
  await page.waitForTimeout(1100);
  assert.ok(await receipt.isVisible(), 'The receipt must outlive the original list item');
  await reinsert(803);
  await removeAd();
  await receipt.locator('button').click();
  await receipt.waitFor({ state: 'detached' });
  await reader.evaluate(el => el.textContent += ' 更新');
  await settle();
  assert.equal(await receipt.count(), 0, 'Redraw must respect dismissal');
  await expectNeighbors();

  // A different impression at the same location has its own lifecycle.
  await reinsert(805);
  await removeAd();
  await go('/home');
  await receipt.waitFor({ state: 'detached' });
  assert.ok(await reader.isVisible());
  console.log('Checked ad removal, surviving receipt, remount, dismissal and navigation cleanup');
};
