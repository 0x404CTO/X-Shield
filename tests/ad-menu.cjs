const assert = require('node:assert/strict');

module.exports = async function checkAdMenu(page, popup) {
  assert.ok(await popup.isChecked('#ads'));
  await page.locator('main').evaluate(main => {
    const feed = document.createElement('section');
    feed.id = 'menu-fixtures';
    main.append(feed);
    const add = (id, label, association, quoted = false) => {
      const article = document.createElement('article');
      article.id = 'entry-' + id;
      article.dataset.testid = 'tweet';
      article.innerHTML = `<div data-testid="User-Name"><a href="/account${id}">Shop</a>
        <a href="/account${id}/status/${id}"><time>1h</time></a></div>
        <div data-testid="tweetText">产品更新 ${id}</div>`;
      const trigger = document.createElement('button');
      trigger.id = 'more-' + id;
      trigger.textContent = '更多';
      if (association === 'controls') trigger.setAttribute('aria-controls', 'options-' + id);
      if (association) trigger.setAttribute('aria-haspopup', 'menu');
      else trigger.dataset.testid = 'caret';
      if (quoted) {
        const quote = document.createElement('div');
        quote.dataset.testid = 'quoteTweet';
        quote.append(trigger);
        article.append(quote);
      } else article.append(trigger);
      feed.append(article);

      trigger.onclick = () => {
        const menu = document.createElement('div');
        menu.id = 'options-' + id;
        menu.setAttribute('role', 'menu');
        if (association === 'labelled') menu.setAttribute('aria-labelledby', trigger.id);
        menu.innerHTML = `<button role="menuitem"><span>${label}</span></button>
          <div role="menuitem"><button>屏蔽账号</button></div><button class="close">关闭</button>`;
        menu.querySelector('.close').onclick = () => {
          if (association) trigger.setAttribute('aria-expanded', 'false');
          menu.remove();
        };
        if (association) trigger.setAttribute('aria-expanded', 'true');
        document.body.append(menu);
      };
    };
    add(101, '对这条信息不感兴趣', 'controls');
    add(102, '对这条广告不感兴趣', 'controls');
    add(103, '为什么播放这条广告？', 'labelled');
    add(104, '举报广告');
    add(105, 'Why this ad?');
    add(106, '举报广告', 'controls', true);
    add(107, '举报广告', 'controls'); // This menu must never open automatically.
    add(108, '為什麼我會看到這則廣告？', 'controls');
    add(109, 'この広告が表示されている理由を見る', 'labelled');
    add(110, '이 광고가 표시되는 이유');
    add(111, '举报广告', 'controls');
    add(112, '举报广告', 'controls');
    add(113, 'Report post', 'controls');
    add(114, '举报广告', 'controls');
    add(115, 'Why am I seeing this ad?', 'controls');
    feed.querySelector('#more-111').setAttribute('aria-controls', 'different-menu');
    feed.querySelector('#more-112').addEventListener('click', () => {
      document.querySelector('#options-112 [role=menuitem]').style.display = 'none';
    });
    feed.querySelector('#entry-113 [data-testid=tweetText]').textContent = '为什么播放这条广告？';
  });

  const settle = () => page.evaluate(() =>
    new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const panel = id => page.locator(`#entry-${id} [data-xshield-ui="notice"][data-kind="ad"]`);
  const body = id => page.locator(`#entry-${id} [data-testid="tweetText"]`);
  const folded = [];
  async function checkTargets() {
    await settle();
    const ids = await page.locator('#menu-fixtures article:has([data-xshield-ui="notice"])').evaluateAll(
      posts => posts.map(el => el.id));
    assert.deepEqual(ids, folded.map(id => 'entry-' + id));
    assert.equal(await page.locator('body > [role="menu"]').count(), 0);
    assert.equal(await page.locator('#more-107').getAttribute('aria-expanded'), null);
  }
  await checkTargets();
  const keep = [101, 106, 111, 112, 113, 114];
  for (const id of [...keep, 102, 103, 104, 105, 108, 109, 110, 115]) {
    if (id === 109) await page.locator('#more-109').press('Enter');
    else await page.click('#more-' + id);
    const menu = page.locator('body > #options-' + id);
    await menu.waitFor();
    await settle();
    assert.ok(await body(id).isVisible(), 'Post must stay readable while its menu is open');
    if (id === 114) {
      await page.locator('#entry-114 a[href*="/status/"]').evaluate(el => el.href = '/account114/status/214');
    }
    if (id === 115) {
      await menu.evaluate(el => el.hidden = true);
      await panel(id).waitFor();
      await menu.evaluate(el => el.remove());
    } else await menu.locator('.close').click();
    if (!keep.includes(id)) {
      folded.push(id);
      await panel(id).waitFor();
      assert.ok(await body(id).isHidden());
    }
    await checkTargets();
  }
  await panel(102).locator('[aria-expanded="false"]').click();
  await body(102).waitFor();
  await panel(102).locator('[aria-expanded="true"]').click();
  await body(102).waitFor({ state: 'hidden' });

  // Reusing an article for a different status must discard menu evidence.
  await page.locator('#entry-105').evaluate(el => {
    el.querySelector('a[href*="/status/"]').href = '/account105/status/205';
    el.querySelector('[data-testid="tweetText"]').textContent = '新帖';
  });
  folded.splice(folded.indexOf(105), 1);
  await body(105).waitFor();
  await checkTargets();
  await popup.selectOption('#language', 'zh-CN');
  await page.waitForSelector('#entry-109 [data-xshield-ui=notice][lang=zh-CN]');
  assert.equal(await panel(109).locator('strong').textContent(), '本条信息可能为广告，已被屏蔽');
  await popup.check('#reasons');
  await panel(109).locator('.xs-detail').waitFor();
  assert.match(await panel(109).locator('.xs-detail').textContent(), /广告专属选项/);
  if (process.env.XS_SHOTS) {
    await page.locator('#entry-109').screenshot({ path: require('node:path').join(process.env.XS_SHOTS, 'ad-menu.png') });
  }
  await panel(108).locator('button:last-child').click();
  await body(108).waitFor();
  assert.equal(await panel(108).count(), 0);
  await popup.uncheck('#ads');
  await body(109).waitFor();
  await popup.check('#ads');
  await panel(109).waitFor();
  // The same menu-confirmed post is then remounted inside a virtual list slot.
  await page.locator('#entry-102').evaluate(article => {
    const slot = document.createElement('li');
    slot.dataset.index = '102';
    article.replaceWith(slot);
    slot.append(article);
  });
  const remounted = page.locator('#menu-fixtures li[data-index="102"] > [data-kind="ad"]');
  await remounted.waitFor();
  await page.locator('#entry-102').evaluate(article => article.replaceWith(article.cloneNode(true)));
  await settle();
  assert.ok(await remounted.isVisible());
  assert.match(await remounted.innerText(), /广告专属选项/);
  await page.evaluate(() => history.pushState({}, '', '/explore'));
  await body(109).waitFor();
  assert.equal(await page.locator('#menu-fixtures [data-xshield-ui=notice]').count(), 0);
  console.log('Checked user-opened ad menus, post ownership, restore and recycled posts');
};
