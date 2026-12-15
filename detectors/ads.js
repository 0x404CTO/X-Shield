(() => {
  'use strict';

  const dom = XShieldDOM;
  const cell = '[data-testid="cellInnerDiv"],li[data-index],[id^="urt"] > ul > li';
  const banner = '[data-testid="whoToFollowSspAd"],[id^="div-gpt-ad-"],iframe[id^="google_ads_iframe"]';
  const placement = '[data-testid="placementTracking"],[data-testid="promotedTweet"]';
  const indicator = '[data-testid="promotedIndicator"],[data-testid="promotedTweet"],[data-testid="adDisclosure"],' +
    '[data-ad-disclosure]:not([data-ad-disclosure="false"]),[data-promoted="true"],[data-is-promoted="true"]';
  const impression = '[data-testid="top-impression-pixel"]';
  const organic = '[data-promoted="false"],[data-is-promoted="false"],[data-ad-disclosure="false"]';
  const context = '[data-testid="socialContext"],[class*="data-ad-disclosure"]';
  const menu = '[data-testid="caret"],[aria-haspopup="menu"],[data-slot="xds-menu-trigger"],button:has([href="#icon-more-dots-hor"])';
  const nonAd = [dom.tweetText, dom.quote, dom.ownUI, '[data-post-avatar]',
    '[role="menu"]', '[data-testid="Dropdown"]', '[data-slot="xds-menu-content"]'].join(',');
  const excluded = [nonAd, dom.card,
    '[data-testid="videoPlayer"]', '[data-testid="tweetPhoto"]', '[data-engagement-action]', '[href*="quick_promote_web"]',
    'time'].join(',');
  const candidates = [indicator, context, 'span', 'a', 'button', '[role="button"]', '[aria-label]', '[title]',
    '[target="_blank"] div', 'header > div', 'div[dir="auto"]', ':scope > div'].join(',');
  const outside = ':is(' + candidates + ',' + impression + '):not(article *)';

  // Match the whole disclosure, independent of the extension's display language.
  // textContent joins fragments such as "来自 " + <a>advertiser</a> + " 的广告".
  function label(raw) {
    if (!raw || raw.length > 180) return false;
    const text = raw.normalize('NFKC').replace(/\p{Cf}/gu, '').trim().replace(/\s+/gu, ' ');
    return /^(?:Ad|Promoted|Sponsored|[广廣] ?告|推 ?[广廣]|広告|プロモーション|광고|프로모션)$/iu.test(text) ||
      /^(?:来自|來自) ?\S.{0,100}? ?的 ?(?:[广廣] ?告|推 ?[广廣])$/u.test(text) ||
      /^(?:Ad|Promoted|Sponsored) (?:by|from) \S.{0,100}$/iu.test(text) ||
      /^\S.{0,100}?(?:からの広告|のプロモーション|의 광고)$/u.test(text);
  }

  function inMenuRow(el, root) {
    for (let node = el; node && node !== root; node = node.parentElement) {
      const next = node.nextElementSibling;
      if (next?.matches(menu)) return true;
      if (node.parentElement?.matches(dom.userName)) break;
    }
    return false;
  }

  function disclosure(root) {
    if (root.matches(indicator) || label(root.getAttribute('aria-label'))) return true;
    const post = root.matches('article');
    for (const el of root.querySelectorAll(post ? candidates : outside)) {
      const explicit = el.matches(indicator) || (!post && el.matches(impression));
      const attr = label(el.getAttribute('aria-label')) || label(el.getAttribute('title'));
      if (!explicit && !attr && !label(el.textContent)) continue;
      if (!dom.owned(el, root) || el.closest(nonAd)) continue;
      // An explicit disclosure on a video or a card is meaningful even when
      // the card title or the author's display name would be ambiguous.
      if (el.matches(indicator)) return true;
      if (el.closest(excluded)) continue;
      // A wrapper around an entire post or quote can also have matching text.
      if (!attr && !explicit && el.querySelector('article,' + excluded + ',' + dom.userName)) continue;
      if (explicit) return true;
      if (el.matches('img,video')) continue;
      const header = el.closest(dom.userName);
      if (header && !(header.querySelector('a[href]') && inMenuRow(el, root) && !el.closest('a') && !el.querySelector('a'))) continue;
      if (post && el.closest('article [lang]') && !inMenuRow(el, root)) continue;
      if (el.closest(context) || inMenuRow(el, root)) return true;
      if (attr && !el.closest('a[href]')) return true;
      if (el.closest('[target="_blank"]') || el.matches('button,[role="button"]')) return true;
      if (!post && !el.closest('a')) {
        // A disclosure can wrap a link to the sponsor. A lone link could be a name.
        const link = el.querySelector('a');
        if (!link || link.textContent.trim() !== el.textContent.trim()) return true;
      }
      // Legacy labels can be simple text next to the author or below the post.
      // Only accept this fallback where the body has its own identifiable node.
      if (post && !el.closest('a') && root.querySelector(dom.tweetText)) return true;
    }
    return false;
  }

  function metadata(el, id = '', slot, previous = false) {
    for (let node = el; node; node = node.parentElement) {
      if (node.matches(organic)) return false;
      const entry = node.getAttribute('data-entry-id') || node.getAttribute('data-item-key') || '';
      const ad = entry.match(/(?:^|-)promoted-(?:tweet|post)-(\d+)(?:-|$)/);
      if (ad) return !id || id === ad[1];
      if (!slot || node === slot) break;
    }
    const promoted = !el.dispatchEvent(new CustomEvent(previous ? 'xshield:recheck' : 'xshield:placement', {
      bubbles: true, cancelable: true, detail: id
    }));
    return promoted && ![...el.querySelectorAll(organic)].some(node =>
      dom.owned(node, el) && !node.closest(nonAd));
  }

  // X may remove disclosures and impression pixels or remount the article
  // after hydration. Only carry evidence across renders of this exact slot.
  let confirmed = new WeakMap();
  function reset() {
    confirmed = new WeakMap();
  }

  function cardKey(el, disclosed, eligible) {
    // Never reuse a card on its position alone. The same destination, copy
    // and media must still occupy the same slot after a tracking pixel goes.
    const prior = confirmed.get(el)?.card;
    if (!disclosed && !eligible) return '';
    if (!disclosed && !prior && !metadata(el)) return '';
    const link = el.querySelector('a[href]');
    const url = link?.getAttribute('href');
    const media = el.querySelector('iframe[src],video[poster],img[src]');
    const src = media?.getAttribute('poster') || media?.getAttribute('src');
    const text = JSON.stringify([el.dataset.index, el.dataset.entryId, el.dataset.itemKey,
      url, link?.textContent, el.getAttribute('src'), src]);
    if (!disclosed && prior && !metadata(el, '', null, prior === text)) {
      confirmed.delete(el);
      return '';
    }
    if (eligible && url && (link.textContent.trim() || src)) confirmed.set(el, { card: text });
    else confirmed.delete(el);
    return text;
  }

  function classify(row, slot, disclosed, menu) {
    const host = slot || row.key;
    const prior = confirmed.get(host);
    const index = host.getAttribute('data-index');
    const entry = host.getAttribute('data-entry-id') || host.getAttribute('data-item-key');
    // A permalink/UID may arrive after the disclosure. Without a permalink,
    // require an unchanged author and body plus a placement-specific signal.
    const content = (!row.id || prior?.content) && row.handle && row.text &&
      JSON.stringify([row.handle, row.text, row.domains]);
    const same = Boolean(prior && !prior.card && index === prior.index && (!entry || entry === prior.entry) &&
      (!row.handle || !prior.handle || row.handle === prior.handle) &&
      (!row.uid || !prior.uid || row.uid === prior.uid) &&
      (prior.id ? prior.id === row.id : content && content === prior.content && (row.id || prior.strong)));
    const placement = !disclosed && metadata(row.key, row.id, slot, same);
    row.adMenu = !disclosed && (placement ? Boolean(same && prior.menu) : menu.detected(row));
    row.adPlacement = placement && (!same || prior.placement);
    row.ad = disclosed || placement || row.adMenu;
    row.slot = row.ad && slot;
    if (!row.ad || (!row.id && !content)) {
      confirmed.delete(host);
      return;
    }
    const strong = !row.id && (placement || row.adMenu || !!slot?.querySelector(impression + ':not(article *)'));
    confirmed.set(host, { id: row.id, handle: row.handle || (same && prior.handle),
      uid: row.uid || (same && prior.uid), index, entry: entry || (same && prior.entry),
      content: row.id ? '' : content, strong, placement: row.adPlacement, menu: row.adMenu });
  }

  function detect(article) {
    // The same tracking attribute also occurs INSIDE normal video players and
    // follow buttons. Only a wrapper dedicated to this post counts on its own.
    const wrapper = article.closest(placement);
    if (wrapper && ![...wrapper.querySelectorAll('article')].some(post => post !== article && dom.isPost(post))) return true;
    return disclosure(article);
  }

  // New timelines can render a sponsored card without an article at all.
  // Never attribute an outer label to multiple posts in a conversation cell.
  function inspectCell(el) {
    if (!el.isConnected || el.closest('article,' + dom.quote)) return { posts: [], ad: false };
    if (el.matches(banner)) {
      return { posts: [], ad: !el.parentElement?.closest(banner), banner: true };
    }
    if (!el.matches(cell) || el.querySelector(banner) ||
        el.querySelector(':is(' + cell + '):not(article *)')) return { posts: [], ad: false };
    const posts = [...el.querySelectorAll('article')].filter(dom.isPost);
    const ad = posts.length <= 1 && ((posts.length === 1 && detect(posts[0])) || disclosure(el));
    return { posts, ad, eligible: true };
  }

  globalThis.XShieldAds = { cell, banner, menu, detect, inspectCell, cardKey, classify, reset };
})();
