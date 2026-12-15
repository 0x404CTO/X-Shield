(() => {
  'use strict';

  // X's UI language and X-Shield's language are independent. Match complete
  // ad-specific actions, never "Not interested", "Report" or free-form prose.
  const normalize = text => text.normalize('NFKC').toLowerCase()
    .replace(/[\p{Cf}\s]/gu, '').replace(/[?…。.!]+$/u, '');
  const actions = new Set([
    '为什么播放这条广告', '为什么显示这条广告', '为什么我会看到这条广告', '为什么会看到这条广告',
    '为什么向我展示这条广告', '为什么会显示这条广告', '为什么我会看到此广告', '为什么是这条广告',
    '对这条广告不感兴趣', '对此广告不感兴趣', '举报广告', '举报这条广告',
    '為什麼播放這條廣告', '為什麼播放這則廣告', '為什麼顯示這則廣告', '為什麼我會看到這則廣告',
    '為什麼會看到這則廣告', '為什麼會顯示這則廣告', '為何會看到這則廣告', '為何顯示這則廣告',
    '為什麼我會看到此廣告', '為什麼我會看到這個廣告', '為什麼會顯示此廣告',
    '對這則廣告不感興趣', '對這條廣告不感興趣', '對此廣告不感興趣', '檢舉廣告', '檢舉這則廣告', '舉報廣告',
    'Why this ad', 'Why am I seeing this ad', 'Why am I being shown this ad', 'Not interested in this ad',
    "I'm not interested in this ad", 'I’m not interested in this ad', 'Report ad', 'Report this ad',
    'この広告が表示されている理由を見る', 'この広告が表示されている理由', 'この広告が表示される理由',
    'この広告が表示されるのはなぜですか', 'この広告に興味がない', 'この広告に興味がありません', '広告を報告', 'この広告を報告',
    '이 광고가 표시되는 이유', '이 광고가 표시되는 이유는', '이 광고가 표시되는 이유는 무엇인가요', '이 광고에 관심이 없습니다',
    '이 광고에 관심 없음', '광고 신고', '광고 신고하기', '이 광고 신고',
    '¿Por qué veo este anuncio', '¿Por qué estoy viendo este anuncio', 'No me interesa este anuncio', 'Denunciar anuncio',
    'Pourquoi cette publicité', 'Pourquoi est-ce que je vois cette publicité', 'Signaler la publicité', 'Signaler cette publicité',
    'Warum sehe ich diese Anzeige', 'Kein Interesse an dieser Anzeige', 'Anzeige melden',
    'Por que estou vendo este anúncio', 'Não tenho interesse neste anúncio', 'Denunciar anúncio'
  ].map(normalize));

  function matches(text) {
    return typeof text === 'string' && text.length <= 100 && actions.has(normalize(text));
  }

  const menus = '[role="menu"],[data-testid="Dropdown"],[data-slot="xds-menu-content"]';
  const items = '[role="menuitem"],[data-slot="xds-menu-item"],button,[role="button"],a[href]';
  function isAdMenu(menu) {
    for (const item of menu.querySelectorAll(items)) {
      if (item.closest(menus) !== menu) continue;
      if (visible(item) && (matches(item.getAttribute('aria-label')) || matches(item.innerText))) return true;
    }
    return false;
  }

  function visible(menu) {
    return menu.isConnected && !menu.closest('[hidden],[aria-hidden="true"],[inert]') &&
      menu.getClientRects().length > 0 && getComputedStyle(menu).visibility !== 'hidden';
  }

  function identity(row) {
    // With no permalink, check the author and content as well as the DOM node.
    if (row.id) return JSON.stringify([row.id, row.handle]);
    const media = row.key.querySelector('video[poster],a[target="_blank"],[data-testid="tweetPhoto"] img');
    return JSON.stringify([row.uid, row.handle, row.text, row.domains,
      media?.getAttribute('poster') || media?.getAttribute('href') || media?.getAttribute('src')]);
  }

  function create(onFound) {
    const dom = XShieldDOM;
    let known = new WeakMap();
    let active, timeout, frame;

    function stop() {
      observer.disconnect();
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      frame = 0;
      active = null;
    }

    function reset() {
      stop();
      known = new WeakMap();
    }

    function findMenu({ trigger, article, previous }) {
      const controls = trigger.getAttribute('aria-controls') || trigger.getAttribute('aria-owns');
      const candidates = [];
      for (const menu of document.querySelectorAll(menus)) {
        if (previous.has(menu) || !visible(menu)) continue;
        const owner = menu.closest('article');
        if (owner && (owner !== article || !dom.owned(menu, article))) continue;
        const labelled = menu.getAttribute('aria-labelledby');
        if (controls && !controls.split(/\s+/).includes(menu.id)) continue;
        if (labelled && (!trigger.id || !labelled.split(/\s+/).includes(trigger.id))) continue;
        if (controls || labelled) return menu;
        if (menu.id && [...document.querySelectorAll('[aria-controls],[aria-owns]')].some(el =>
          (el.getAttribute('aria-controls') || el.getAttribute('aria-owns') || '').split(/\s+/).includes(menu.id))) continue;
        // X can mount a portal under body without any ARIA relationship.
        // Only accept a single newly opened menu, never a pre-existing one.
        if (!menu.querySelector(menus)) candidates.push(menu);
      }
      return candidates.length === 1 ? candidates[0] : null;
    }

    function inspect() {
      frame = 0;
      const state = active;
      if (!state) return;
      const { article, trigger, path, key } = state;
      if (!article.isConnected || path !== location.pathname || !dom.isPost(article)) return stop();
      if (!state.menu) {
        state.menu = findMenu(state);
        if (!state.menu) return;
        clearTimeout(timeout);
      }
      const expanded = trigger.getAttribute('aria-expanded');
      if (expanded === 'true') state.expanded = true;
      if (visible(state.menu) && !(state.expanded && expanded === 'false')) {
        state.ad = isAdMenu(state.menu);
        return;
      }
      // Do not hide or displace X's trigger while its menu is still in use.
      stop();
      if (state.ad && identity(dom.read(article)) === key) {
        known.set(article, key);
        onFound(article);
      }
    }

    // X may add all menu actions and hide some in a later event listener.
    // Check the rendered menu once per frame, ignoring unrelated feed updates.
    const observer = new MutationObserver(records => {
      const menu = active?.menu;
      if (frame || !active) return;
      if (menu?.isConnected && !records.some(({ target }) =>
        target === active.trigger || target.contains(menu) || menu.contains(target))) return;
      frame = requestAnimationFrame(inspect);
    });
    function start(event) {
      if (!event.isTrusted || (event.type === 'pointerdown' && event.button !== 0) ||
          (event.type === 'keydown' && !['Enter', ' ', 'ArrowDown'].includes(event.key))) return;
      const hit = event.target.closest?.(XShieldAds.menu);
      const trigger = hit?.closest('button,[role="button"]') || hit;
      if (!trigger) {
        if (active && !active.menu && event.type === 'pointerdown') stop();
        return;
      }
      if (active?.trigger === trigger) return;
      stop();
      const article = trigger.closest('article');
      if (!article || !dom.isPost(article) || !dom.owned(trigger, article) ||
          trigger.closest([menus, dom.tweetText, dom.card, '[data-engagement-action]'].join(','))) return;
      active = { trigger, article, path: location.pathname, key: identity(dom.read(article)),
        previous: new Set([...document.querySelectorAll(menus)].filter(visible)) };
      observer.observe(document.body, {
        subtree: true, childList: true, characterData: true,
        attributeFilter: ['role', 'aria-hidden', 'aria-expanded', 'aria-controls', 'aria-labelledby',
          'hidden', 'inert', 'class', 'style', 'aria-label']
      });
      timeout = setTimeout(stop, 1500);
    }

    function enable(value) {
      if (!value) stop();
      for (const name of ['pointerdown', 'click', 'keydown']) {
        if (value) document.addEventListener(name, start, true);
        else document.removeEventListener(name, start, true);
      }
    }

    function detected(row) {
      if (!known.has(row.key)) return false;
      if (known.get(row.key) === identity(row)) return true;
      known.delete(row.key);
      return false;
    }

    return { enable, detected, reset };
  }

  globalThis.XShieldAdMenu = { create, matches };
})();
