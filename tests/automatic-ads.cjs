const assert = require('node:assert/strict');

// The simulated X client issues these requests. Playwright fulfills each
// locally, counts them and verifies the extension did not change the response.
module.exports = async function checkAutomaticAds(page, popup) {
  const base = 'https://x.com/i/api/graphql/fixture/';
  const home = 'https://api.x.com/graphql/fixture/HomeTimeline';
  const result = id => ({ tweet_results: { result: { rest_id: String(id) } } });
  const item = (id, extra = {}) => ({ ...result(id), ...extra });
  const response = entries => ({ instructions: [{ entries }] });
  const promoted = { promotedMetadata: { advertiserId: 'fixture' } };
  const homeData = { data: { home_timeline: { home_timeline_urt: response([
    { entry_id: 'promoted-tweet-601-xyz', content: { content: item(601) } },
    { entry_id: 'tweet-602', content: { content: item(602, { quoted_tweet_results: promoted }) } },
    { entry_id: 'tweet-603', content: { content: item(603, promoted) } },
    { entry_id: 'tweet-604', content: { content: item(604, { promoted_metadata: { id: '1' } }) } },
    { entry_id: 'tweet-605', content: { content: item(605, { promotedMetadata: null }) } },
    { entry_id: 'tweet-606', content: { content: item(606, promoted) } },
    { entry_id: 'tweet-606', content: { content: item(606) } }
  ]) } } };
  const detail = { data: { threaded_conversation_with_injections_v2: response([
    { entryId: 'conversationthread-607', content: { items: [
      { entryId: 'tweet-607', item: { itemContent: item(607) } },
      { entryId: 'tweet-608', item: { itemContent: item(608, promoted) } },
      { entryId: 'tweet-609', item: { content: item(609, promoted) } }
    ] } }
  ]) } };
  const search = { data: { search_by_raw_query: { search_timeline: { timeline: response([
    { entryId: 'tweet-610', content: { itemContent: item(610, promoted) } }
  ]) } } } };
  const fixtures = new Map([[home, homeData], [base + 'TweetDetail', detail],
    [base + 'SearchTimeline', search], [base + 'Unrelated', search]]);
  const calls = [];
  for (const [url, data] of fixtures) {
    await page.route(url, route => {
      calls.push(url);
      return route.fulfill({ json: data, headers: { 'Access-Control-Allow-Origin': 'https://x.com' } });
    });
  }
  const load = async (url, xhr = false) => {
    const json = await page.evaluate(async ({ url, xhr }) => {
      if (!xhr) return (await fetch(url)).json();
      return new Promise((resolve, reject) => {
        const req = new XMLHttpRequest();
        req.open('GET', url);
        req.addEventListener('load', () => resolve(JSON.parse(req.responseText)));
        req.addEventListener('error', reject);
        req.send();
      });
    }, { url, xhr });
    assert.deepEqual(json, fixtures.get(url));
  };

  await page.evaluate(() => {
    const feed = document.createElement('ul');
    feed.id = 'unlabelled';
    window.menuOpens = 0;
    for (let id = 601; id <= 619; id++) {
      const slot = document.createElement('li');
      slot.dataset.index = id;
      slot.id = 'slot-' + id;
      slot.innerHTML = '<div role="link" data-href="/news/status/' + id + '"><article class="group/post">' +
        '<div class="x-middot-group"><a href="/news">News</a> @news</div><button aria-haspopup="menu">···</button>' +
        '<div class="whitespace-pre-wrap" dir="auto">立即预订你的门票</div>' +
        '<div data-testid="card.wrapper"><a href="/news">了解更多</a></div></article></div>';
      slot.querySelector('button').onclick = () => { window.menuOpens++; };
      const article = slot.querySelector('article');
      if (id === 611) slot.dataset.entryId = 'promoted-tweet-611-slot';
      if (id === 612) article.querySelector('[data-testid]').setAttribute('data-ad-disclosure', '');
      if (id === 613) article.__reactFiber$fixture = { stateNode: article, return: {
        memoizedProps: { entry: { entry_id: 'tweet-613', content: { content: { promotedMetadata: {} } } } }
      } };
      if (id === 614) article.__reactFiber$fixture = { stateNode: article,
        memoizedProps: { item: { quoted_tweet_results: { promotedMetadata: {} } } } };
      if (id === 615) article.__reactFiber$fixture = { stateNode: article, key: 'promoted-tweet-999-other' };
      if (id === 616) article.querySelector('.x-middot-group').insertAdjacentHTML('beforeend',
        '<span>广告</span><button aria-haspopup="menu">···</button>');
      if (id === 617) article.querySelector('.whitespace-pre-wrap').innerHTML = '<span data-ad-disclosure>广告</span>';
      if (id === 618) article.__reactFiber$fixture = { stateNode: article,
        memoizedProps: { tweet: { rest_id: '999', promotedMetadata: {} } } };
      if (id === 619) article.__reactProps$fixture = { timelineEntry: { entryId: 'promoted-tweet-619-abc' } };
      feed.append(slot);
    }
    document.querySelector('main').append(feed);
  });
  const folded = id => page.locator('#slot-' + id + ' [data-kind=ad]');
  const expectAds = async ids => {
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const found = await page.locator('#unlabelled li:has([data-kind=ad])').evaluateAll(
      els => els.map(el => Number(el.dataset.index)));
    assert.deepEqual(found, ids);
    assert.equal(await page.evaluate(() => window.menuOpens), 0);
  };

  const marked = [611, 612, 613, 616, 619];
  const go = path => page.evaluate(path => history.pushState({}, '', path), path);
  await go('/home');
  await expectAds(marked);
  await load(base + 'Unrelated');
  await expectAds(marked);
  await load(home);
  await folded(601).waitFor();
  await expectAds([601, 603, 604, ...marked]);
  assert.match(await folded(603).innerText(), /推广内容/);
  if (process.env.XS_SHOTS) {
    const shot = async name => folded(603).screenshot({
      path: require('node:path').join(process.env.XS_SHOTS, name + '.png')
    });
    await shot('automatic');
    await page.emulateMedia({ colorScheme: 'dark' });
    await shot('automatic-dark');
    await page.emulateMedia({ colorScheme: 'light' });
  }
  // A detail prefetch on Home does not apply to the home timeline.
  await load(base + 'TweetDetail', true);
  await expectAds([601, 603, 604, ...marked]);
  await folded(603).locator('[aria-expanded=false]').click();
  await page.locator('#slot-603 article').waitFor();
  await folded(603).locator('[aria-expanded=true]').click();
  await page.locator('#slot-603 article').waitFor({ state: 'hidden' });
  await page.locator('#slot-603 [data-href]').evaluate(el => el.dataset.href = '/news/status/703');
  await expectAds([601, 604, ...marked]);
  await go('/news/status/615');
  await expectAds(marked);
  await load(base + 'TweetDetail', true);
  await folded(608).waitFor();
  await expectAds([608, 609, ...marked]);
  await go('/news/status/608');
  await load(base + 'TweetDetail', true);
  await folded(609).waitFor();
  await expectAds([609, ...marked]);
  await go('/search?q=web');
  await load(base + 'SearchTimeline');
  await folded(610).waitFor();
  await expectAds([610, ...marked]);
  await go('/search?q=tech');
  await expectAds(marked);
  await go('/home');
  await expectAds(marked);
  await popup.uncheck('#ads');
  await expectAds([]);
  await load(home);
  await popup.check('#ads');
  await expectAds(marked);
  await load(home);
  await folded(601).waitFor();
  await expectAds([601, 604, ...marked]);
  assert.deepEqual(calls, [base + 'Unrelated', home, base + 'TweetDetail', base + 'TweetDetail',
    base + 'TweetDetail', base + 'SearchTimeline', home, home]);
  console.log('Checked hands-free promotion detection, mixed conversation, duplicate IDs, untouched responses and zero menu opens');

  // Reproduce a second render a second after X has mounted the ad. Some
  // renderers remove an impression marker, others recreate the post or UI.
  const stable = [601, 604, ...marked];
  await page.evaluate(() => new Promise(resolve => setTimeout(() => {
    const slot = id => document.getElementById('slot-' + id);
    slot(604).removeAttribute('data-xshield-folded');
    slot(611).removeAttribute('data-entry-id');
    slot(612).querySelector('[data-ad-disclosure]').removeAttribute('data-ad-disclosure');
    slot(612).querySelector('.x-middot-group a').dataset.userId = '1234';
    delete slot(613).querySelector('article').__reactFiber$fixture;
    slot(613).querySelector('article').title = 'updated';
    const post = slot(616).querySelector('article');
    post.querySelector('.x-middot-group span').remove();
    post.replaceWith(post.cloneNode(true));
    slot(619).querySelector('[data-kind=ad]').replaceChildren();
    resolve();
  }, 1050)));
  async function expectIntact(ids) {
    await expectAds(ids);
    for (const id of ids) {
      assert.equal(await folded(id).count(), 1);
      assert.ok(await folded(id).locator('strong').isVisible(), 'Missing notice text on ' + id);
      assert.ok(await folded(id).locator('[aria-expanded=false]').isVisible(), 'Missing controls on ' + id);
      assert.ok(await page.locator('#slot-' + id + ' article').isHidden(), 'Unfolded ad ' + id);
    }
  }
  await expectIntact(stable);
  await page.evaluate(() => history.replaceState({}, '', '/home?ref=feed'));
  await expectIntact(stable);
  await folded(612).locator('[aria-expanded=false]').click();
  await page.locator('#slot-612 article').waitFor();
  await folded(612).locator('[aria-expanded=true]').click();
  await folded(612).evaluate(el => el.remove());
  await expectIntact(stable);

  // Recycled slots, explicit organic metadata and mixed impressions must
  // override the earlier evidence, even with an otherwise identical design.
  await page.evaluate(() => {
    document.querySelector('#slot-611 [data-href]').dataset.href = '/news/status/811';
    document.querySelector('#slot-612 [data-testid="card.wrapper"]').dataset.adDisclosure = 'false';
    document.querySelector('#slot-613 .x-middot-group a').href = '/other';
    document.querySelector('#slot-616').dataset.index = '816';
  });
  await expectIntact([601, 604, 619]);
  homeData.data.home_timeline.home_timeline_urt.instructions[0].entries.push(
    { entry_id: 'tweet-601', content: { content: item(601) } });
  await load(home);
  await folded(601).waitFor({ state: 'detached' });
  await expectIntact([604, 619]);
  await go('/home');
  console.log('Checked delayed redraws, panel repair, stable placements and explicit organic updates');
};
