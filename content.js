(() => {
  'use strict';

  const dom = XShieldDOM;
  const ads = XShieldAds;
  const ui = XShieldUI;
  const receipts = XShieldReceipts;
  const rows = new Map();
  const pending = new Set();
  const cells = new Set();
  const cellSelector = ads.cell + ',' + ads.banner + ',[data-xshield-ad-slot]';
  // Ignore share/referral changes on the same post or home feed, as in core/placements.js.
  function pageKey() {
    const { pathname, search } = location;
    if (!search || !/^\/(?:home|(?:\w+|i\/web)\/status\/\d+)?\/?$/i.test(pathname)) return pathname + search;
    const params = search.slice(1).split('&').filter(p => !/^(?:s|t|ref|ref_url|ref_src|utm_\w+)=/i.test(p));
    return params.length ? pathname + '?' + params.join('&') : pathname;
  }
  const adMenu = XShieldAdMenu.create(article => {
    const cell = article.closest(ads.cell);
    if (cell) cells.add(cell);
    pending.add(article);
    queue();
  });
  // X can unmount and re-create the same post while scrolling. Keep only the
  // most recent explicit choices in memory, scoped to this page.
  const choices = new Map();
  let settings, engine, route, frame, thread;
  let fullScan = false;

  function queue(scan = false) {
    fullScan ||= scan;
    if (!frame) frame = requestAnimationFrame(update);
  }

  function collect(root) {
    root.querySelectorAll('article').forEach(el => pending.add(el));
    root.querySelectorAll(cellSelector).forEach(el => cells.add(el));
  }

  function paint(row) {
    const decision = engine.evaluate(row, row.root, row.group);
    // If late-loading links change the finding, don't reuse a prior dismissal.
    const reasonKey = decision.type === 'ad' ? ['ad', row.handle, row.uid].join('/') :
      [row.handle, row.uid, ...row.domains, decision.type, ...decision.reasons].join('/');
    if (row.reasonKey !== reasonKey) {
      const choice = choices.get(row.id);
      row.state = choice?.reasonKey === reasonKey ? choice.state : {};
      row.reasonKey = reasonKey;
    }
    ui.render(row, decision, settings.reasons, row.state, state => {
      if (rows.get(row.key) !== row) return;
      row.state = state;
      if (row.id) {
        choices.delete(row.id);
        choices.set(row.id, { reasonKey, state });
        if (choices.size > 150) choices.delete(choices.keys().next().value);
      }
      paint(row);
      if (decision.type === 'ad') queue();
      if (!state.ignored) ui.focus(row.key);
    });
  }

  function update() {
    frame = 0;
    const path = pageKey();
    const changedPage = route !== path;
    route = path;
    if (changedPage) {
      thread = null;
      receipts.reset();
      choices.clear();
      adMenu.reset();
      ads.reset();
    }
    if (fullScan || changedPage) {
      collect(document);
      fullScan = false;
    }

    const cellAds = new Map();
    const singleSlots = new Map();
    const standalone = new Map();
    for (const el of cells) {
      const { posts, ad, banner, eligible } = ads.inspectCell(el);
      const card = settings.ads && !posts.length && ads.cardKey(el, ad, eligible);
      for (const post of posts) pending.add(post);
      if (posts.length === 1) {
        cellAds.set(posts[0], ad);
        singleSlots.set(posts[0], el);
      }
      if (card) {
        standalone.set(el, { key: el, standalone: true, banner, ad: true, text: card, domains: [] });
        pending.add(el);
      }
      el.toggleAttribute('data-xshield-ad-slot', settings.ads && (ad || Boolean(card)));
    }
    for (const [key, row] of rows) {
      if (!key.isConnected || (row.standalone ? cells.has(key) && !standalone.has(key) : !dom.isPost(key))) {
        ui.clear(key);
        if (!key.isConnected) key.removeAttribute('data-xshield-ad-slot');
        rows.delete(key);
      }
    }
    cells.clear();
    const id = dom.currentId();
    for (const key of pending) {
      if (!key.isConnected || (!standalone.has(key) && !dom.isPost(key))) continue;
      const next = standalone.get(key) || dom.read(key);
      if (!next.standalone) {
        const slot = singleSlots.get(key);
        const promoted = cellAds.get(key) ?? ads.detect(key);
        if (settings.ads) ads.classify(next, slot, promoted, adMenu);
        else Object.assign(next, { ad: promoted, adPlacement: false, adMenu: false, slot: null });
      }
      const row = rows.get(key);
      const same = !changedPage && row && row.id === next.id && row.handle === next.handle &&
        row.uid === next.uid && row.text === next.text && row.domains.join() === next.domains.join();
      // Reuse the object for the same post so existing controls keep working.
      if (same) Object.assign(row, next);
      else {
        ui.clear(key);
        rows.set(key, { ...next, behavior: next.standalone ? null : XShieldBehavior.analyze(next.text) });
      }
    }

    const root = id && [...rows.values()].find(row => row.id === id && row.handle && !row.ad);
    const replies = new Set();
    if (root) {
      const { handle, uid, name, photo } = root;
      thread = { id, handle, uid, name, photo, container: dom.region(root.key), authors: new Set() };
    } else if (thread && !thread.container?.isConnected) {
      // During hydration X can replace the whole section with a loading
      // placeholder. Only reconnect through a previously matched author reply.
      const match = [...rows.values()].find(row => !row.ad && thread.authors.has(row.id) && row.handle === thread.handle);
      thread.container = match ? dom.region(match.key) : null;
    }
    if (thread) {
      const isReply = dom.replyFilter(root?.key, thread.container);
      for (const row of rows.values()) {
        // When X scrolls the focal post out of the DOM, keep the context of
        // already identified replies only. Never infer new ones from the URL.
        if (row.ad || row.id === id) continue;
        const sameAuthor = row.handle === thread.handle && (!row.uid || !thread.uid || row.uid === thread.uid);
        if (!root && (!row.id || (row.root?.id !== id && !(sameAuthor && thread.authors.has(row.id))))) continue;
        if (!isReply(row.key)) continue;
        replies.add(row);
        if (root && sameAuthor && row.id) thread.authors.add(row.id);
      }
    }
    const groups = settings.spam && replies.size >= 3 ? XShieldBehavior.clusters(replies) : new Map();
    for (const row of rows.values()) {
      const parent = replies.has(row) ? root || thread : null;
      const group = groups.get(row.key);
      if (pending.has(row.key) || row.root !== parent || row.group !== group || pending.has(parent?.key)) {
        row.root = parent;
        row.group = group;
        paint(row);
      }
    }
    if (settings.ads) receipts.sync(rows, settings.reasons);
    pending.clear();
  }

  // Changes inserted by the extension itself must not trigger a rescan.
  const observer = new MutationObserver(records => {
    let structureChanged = false;
    for (const record of records) {
      const target = record.target.nodeType === Node.ELEMENT_NODE ? record.target : record.target.parentElement;
      if (!target) continue;
      const own = target.closest(dom.ownUI);
      if (own) {
        if (own.dataset.xshieldUi === 'receipt') queue();
        // X can clear just the contents of a notice, leaving its shell in place.
        const host = ui.invalidate(own);
        if (host) (host.matches('article') ? pending : cells).add(host);
        continue;
      }
      if (record.attributeName === 'data-xshield-folded' && target.hasAttribute('data-xshield-folded')) continue;
      if (target.closest('[data-testid="like"],[data-testid="unlike"],[data-testid="retweet"],[data-testid="reply"],[data-engagement-action]')) continue;
      if (record.attributeName === 'class' &&
          !/data-ad-disclosure|x-middot-group|whitespace-pre-wrap/.test(record.oldValue + ' ' + target.getAttribute('class'))) continue;
      const article = target.closest('article');
      if (record.type === 'childList') {
        const changed = [...record.addedNodes, ...record.removedNodes];
        for (const el of record.removedNodes) {
          if (el.dataset?.xshieldUi === 'receipt') queue();
          const host = ui.invalidate(el);
          if (host) (host.matches('article') ? pending : cells).add(host);
        }
        if (changed.every(el => el.matches?.(dom.ownUI)) && !ui.missingBadge(article)) continue;
        for (const el of record.addedNodes) {
          if (el.nodeType !== Node.ELEMENT_NODE) continue;
          if (el.matches('article')) pending.add(el);
          if (el.matches(cellSelector)) cells.add(el);
          if (!article) collect(el);
        }
        if (!structureChanged && !article) {
          const structural = 'article,h2,h3,[role="heading"]';
          structureChanged = changed.some(el => el.matches?.(structural) || el.querySelector?.(structural));
        }
      }
      if (article) pending.add(article);
      // Some layouts have both a virtual list item and an older inner cell.
      // Refresh every enclosing slot when X reuses one for a normal post.
      const cell = target.closest(cellSelector);
      for (let el = cell; el; el = el.parentElement?.closest(cellSelector)) cells.add(el);
      // An older placement can acquire or lose its marker outside a cell.
      if (!article && !cell && record.attributeName === 'data-testid' &&
          [record.oldValue, target.dataset.testid].some(id => id === 'placementTracking' || id === 'promotedTweet')) {
        collect(target);
      }
    }
    if (pending.size || cells.size || structureChanged || route !== pageKey()) queue();
  });

  function navigate() {
    if (settings?.enabled && route !== pageKey()) queue();
  }

  function apply(next) {
    settings = next;
    ui.setLanguage(XShieldLanguage.resolve(next.language));
    observer.disconnect();
    if (!next.enabled || !next.ads) {
      ads.reset();
      receipts.reset();
    } else receipts.redraw();
    document.dispatchEvent(new Event(next.enabled && next.ads ? 'xshield:enable' : 'xshield:pause'));
    adMenu.enable(next.enabled && next.ads);
    if (!next.enabled) {
      thread = null;
      adMenu.reset();
      cancelAnimationFrame(frame);
      frame = 0;
      pending.clear();
      cells.clear();
      document.querySelectorAll('[data-xshield-ad-slot]').forEach(el => el.removeAttribute('data-xshield-ad-slot'));
      choices.clear();
      for (const article of rows.keys()) ui.clear(article);
      rows.clear();
      return;
    }
    engine = XShieldRisk.compile(next);
    observer.observe(document, {
      subtree: true, childList: true, characterData: true,
      attributeOldValue: true,
      attributeFilter: ['href', 'src', 'data-testid', 'data-expanded-url', 'title', 'data-user-id',
        'aria-label', 'aria-haspopup', 'data-ad-disclosure', 'data-promoted', 'data-is-promoted', 'data-entry-id',
        'data-item-key', 'data-index', 'data-href', 'data-slot', 'data-anchor-to-hovered-child',
        'target', 'class', 'id', 'data-xshield-folded', 'hidden']
    });
    queue(true);
  }

  document.addEventListener('xshield:placements', () => {
    if (settings?.enabled && settings.ads) queue(true);
  });
  document.addEventListener('DOMContentLoaded', () => {
    if (settings?.enabled && settings.ads) {
      document.dispatchEvent(new Event('xshield:enable'));
      queue(true);
    }
  }, { once: true });
  window.navigation?.addEventListener('currententrychange', navigate);
  window.addEventListener('popstate', navigate);
  window.addEventListener('languagechange', () => {
    if (!settings?.enabled || settings.language !== 'auto') return;
    ui.setLanguage(XShieldLanguage.resolve('auto'));
    receipts.redraw();
    queue();
    for (const row of rows.values()) paint(row);
  });
  XShieldSettings.subscribe(apply);
  XShieldSettings.load().then(initial => { if (!settings) apply(initial); }).catch(() => {
    // Keep the page intact if local storage cannot be read.
    console.warn('X-Shield: local settings unavailable');
  });
})();
