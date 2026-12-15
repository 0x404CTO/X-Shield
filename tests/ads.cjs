// Runs on the offline /home fixture after the general browser tests.
module.exports = async function checkAds(page, popup) {
  const menu = '<button aria-haspopup="menu" aria-label="更多"><svg><use href="#icon-more-dots-hor"/></svg></button>';
  const modern = (id, header, body = '产品更新') =>
    `<div role="link" data-href="/shop/status/${id}"><article id="case${id}" class="group/post">` +
    `<div>${header}${menu}</div><div lang="zh">${body}</div></article></div>`;
  const card = (id, label) =>
    `<a id="case${id}" href="/shop" target="_blank"><div>${label}</div><div>了解详情</div></a>`;
  const timeline = [
    modern(1, '<a class="x-link" href="/shop">Ad</a>'),
    modern(2, '<a class="x-link" href="/shop">广告</a>'),
    modern(3, '<div class="group-has-[[data-ad-disclosure]]/post:hidden"><a href="/shop">Ad</a></div>'),
    card(4, '来自 <span>示例商家</span> 的广告'),
    card(5, 'Ad from Example'),
    modern(6, '<a class="x-link" href="/reader">Ada</a>', '来自示例商家的广告'),
    modern(7, '<time>2h</time>', '<span>广告</span>'),
    card(8, '阅读文档')
  ];
  const legacy = (id, extra, text = '产品更新', name = '示例') =>
    `<article id="case${id}" data-testid="tweet"><div data-testid="User-Name"><a href="/shop">${name}</a></div>` +
    `${extra}<div data-testid="tweetText">${text}</div></article>`;
  const html = '<section lang="zh-CN"><div id="urt-fixtures"><ul>' + timeline.map((item, i) =>
    `<li data-index="${i}">${item}</li>`).join('') + '</ul></div>' +
    '<div data-testid="cellInnerDiv"><div data-testid="placementTracking">' + legacy(9, '') + '</div></div>' +
    legacy(10, '<div data-testid="socialContext">来自 <a href="/shop">示例商家</a> 的广告</div>') +
    legacy(11, '<button aria-label="更多">…</button>') +
    legacy(12, '<div data-testid="videoPlayer"><div data-testid="placementTracking">视频</div></div>') +
    legacy(13, '<button data-testid="caret">更多</button>', '<span>来自示例商家的广告</span>', 'Ad') +
    legacy(14, '<div data-testid="quoteTweet"><div data-testid="promotedIndicator">Ad</div></div>') +
    legacy(15, '<div data-testid="card.wrapper"><a target="_blank" href="/news"><div>Ad from Example</div></a></div>') +
    '<div data-testid="cellInnerDiv"><div>' + legacy(16, '') + '</div></div>' +
    '<ul><li data-index="9"><div data-testid="cellInnerDiv">' + legacy(17, '<span data-ad-disclosure></span>') + '</div></li></ul>' +
    '<div data-testid="cellInnerDiv"><span>来自 <a href="/shop">商家</a> 的广告</span>' + legacy(18, '') + '</div>' +
    '<div data-testid="cellInnerDiv"><span>来自商家的广告</span>' + legacy(19, '') + legacy(20, '') + '</div>' +
    '<div data-testid="cellInnerDiv"><div data-testid="top-impression-pixel"></div>' + legacy(21, '') + '</div>' +
    '<div id="case22" data-testid="whoToFollowSspAd">Banner</div>' +
    modern(23, '<div class="x-middot-group"><a href="/reader">广告</a></div>') +
    modern(24, '<time>2h</time>', '<div data-slot="embedded-tweet-frame">' +
      '<article data-ad-disclosure>广告</article></div>') +
    legacy(25, '<div data-testid="videoPlayer"><div data-testid="top-impression-pixel"></div></div>') +
    legacy(26, '<a href="/i/quick_promote_web"><span>推广</span></a>') +
    '<article id="case27"><div class="x-middot-group"><a href="/reader">Test</a></div>' +
    '<div dir="auto" class="whitespace-pre-wrap"><span>来自商家的广告</span></div></article>' +
    '<article id="case28"><div data-testid="socialContext"><span>Promoted by Example</span></div>Video</article>' +
    '<article id="case29"><div data-testid="socialContext">Example からの広告</div></article>' +
    '<article id="case30"><div data-testid="socialContext">Example의 광고</div></article>' +
    '<ul><li data-index="10"><div data-testid="cellInnerDiv">' + card(31, 'Ad from Example') + '</div>' +
    '<div data-testid="cellInnerDiv">' + legacy(32, '') + '</div></li></ul>' +
    legacy(33, '<div data-testid="placementTracking"><div data-testid="top-impression-pixel"></div><video></video></div>') +
    modern(34, '<a href="/shop" class="x-link"><span>广</span> <span>告</span></a>') +
    modern(35, '<a href="/shop" class="x-link">Add</a>') +
    '<article id="case36"><div class="x-middot-group"><a href="/reader">Test</a></div>' +
    '<a target="_blank" href="/shop"><div>视频<div>来自 <span>example.test</span> 的广告</div></div></a></article>' +
    '<li data-index="37"><div data-testid="top-impression-pixel"></div>' + card(37, '示例商家') + '</li>' +
    '<div data-testid="cellInnerDiv">' + legacy(38, '<span data-ad-disclosure></span>') + '</div></section>';

  await page.locator('main').evaluate((main, markup) => main.insertAdjacentHTML('beforeend', markup), html);
  const item = id => page.locator('#case' + id);
  async function check(ids, state) {
    for (const id of ids) {
      await page.waitForFunction(({ id, state }) => {
        const el = document.getElementById('case' + id);
        if (!el) return false;
        const host = el.closest('[data-xshield-folded]');
        if (state === 'visible') return !host && el.getClientRects().length > 0 && !el.querySelector('[data-xshield-ui="notice"]');
        if (!host) return false;
        const panel = host.querySelector(':scope > [data-xshield-ui="notice"]') || host.previousElementSibling;
        const content = host === el && el.matches('article') ? el.querySelector(':scope > :not([data-xshield-ui])') : el;
        return panel?.dataset.kind === 'ad' && panel.getClientRects().length && content && !content.getClientRects().length;
      }, { id, state });
    }
  }
  const ads = [1, 2, 3, 4, 5, 9, 10, 17, 18, 21, 22, 28, 29, 30, 31, 34, 36];
  const ordinary = [6, 7, 8, 11, 12, 13, 14, 15, 16, 19, 20, 23, 24, 25, 26, 27, 32, 33, 35];
  await check(ads, 'hidden');
  await check(ordinary, 'visible');
  await check([37, 38], 'hidden');
  await item(21).evaluate(article => article.previousElementSibling.remove());
  await item(37).evaluate(link => link.previousElementSibling.remove());
  await item(38).evaluate(article => {
    article.querySelector('[data-ad-disclosure]').remove();
    article.querySelector('[data-testid="User-Name"]').insertAdjacentHTML('beforeend',
      '<a href="/shop/status/38"><time>1h</time></a>');
  });
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  await check([21, 37, 38], 'hidden');
  await item(37).evaluate(link => link.href = '/reader');
  await item(38).evaluate(article => article.querySelector('a[href*="status"]').href = '/shop/status/138');
  await item(21).evaluate(article => article.querySelector('[data-testid=tweetText]').textContent = '普通内容');
  await check([21, 37, 38], 'visible');
  await item(21).evaluate(article => article.insertAdjacentHTML('beforebegin', '<div data-testid="top-impression-pixel"></div>'));
  await check([21], 'hidden');
  for (const id of [4, 9, 18, 22]) {
    const host = id === 22 ? item(id).locator('xpath=preceding-sibling::*[1]') : item(id).locator('xpath=ancestor::*[@data-xshield-folded][1]');
    const panel = id === 22 ? host : host.locator(':scope > [data-xshield-ui=notice]');
    const handle = await panel.elementHandle();
    const parent = await handle.evaluateHandle(el => el.parentElement);
    await panel.locator('[aria-expanded=false]').click();
    await item(id).waitFor({ state: 'visible' });
    const button = await parent.$('[data-xshield-ui=notice] [aria-expanded=true]');
    await button.click();
    await check([id], 'hidden');
  }
  await item(17).locator('span').evaluate(el => el.removeAttribute('data-ad-disclosure'));
  await check([17], 'visible');
  await item(17).locator('span').evaluate(el => el.setAttribute('data-ad-disclosure', ''));
  await check([17], 'hidden');

  // Delayed metadata and recycling must work even without inserting a new article.
  async function recycle(id, update) {
    await item(id).evaluate(update, true);
    await check([id], 'hidden');
    await item(id).evaluate(update, false);
    await check([id], 'visible');
  }
  await recycle(8, (el, on) => {
    el.querySelector('div').firstChild.data = on ? '來自示例商家的廣告' : '阅读文档';
  });
  await recycle(11, (el, on) => el.querySelector(':scope > button').setAttribute('aria-label', on ? '广告' : '更多'));
  await recycle(16, (el, on) => {
    if (on) el.parentElement.dataset.testid = 'placementTracking';
    else el.parentElement.removeAttribute('data-testid');
  });

  for (const toggle of ['#ads', '#enabled']) {
    await popup.click(toggle);
    await check(ads, 'visible');
    await popup.click(toggle);
    await check(ads, 'hidden');
    await check(ordinary, 'visible');
  }
  console.log('Checked ad disclosures, standalone cards, recycled placements, ordinary posts and ad controls');
};
