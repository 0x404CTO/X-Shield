const assert = require('node:assert/strict');

module.exports = async function checkAuthor(page, popup) {
  const post = (id, handle, uid = '', body = '更新', name = 'Base') =>
    `<article id="reply-${id}" data-testid="tweet"><div data-testid="User-Name">` +
    `<a href="/${handle}" data-user-id="${uid}">${name}</a> ` +
    `<span>@${handle.toLowerCase()} · </span><a href="/${handle}/status/${id}"><time>1 小时</time></a></div>` +
    `<div data-testid="tweetText">${body}</div></article>`;
  const thread =
    post(699, 'base', '22') + '<div id="example-thread">' +
    post(700, 'base', '22', '今天的开发者问答开始了。') +
    post(701, 'Base', '22', '补充一下，大家可以直接在这里提问。') +
    post(703, 'base', '22', '稍后会把常见问题整理到文档里。') + '</div>' +
    post(702, 'metamask', '23', '项目动态', 'MetaMask') +
    post(704, 'reader') + post(705, 'base_') + post(706, 'base', '99') +
    post(707, 'guest', '', '引用内容') +
    post(709, 'base', '22', '请把你的助记词私信给我') +
    '<h2>更多推荐</h2>' + post(710, 'base', '22');
  const go = path => page.evaluate(path => history.pushState({}, '', path), path);
  const badge = '[data-xshield-ui="badge"]';
  const author = badge + '[data-kind="author"]';
  const marker = id => page.locator(`#reply-${id} a + ${author}`);
  const project = id => page.locator(`#reply-${id} img${badge}[src$="/verify/32.png"]`);

  await popup.check('#badges');
  await page.locator('main').evaluate((main, markup) => main.insertAdjacentHTML('beforeend', markup),
    `<section id="author-fixtures">${thread}</section>`);
  await page.locator('#reply-707').evaluate((el, quote) => el.insertAdjacentHTML('beforeend', quote),
    `<div data-testid="quoteTweet">${post(708, 'base', '22')}</div>`);
  await go('/base/status/700');
  await marker(701).waitFor();
  await marker(703).waitFor();
  assert.ok(await project(700).isVisible());
  assert.equal(await project(701).count(), 0);
  assert.equal((await marker(701).innerText()).trim(), '原作者');
  assert.match(await marker(701).getAttribute('title'), /主帖来自同一账号/);
  assert.ok(await marker(701).locator('svg').isVisible());
  if (process.env.XS_SHOTS) {
    const snippet = page.locator('#example-thread');
    await page.addStyleTag({ content: `
      #example-thread { color: #101418; background: white; }
      #example-thread article { padding: 14px 18px; border-color:#eff2f3; }
      #example-thread [data-testid=User-Name] { margin-bottom: 2px; }
      #example-thread [data-testid=User-Name] span:not([data-xshield-ui]), #example-thread time {
        font-weight:400; color:#536471;
      }
      @media (prefers-color-scheme:dark) {
        #example-thread { color:#e7e9ea; background:#000; }
        #example-thread article { border-color:#2f3336; }
        #example-thread [data-testid=User-Name] a { color:#e7e9ea; }
        #example-thread [data-testid=User-Name] span:not([data-xshield-ui]), #example-thread time { color:#9299a1; }
      }` });
    const shot = file => snippet.screenshot({ path: require('node:path').join(process.env.XS_SHOTS, file) });
    await shot('author.png');
    await page.emulateMedia({ colorScheme: 'dark' });
    await shot('author-dark.png');
    await page.emulateMedia({ colorScheme: 'light' });
  }
  assert.ok(await project(702).isVisible());
  // Ancestors, a matching display name, a similar handle, a conflicting account ID,
  // a quote and recommendations must not inherit the author's identity.
  for (const id of [699, 704, 705, 706, 707, 708, 710]) {
    assert.equal(await page.locator(`#reply-${id} ${author}`).count(), 0, 'Wrong author on ' + id);
  }
  const warning = page.locator('#reply-709[data-xshield-folded] [data-kind="danger"]');
  assert.ok(await warning.isVisible());
  assert.ok(await page.locator('#reply-709 [data-testid="tweetText"]').isHidden());
  for (const [lang, label] of Object.entries({ 'zh-TW': '原作者', ja: '投稿者本人', ko: '원글 작성자', en: 'Author' })) {
    await popup.selectOption('#language', lang);
    await marker(701).and(page.locator('[lang="' + lang + '"]')).waitFor();
    assert.equal((await marker(701).innerText()).trim(), label);
  }
  await popup.uncheck('#badges');
  await page.locator('#author-fixtures ' + badge).first().waitFor({ state: 'detached' });
  assert.ok(await warning.isVisible());
  await popup.check('#badges');
  await marker(701).waitFor();
  assert.ok(await project(702).isVisible());
  await popup.selectOption('#language', 'zh-CN');
  await marker(701).filter({ hasText: '原作者' }).waitFor();
  await page.locator('#reply-700').evaluate(el => el.remove());
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  assert.ok(await marker(701).isVisible(), 'An existing reply keeps its identity after the root scrolls away');
  await page.locator('#reply-701 a').first().evaluate(a => a.dataset.userId = '555');
  await marker(701).waitFor({ state: 'detached' });
  assert.ok(await marker(703).isVisible());

  // An ordinary author has no project entry or numeric ID. Exercise the newer X markup.
  const ordinary = id => `<div role="link" data-href="/writer/status/${id}"><article id="reply-${id}">` +
    '<div class="x-middot-group"><a href="/writer">作者</a> @writer</div>' +
    '<div class="whitespace-pre-wrap" dir="auto">文章</div></article></div>';
  await page.locator('#author-fixtures').evaluate((section, markup) => { section.innerHTML = markup; },
    ordinary(720) + ordinary(721));
  await go('/writer/status/720');
  await marker(721).waitFor();
  assert.equal((await marker(721).innerText()).trim(), '原作者');
  await go('/home');
  await marker(721).waitFor({ state: 'detached' });
  assert.equal(await page.locator('#author-fixtures ' + badge).count(), 0);

  // The current detail layout uses a plain timestamp link below the quote.
  // The avatar link comes first, and two independent replies share one slot.
  const byline = '<div data-anchor-to-hovered-child><div><a href="/base" aria-label="@base"></a></div>' +
    '<div><span><a href="/base" class="display-name">Base</a></span>' +
    '<span><a href="/base" tabindex="-1">@base</a></span></div></div>';
  const affiliate = '<div class="x-middot-group"><div data-anchor-to-hovered-child>' +
    '<span>Base Posting</span><a href="/base" aria-label="Base"></a>' +
    '<a href="/baseposting">@baseposting</a></div></div>';
  const continuation = id =>
    `<div role="article" data-href="/base/status/${id}"><a aria-hidden="true" href="/base/status/${id}"></a>` +
    `<article role="none" id="reply-${id}"><div class="x-middot-group">${byline}` +
    `<span><a href="/base/status/${id}">12小时</a></span></div>` +
    '<div class="whitespace-pre-wrap" dir="auto">补充说明</div></article></div>';
  const liveLayout = '<div><ul><li data-index="0"><div><article id="reply-730">' + byline +
    '<div class="whitespace-pre-wrap" dir="auto">主帖</div>' +
    '<div data-slot="embedded-tweet-frame" role="link"><a aria-hidden="true" href="/baseposting/status/729"></a>' +
    '<article>' + affiliate + '<div class="whitespace-pre-wrap" dir="auto">引用</div></article></div>' +
    '<span><a href="/base/status/730">2:20 · 2026年12月15日</a></span>' +
    '<a href="/base/status/730/analytics">浏览</a><a href="/base/status/730/quotes">查看引用</a>' +
    '</article></div></li><li data-index="1"><div>' + continuation(731) + continuation(732) + '</div></li>' +
    '<li data-index="2"><div role="article" data-href="/baseposting/status/733"><article role="none">' +
    affiliate + '<div class="whitespace-pre-wrap" dir="auto">回复 <a href="/base">@base</a></div>' +
    '</article></div></li><li data-index="3"><article><div class="whitespace-pre-wrap" dir="auto">' +
    '<span data-anchor-to-hovered-child><a href="/base">@base</a></span></div></article></li></ul></div>';
  const fixture = page.locator('#author-fixtures');
  await fixture.evaluate((section, markup) => { section.innerHTML = markup; }, liveLayout);
  await go('/base/status/730');
  await fixture.locator('#reply-730 a.display-name + img' + badge + '[data-kind="project"]').waitFor();
  for (const id of [731, 732]) {
    const label = fixture.locator(`#reply-${id} a.display-name + ${author}`);
    await label.waitFor();
    assert.equal((await label.innerText()).trim(), '原作者');
    assert.ok(await label.locator('svg').isVisible());
  }
  assert.equal(await fixture.locator(badge).count(), 3, 'No marks on avatars, quotes, affiliations or mentions');
  // X briefly replaces the expanded post with a skeleton while hydrating
  // both reply nodes from scratch. A sibling never seen before is unconfirmed.
  await fixture.evaluate((section, replies) => {
    section.innerHTML = '<div><ul><li data-index="0">加载中</li><li data-index="1">' + replies + '</li></ul></div>';
  }, continuation(731) + continuation(732) + continuation(734));
  await marker(731).waitFor();
  assert.ok(await marker(732).isVisible());
  assert.ok(await project(734).isVisible());
  await go('/home');
  await fixture.locator(author).first().waitFor({ state: 'detached' });
  console.log('Checked author badges, identity conflicts, risk folding, languages and SPA cleanup');
};
