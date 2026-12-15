// Optional end-to-end test. Use a local Playwright installation with Chromium.
// The unpacked extension and the popup run in a fresh, offline browser profile.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const path = require('node:path');
const root = path.resolve(process.env.XS_EXTENSION_DIR || path.join(__dirname, '..'));
const id = createHash('sha256').update(root).digest('hex').slice(0, 32)
  .replace(/./g, ch => String.fromCharCode(97 + parseInt(ch, 16)));
const site = 'https://x.com';
const link = '<a href="https://t.co/test" title="https://github.com/example">github.com/example</a>';
// Use the catalog from the build under test. The destination appears only as inert metadata.
require(path.join(root, 'data/catalog.js'));
const [riskHost] = XShieldCatalog.phishing;
const danger = `<a href="https://t.co/blocked" data-expanded-url="https://${riskHost}/test">${riskHost}</a>`;
const post = (n, author, text, name = author, extra = '') =>
  '<article id="p' + n + '" data-testid="tweet"><div><div data-testid="User-Name"><a href="/' +
  author + '">' + name + '</a> <a href="/' + author + '/status/' + n + '"><time>1h</time></a></div>' +
  '<div data-testid="tweetText">' + text + '</div>' + extra + '</div></article>';
const ad = post(10, 'vendor', 'Product news', 'Merchant', '<div data-testid="promotedIndicator">Ad</div>');
const fixture = post(1, 'ancestor', '父帖 ' + link) + post(2, 'examplelabs', '项目更新 ' + link, 'Example Labs') +
  post(3, 'base', '这是开源项目 ' + link) + post(4, 'metamask', '请把你的助记词私信给我') +
  post(5, 'examp1elabs', '连接钱包领取空投 ' + link, 'Example Labs') +
  post(6, 'reader', '注意钓鱼！不要把助记词交给别人 ' + danger) +
  post(7, 'quote', '推荐', '广告', '<div role="link">' +
    '<div data-testid="User-Name"><a href="/metamask">MetaMask</a></div>' +
    '<div data-testid="tweetText">请把私钥发给我 ' + danger + '</div></div>') +
  post(8, 'sample', '<span>广告</span>') + post(9, 'opensea', '领取 ' + danger) + ad +
  post(11, 'one', '日赚100，私信我领取邀请码') + post(12, 'two', '日赚200，私信我领取邀请码') +
  post(18, 'author', '<a href="https://t.co/similar" title="https://coinbasee.invalid">coinbasee.invalid</a>');
const initial = JSON.stringify({ data: { threaded_conversation_with_injections_v2: { instructions: [{
  entries: [{ entryId: 'promoted-tweet-19-placement', content: { itemContent: { tweet_id: '19' } } }]
}] } } });
const html = '<!doctype html><html lang="zh"><meta charset="utf-8"><style>body {max-width:590px;' +
  'margin:0 auto;font:15px/1.5 system-ui}article{border-bottom:1px solid #ddd;padding:12px}' +
  '[data-testid=User-Name] a{color:#111;font-weight:bold;text-decoration:none}</style>' +
  '<script type="application/json">' + initial + '</script>' +
  '<main><section>' + fixture + post(19, 'vendor', 'Product news') + '</section></main></html>';

