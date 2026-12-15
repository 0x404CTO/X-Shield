// Runs in the page's JS world. No extension API, storage or outbound requests.
// Read only the current timeline's placement metadata. Do not alter the feed.
(() => {
  'use strict';

  const entries = new Map();
  const promoted = /(?:^|-)promoted-(?:tweet|post)-(\d+)(?:-|$)/;
  const postKey = /(?:^|-)(?:tweet|post)-(\d+)(?:-|$)/;
  const event = 'xshield:placements';
  // X can rewrite share/referral parameters after the first render. Keep in
  // sync with content.js. Search and other parameterized timelines stay distinct.
  function pageKey() {
    const { pathname, search } = location;
    if (!search || !/^\/(?:home|(?:\w+|i\/web)\/status\/\d+)?\/?$/i.test(pathname)) return pathname + search;
    const params = search.slice(1).split('&').filter(p => !/^(?:s|t|ref|ref_url|ref_src|utm_\w+)=/i.test(p));
    return params.length ? pathname + '?' + params.join('&') : pathname;
  }
  const initialRoute = pageKey();
  let active = false, revision = 0;
  let route = initialRoute;

  function reset() {
    route = pageKey();
    revision++;
    entries.clear();
  }

  function navigate() {
    if (route !== pageKey()) reset();
  }

  function marker(obj) {
    return !!obj && (obj.isPromoted === true || obj.is_promoted === true ||
      obj.promotedMetadata != null && typeof obj.promotedMetadata === 'object' ||
      obj.promoted_metadata != null && typeof obj.promoted_metadata === 'object');
  }

  // Each entry or module item describes ONE placement. Do not follow quoted
  // tweets, retweeted originals, sibling module items or arbitrary child data.
  function placement(entry) {
    if (!entry || typeof entry !== 'object') return null;
    const key = entry.entryId || entry.entry_id || entry.itemId || entry.item_id || '';
    const content = entry.item || entry.content || entry;
    if (Array.isArray(content.items)) return null;
    const item = content.itemContent || content.item_content || content.content || content;
    const result = item.tweet_results?.result || item.tweetResults?.result;
    const raw = result?.tweet?.rest_id || result?.rest_id || item.tweet_id || item.tweetId || item.rest_id;
    const keyId = String(key).match(postKey)?.[1];
    if (keyId && raw && String(raw) !== keyId) return null;
    const id = typeof raw === 'string' && /^\d{1,20}$/.test(raw) ? raw : keyId;
    const ad = promoted.test(key) || marker(entry) || marker(content) || marker(item);
    return { id, ad };
  }

  function remember(entry) {
    const rec = placement(entry);
    if (!rec?.id) return false;
    const before = entries.get(rec.id);
    // The same status can have both organic and sponsored impressions.
    // In that case its ID alone is no longer sufficient.
    const value = (before || 0) | (rec.ad ? 2 : 1);
    if (before === value) return false;
    entries.set(rec.id, value);
    if (entries.size > 800) entries.delete(entries.keys().next().value);
    return value === 2 || before === 2;
  }

  // X can prefetch another timeline while the current one remains visible.
  function source() {
    const path = location.pathname;
    if (/^\/(?:home)?\/?$/.test(path)) return 'home';
    if (/^\/search\/?$/.test(path)) return 'search';
    if (/^\/(?:\w+|i\/web)\/status\/\d+(?:\/|$)/.test(path)) return 'detail';
    if (/^\/i\/videos?\//.test(path)) return 'video';
    if (/^\/\w{1,15}(?:\/with_replies|\/media)?\/?$/.test(path)) return 'profile';
    return '';
  }

  function indexTimeline(json, generation) {
    navigate();
    if (!active || generation !== revision) return;
    const data = json?.data;
    if (!data) return;
    let changed = false;
    const timeline = {
      home: data.home?.home_timeline_urt || data.home_timeline?.home_timeline_urt,
      detail: data.threaded_conversation_with_injections_v2,
      search: data.search_by_raw_query?.search_timeline?.timeline,
      profile: data.user?.result?.timeline_v2?.timeline,
      video: data.immersiveMedia?.timeline
    }[source()];
    if (!Array.isArray(timeline?.instructions)) return;
    for (const instruction of timeline.instructions) {
      const items = instruction.entries || instruction.moduleItems || instruction.module_items || [instruction.entry];
      if (!Array.isArray(items)) continue;
      for (const entry of items) {
        const group = entry?.content?.items;
        if (Array.isArray(group)) {
          for (const child of group) if (remember(child)) changed = true;
        } else if (remember(entry)) changed = true;
      }
    }
    if (changed) document.dispatchEvent(new Event(event));
  }

  function timelineURL(raw) {
    try {
      const url = new URL(raw, location.href);
      if (url.protocol !== 'https:' || !/^(?:api\.)?(?:x|twitter)\.com$/.test(url.hostname)) return false;
      const operation = url.pathname.match(/^\/(?:i\/api\/)?graphql\/[^/]+\/(\w+)\/?$/)?.[1];
      const allowed = { home: /^Home/, search: /^Search/, detail: /^(Tweet|Post)Detail/,
        profile: /^UserTweets/, video: /^ImmersiveMedia/ };
      return !!operation && !!allowed[source()]?.test(operation);
    } catch { return false; }
  }

  // On a server-rendered page a timeline can precede the first fetch. Read
  // only inert JSON supplied in the document, never execute inline scripts.
  function initialTimeline() {
    if (!active || revision || initialRoute !== pageKey()) return;
    for (const script of document.querySelectorAll('script[type="application/json"]:not([src])')) {
      const json = script.textContent;
      if (json.length > 3_000_000 || !json.includes('"instructions"') || !json.includes('promoted')) continue;
      try { indexTimeline(JSON.parse(json), revision); } catch { /* Skip malformed initial data. */ }
    }
  }

  // Keep X's original promise, response, request arguments and XHR handlers.
  // Read a clone of matching responses only. Never inspect request headers.
  let restore;
  function watchTimelines() {
    const originalFetch = window.fetch;
    const originalOpen = XMLHttpRequest.prototype.open;
    function watchFetch(input) {
      const promise = Reflect.apply(originalFetch, this, arguments);
      if (!active) return promise;
      try {
        if (!timelineURL(input instanceof Request ? input.url : input)) return promise;
        const generation = revision;
        promise.then(response => {
          if (!active || generation !== revision || !response.ok || !timelineURL(response.url)) return;
          return response.clone().json().then(body => indexTimeline(body, generation));
        }).catch(() => {});
      } catch { /* Unsupported request shape. Leave the original untouched. */ }
      return promise;
    }
    function watchOpen(method, url) {
      const result = Reflect.apply(originalOpen, this, arguments);
      if (active && timelineURL(url)) {
        const generation = revision;
        this.addEventListener('loadend', function () {
          if (!active || generation !== revision || this.status !== 200 || !timelineURL(this.responseURL)) return;
          try {
            const json = this.responseType === 'json' ? this.response : JSON.parse(this.responseText);
            indexTimeline(json, generation);
          } catch { /* Not a timeline JSON response. */ }
        }, { once: true });
      }
      return result;
    }
    restore = () => {
      if (window.fetch === watchFetch) window.fetch = originalFetch;
      if (XMLHttpRequest.prototype.open === watchOpen) XMLHttpRequest.prototype.open = originalOpen;
    };
    try { window.fetch = watchFetch; } catch { /* Frozen global. */ }
    try { XMLHttpRequest.prototype.open = watchOpen; } catch { /* Frozen prototype. */ }
  }

  // React's current item props are useful on initial loads, cached timelines
  // and posts without a permalink. Stop before crossing the current list row.
  function mountedAd(el, id) {
    const boundary = el.closest('li[data-index],[data-testid="cellInnerDiv"],[id^="urt"] > ul > li');
    const stop = boundary || el;
    const keys = Object.keys(el);
    const key = keys.find(name => name.startsWith('__reactFiber$'));
    const propsKey = keys.find(name => name.startsWith('__reactProps$'));
    let fiber = key ? el[key] : propsKey && { memoizedProps: el[propsKey] };
    if (!fiber) return;
    // A recycled host can still point at the previous committed fiber.
    if (fiber.alternate) {
      let root = fiber;
      for (let i = 0; i < 150 && root.return; i++) root = root.return;
      if (root.alternate && root.stateNode?.current === root.alternate) fiber = fiber.alternate;
    }
    for (let i = 0; fiber && i < 40; fiber = fiber.return, i++) {
      const host = fiber.stateNode;
      if (host instanceof Element && host !== el && !stop.contains(host)) break;
      const props = fiber.memoizedProps;
      if (promoted.test(fiber.key || '')) {
        const match = fiber.key.match(promoted);
        return !id || match[1] === id;
      }
      if (!props) continue;
      for (const value of [props.entry, props.timelineEntry, props.item, props.itemContent, props.tweet, props]) {
        const rec = placement(value);
        if (rec?.ad) return !id || !rec.id || rec.id === id;
      }
    }
  }

  // Query with the post ID already present on the page, answer with one bit.
  // No raw timeline data or extension preferences cross this boundary.
  function checkPlacement(e) {
    if (!active || !(e.target instanceof Element) || !e.target.matches('article,li,[data-testid="cellInnerDiv"]')) return;
    const id = e.detail;
    if (typeof id !== 'string' || !/^\d{0,20}$/.test(id)) return;
    navigate();
    try {
      const focal = location.pathname.match(/^\/(?:\w+|i\/web)\/status\/(\d+)(?:\/|$)/)?.[1];
      const own = mountedAd(e.target, id);
      const known = entries.get(id);
      // A recheck is for an already confirmed impression. Discard it on
      // conflicting component IDs, organic or mixed data, or the focal post.
      const keep = e.type === 'xshield:recheck' && known === undefined;
      if (own ?? (id !== focal && (known === 2 || keep))) e.preventDefault();
    } catch { /* Unknown component layout: normal DOM detection still runs. */ }
  }
  document.addEventListener('xshield:placement', checkPlacement, true);
  document.addEventListener('xshield:recheck', checkPlacement, true);

  document.addEventListener('xshield:enable', () => {
    if (active) return;
    active = true;
    navigate();
    watchTimelines();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialTimeline, { once: true });
    else initialTimeline();
  });
  document.addEventListener('xshield:pause', () => {
    if (!active) return;
    active = false;
    reset();
    restore?.();
  });
  window.navigation?.addEventListener('currententrychange', navigate);
  window.addEventListener('popstate', navigate);
})();