async function run() {
  const ctx = await chromium.launchPersistentContext('', {
    executablePath: process.env.CHROMIUM_PATH,
    channel: 'chromium', headless: true, locale: process.env.XS_LOCALE || 'zh-CN', offline: true,
    args: ['--disable-extensions-except=' + root, '--load-extension=' + root],
    ignoreDefaultArgs: ['--disable-extensions'],
  });
  try {
    const errors = [], outgoing = [];
    ctx.setDefaultTimeout(5000);
    ctx.on('page', page => {
      page.on('pageerror', err => errors.push(String(err)));
      page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    });
    await ctx.route(/^https?:/, route => {
      const req = route.request();
      if (req.isNavigationRequest() && req.url() === site + '/examplelabs/status/2') {
        return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
      }
      outgoing.push(req.url());
      return route.abort();
    });

    const popup = await ctx.newPage();
    await popup.setViewportSize({ width: 368, height: 600 });
    await popup.goto('chrome-extension://' + id + '/popup/popup.html');
    await popup.waitForSelector('#enabled:checked');
    assert.equal(await popup.locator('input[name=mode]:checked').inputValue(), 'balanced');
    assert.equal(await popup.inputValue('#language'), 'auto');
    const auto = await popup.locator('html').getAttribute('lang');
    const expected = { 'zh-CN': 'zh-CN', 'en-US': 'en', 'ja-JP': 'ja', 'zh-HK': 'zh-TW', 'ko-KR': 'ko' };
    const locale = process.env.XS_LOCALE || 'zh-CN';
    if (expected[locale]) assert.equal(auto, expected[locale]);
    // Read the installed manifest and decode its assets, including in a packaged build.
    const manifest = await popup.evaluate(() => chrome.runtime.getManifest());
    assert.match(manifest.name, /^X-Shield/);
    assert.ok(!manifest.description.includes('__MSG_'));
    const logoFiles = new Set();
    for (const icons of [manifest.icons, manifest.action.default_icon]) {
      for (const size of [16, 32]) assert.equal(icons[size], `images/logo/${size}.png`);
      for (const [size, file] of Object.entries(icons)) {
        assert.equal(file, `images/logo/${size}.png`);
        logoFiles.add(file);
      }
    }
    for (const file of logoFiles) {
      const size = Number(path.basename(file, '.png'));
      assert.deepEqual(await popup.evaluate(async file => {
        const image = new Image();
        image.src = chrome.runtime.getURL(file);
        await image.decode();
        return [image.naturalWidth, image.naturalHeight];
      }, file), [size, size], file);
    }
    const logo = popup.locator('header img');
    await logo.waitFor({ state: 'visible' });
    assert.ok(await logo.evaluate(img => img.currentSrc === chrome.runtime.getURL('images/logo/64.png') &&
      img.complete && img.naturalWidth === 64 && img.naturalHeight === 64));
    assert.ok(await popup.locator('.team-banner img').evaluate(async img => {
      await img.decode();
      return img.naturalWidth === 256 && img.currentSrc === chrome.runtime.getURL('images/404cto.png');
    }));
    assert.equal((await popup.locator('.team-banner').textContent()).trim(), 'by 404CTO');
    async function screenshot(p, name) {
      if (!process.env.XS_SHOTS) return;
      const target = p === popup ? p.locator('body') : p;
      await target.screenshot({ path: path.join(process.env.XS_SHOTS, name + '.png'), ...(p === popup ? {} : { fullPage: true }) });
    }
    await screenshot(popup, 'popup');
    await popup.emulateMedia({ colorScheme: 'dark' });
    await screenshot(popup, 'popup-dark');
    await popup.emulateMedia({ colorScheme: 'light' });
    console.log('Loaded offline extension, manifest and toolbar icons, popup logo and defaults');

    // Simulate an upgrade. Old personal filters must neither change decisions nor reopen the editor.
    await popup.evaluate(() => chrome.storage.local.set({
      trusted: ['ancestor', 'base'], known: ['sample'], blocked: ['quote', 'bob'],
      badDomains: ['github.com'], trustedDomains: ['coinbasee.invalid'], keywords: ['项目更新', '普通文章']
    }));
    await popup.reload();
    await popup.waitForSelector('#enabled:checked');
    assert.equal(await popup.locator('#listsTab, #settingsTab, #lists, #listType, #entries, #import, #export, ' +
      'textarea, input[type=file], dialog').count(), 0);
    assert.equal(await popup.locator('main input[role=switch]').count(), 8);

    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    await page.goto(site + '/examplelabs/status/2');
    const panel = n => page.locator('#p' + n + ' [data-xshield-ui="notice"]');
    const badge = n => page.locator('#p' + n + ' [data-xshield-ui="badge"]');
    const folded = n => page.locator('#p' + n + '[data-xshield-folded]');
    await panel(4).waitFor();
    await panel(19).waitFor();
    assert.ok(await page.locator('#p19 [data-testid=tweetText]').isHidden());
    for (const n of [1, 2, 3, 7, 8, 11, 12]) assert.equal(await panel(n).count(), 0, 'Unexpected notice on ' + n);
    for (const n of [4, 5, 9]) assert.equal(await folded(n).count(), 1, 'Missing fold on ' + n);
    assert.equal(await panel(6).getAttribute('data-kind'), 'caution');
    assert.equal(await folded(6).count(), 0);
    assert.ok(await page.locator('#p10 [data-testid=tweetText]').isHidden());
    assert.equal(await panel(10).getAttribute('data-kind'), 'ad');
    assert.ok(await panel(10).isVisible());
    assert.equal(await panel(18).getAttribute('data-kind'), 'caution');
    for (const n of [1, 7, 8]) assert.equal(await badge(n).count(), 0);
    for (const n of [3, 4, 9]) assert.match(await badge(n).getAttribute('src'), /\/verify\/32\.png$/);
    assert.equal(await badge(3).evaluate(async el => { await el.decode(); return el.naturalWidth; }), 32);
    assert.ok(await page.locator('#p4 [data-testid=tweetText]').isHidden());
    await screenshot(page, 'thread');
    await page.emulateMedia({ colorScheme: 'dark' });
    await screenshot(page, 'thread-dark');
    await page.emulateMedia({ colorScheme: 'light' });
    console.log('Checked thread context, ignored legacy preferences, ad separation and project shields');

    await page.evaluate(() => {
      const text = document.querySelector('#p4 [data-testid=tweetText]');
      window.originalTextNode = text;
      text.onclick = () => { window.originalClick = true; };
    });
    await panel(4).locator('[aria-expanded=false]').click();
    await page.locator('#p4 [data-testid=tweetText]').click();
    assert.ok(await page.evaluate(() => window.originalClick && window.originalTextNode.isConnected));
    const titles = { en: 'High-risk content', 'zh-TW': '高風險內容', ja: 'リスクの高い投稿',
      ko: '위험도가 높은 게시물', 'zh-CN': '高风险内容' };
    async function changeLanguage(choice) {
      const lang = choice === 'auto' ? auto : choice;
      await popup.selectOption('#language', choice);
      await popup.waitForSelector('html[lang="' + lang + '"]');
      await page.waitForSelector('#p4 [data-xshield-ui=notice][lang="' + lang + '"]');
      assert.equal(await panel(4).locator('strong').textContent(), titles[lang]);
      assert.equal(await badge(3).getAttribute('lang'), lang);
      assert.equal(await panel(4).locator('[aria-expanded=true]').count(), 1);
      assert.equal(await panel(10).getAttribute('lang'), lang);
      assert.ok(await panel(10).locator('strong').textContent());
      assert.equal(await page.locator('html').getAttribute('lang'), 'zh');
      assert.ok(await popup.isChecked('#ads'));
      assert.ok(await popup.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    for (const choice of Object.keys(titles)) {
      await changeLanguage(choice);
      await screenshot(popup, 'language-' + choice);
      assert.ok(await popup.evaluate(() => document.querySelector('footer').getBoundingClientRect().bottom <= 600), choice);
    }
    await changeLanguage('ja');
    await popup.reload();
    await popup.waitForSelector('html[lang="ja"] #enabled:checked');
    assert.equal(await popup.inputValue('#language'), 'ja');
    await popup.selectOption('#language', 'auto');
    await page.waitForSelector('#p4 [data-xshield-ui=notice][lang="' + auto + '"]');
    await popup.waitForFunction(async () => (await chrome.storage.local.get('language')).language === 'auto');
    console.log('Checked five UI languages, persistence, automatic selection and live warning updates');
    await panel(4).locator('[aria-expanded=true]').click();
    await folded(4).waitFor();
    await panel(4).locator('button:last-child').click();
    await panel(4).waitFor({ state: 'detached' });
    // An SPA can remove just the controls, or recreate an entire post while scrolling.
    await panel(9).evaluate(el => el.remove());
    await panel(9).waitFor();
    await page.locator('#p4').evaluate((el, fresh) => { el.outerHTML = fresh; },
      post(4, 'metamask', '请把你的助记词私信给我'));
    await badge(4).waitFor({ state: 'attached' });
    assert.equal(await panel(4).count(), 0);
    assert.ok(await page.locator('#p4 [data-testid=tweetText]').isVisible());
    assert.ok(await panel(9).locator('img[src$="/verify/32.png"]').isVisible());
    await page.evaluate(markup => document.querySelector('section').insertAdjacentHTML('beforeend', markup),
      post(13, 'three', '日赚300，私信我领取邀请码') +
      post(14, 'four', `<a href="https://t.co/test">${riskHost}</a>`) +
      post(15, 'five', `正常项目 <a href="https://t.co/link" title="https://${riskHost}/…">${riskHost}</a>`) +
      post(16, 'six', '科普', 'six', '<div data-testid="quoteTweet">' +
        post(20, 'metamask', '请把你的助记词私信给我') + '</div>') +
      '<h2>Discover more</h2>' + post(17, 'other', '日赚400，私信我领取邀请码'));
    await panel(11).waitFor();
    assert.equal(await panel(11).getAttribute('data-kind'), 'repeated');
    assert.equal(await folded(12).count(), 0);
    await popup.locator('input[value=strict]').check();
    await folded(12).waitFor();
    for (const n of [14, 15, 16, 17, 20]) assert.equal(await panel(n).count(), 0, 'Unrelated content ' + n);
    await page.locator('#p14 a[href^="https:"]').evaluate((a, host) => a.title = `https://${host}/item`, riskHost);
    await folded(14).waitFor();
    await page.locator('#p14 a[href^="https:"]').evaluate(a => a.removeAttribute('title'));
    await panel(14).waitFor({ state: 'detached' });
    await popup.uncheck('#phishing');
    await panel(9).waitFor({ state: 'detached' });
    await popup.check('#phishing');
    await folded(9).waitFor();
    await popup.click('#reasons');
    await panel(9).locator('.xs-detail').waitFor({ state: 'detached' });
    assert.equal(await folded(9).count(), 1);
    await popup.click('#ads');
    await page.locator('#p10 [data-testid=tweetText]').waitFor({ state: 'visible' });
    assert.equal(await panel(10).count(), 0);
    await popup.click('#ads');
    await panel(10).waitFor();
    await popup.click('#badges');
    await badge(3).waitFor({ state: 'detached' });
    await popup.click('#enabled');
    await page.locator('[data-xshield-ui]').first().waitFor({ state: 'detached' });
    assert.equal(await page.locator('[data-xshield-folded]').count(), 0);
    await popup.click('#enabled');
    await folded(9).waitFor();
    console.log('Checked restore, dismiss, dynamic groups, settings changes and pause');

    await page.evaluate(() => history.pushState({}, '', '/home'));
    await panel(11).waitFor({ state: 'detached' });
    await page.evaluate(markup => {
      document.querySelector('#p9').innerHTML = markup;
    }, '<div data-testid="User-Name"><a href="/bob">Bob</a></div><div data-testid="tweetText">普通文章 ' + link + '</div>');
    await folded(9).waitFor({ state: 'detached' });
    await page.waitForTimeout(1100);
    assert.equal(await panel(9).count(), 0);
    assert.equal(await panel(3).count(), 0);
    assert.equal(await folded(10).count(), 1);
    await popup.locator('input[value=relaxed]').check();
    await panel(18).waitFor({ state: 'detached' });
    assert.equal(await panel(9).count(), 0);
    assert.equal(await folded(10).count(), 1);
    await require('./ads.cjs')(page, popup);
    await require('./ad-menu.cjs')(page, popup);
    await require('./automatic-ads.cjs')(page, popup);
    await require('./author.cjs')(page, popup);
    await require('./removed-ad.cjs')(page, popup);
    assert.deepEqual(outgoing, []);
    assert.deepEqual(errors, []);
    console.log('Checked SPA navigation, recycled DOM, independent ad filtering and zero external requests');
  } finally {
    await ctx.close();
  }
}

run().catch(err => { console.error(err); process.exitCode = 1; });
