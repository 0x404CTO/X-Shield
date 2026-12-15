(() => {
  'use strict';

  const userName = '[data-testid="User-Name"],.x-middot-group';
  const profileGroup = '[data-anchor-to-hovered-child]';
  const tweetText = '[data-testid="tweetText"],div[dir="auto"].whitespace-pre-wrap';
  const card = '[data-testid="card.wrapper"]';
  const quote = '[data-testid="quoteTweet"],[data-testid="quotedTweet"],[data-testid="quoteTweetContainer"],' +
    '[data-slot="embedded-tweet-frame"]';
  const ownUI = '[data-xshield-ui]';
  const internal = new Set(['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com']);
  const status = /^\/([a-z0-9_]{1,15}|i\/web)\/status\/(\d+)(?:\/|$)/i;

  function isPost(node) {
    return node.matches('article') && !node.parentElement?.closest('article,' + quote);
  }

  // X also renders quotes as a clickable div rather than a nested article.
  function owned(node, article) {
    for (let el = node; el && el !== article; el = el.parentElement) {
      if (el.matches('article,' + ownUI + ',' + quote)) return false;
      if (el.matches('div[role="link"]') && !el.matches(card) &&
          el.querySelector(userName + ',' + tweetText)) return false;
    }
    return true;
  }

  function first(article, selector) {
    for (const el of article.querySelectorAll(selector)) {
      if (owned(el, article)) return el;
    }
    return null;
  }

  function url(raw) {
    if (!raw || raw.length > 4096 || /[\s…]|\.{3}/u.test(raw)) return null;
    try {
      const dest = new URL(raw, location.origin);
      if (dest.protocol === 'https:' || dest.protocol === 'http:') return dest;
    } catch { /* Incomplete markup while a post is being mounted. */ }
    return null;
  }

  function localPath(link, attr = 'href') {
    const dest = url(link?.getAttribute(attr));
    return dest && internal.has(dest.hostname) ? dest.pathname : '';
  }

  function profile(link) {
    return localPath(link).match(/^\/([a-z0-9_]{1,15})\/?$/i)?.[1].toLowerCase() || '';
  }

  function author(article) {
    // X's expanded post has a separate name block and a plain text date.
    // Replies wrap that same block in .x-middot-group, often with avatar
    // and affiliation links before the visible @handle.
    for (const header of article.querySelectorAll(userName + ',' + profileGroup)) {
      if (!owned(header, article) || header.closest(tweetText + ',' + card)) continue;
      const links = [...header.querySelectorAll('a[href]')].filter(link => owned(link, article) && profile(link));
      const account = links.find(a => a.textContent.trim().toLowerCase() === '@' + profile(a));
      if (!account && header.matches(profileGroup) && !header.matches(userName)) continue;
      const handle = profile(account || links[0]);
      if (!handle) continue;
      const authorLink = links.find(a => profile(a) === handle && a.textContent.trim() && a !== account) ||
        account || links[0];
      const name = authorLink.textContent.trim();
      return { header, handle, name: name.startsWith('@') ? '' : name, authorLink };
    }
    return { header: null, handle: '', name: '', authorLink: null };
  }

  function identity(article) {
    const { header, handle, name, authorLink } = author(article);
    let id = '';
    // Use the author's own permalink, never the first status URL in the body.
    const wrapper = article.parentElement?.closest('[data-href*="/status/"]:is([role="link"],[role="article"])');
    const paths = [localPath(wrapper, 'data-href')];
    for (const link of header?.querySelectorAll('a[href*="/status/"]') || []) paths.push(localPath(link));
    for (const link of article.querySelectorAll('a[href*="/status/"]')) {
      if (!owned(link, article) || link.closest(tweetText + ',' + card)) continue;
      const path = localPath(link);
      if (link.matches('[aria-hidden="true"]') || link.querySelector('time') ||
          (handle && path && path === location.pathname && currentId())) paths.push(path);
    }
    for (const path of paths) {
      const match = path.match(status);
      if (match && (match[1] === 'i/web' || !handle || match[1].toLowerCase() === handle)) {
        id = match[2];
        break;
      }
    }
    const uid = [authorLink, header, article].map(el => el?.getAttribute('data-user-id'))
      .find(value => /^[1-9]\d{0,19}$/.test(value)) || '';
    const img = first(article, '[data-testid^="UserAvatar-Container-"] img, [data-testid="Tweet-User-Avatar"] img');
    const avatar = url(img?.getAttribute('src'));
    const photo = avatar?.hostname === 'pbs.twimg.com' && avatar.pathname.startsWith('/profile_images/')
      ? avatar.pathname : '';
    return { header, id, handle, name, uid, photo, authorLink };
  }

  function prose(body) {
    if (!body) return '';
    // An address such as github.com/example is not part of the author's intent.
    const parts = [];
    function visit(node) {
      if (node.nodeType === Node.TEXT_NODE) parts.push(node.data);
      else if (node.nodeType === Node.ELEMENT_NODE) {
        if (node.matches('br')) parts.push('\n');
        else if (node.matches('article,div[role="link"],' + quote) ||
                 (node.matches('a[href]') && !localPath(node))) parts.push(' ');
        else for (const child of node.childNodes) visit(child);
      }
    }
    visit(body);
    return parts.join('').trim();
  }

  function links(article, body) {
    const domains = new Set();
    let external = false;
    const anchors = [...(body?.querySelectorAll('a[href]') || []),
      ...article.querySelectorAll(card + ' a[href], a[data-testid="card.wrapper"][href]')];
    for (const link of anchors) {
      if (!owned(link, article)) continue;
      let dest = url(link.getAttribute('href'));
      if (!dest || internal.has(dest.hostname)) continue;
      external = true;
      if (dest.hostname === 't.co') {
        // Never visit a link or treat its display text as a verified destination.
        const expanded = link.getAttribute('data-expanded-url') || link.getAttribute('title');
        if (!/^https?:\/\//i.test(expanded || '')) continue;
        dest = url(expanded);
      }
      if (!dest || internal.has(dest.hostname) || dest.hostname === 't.co') continue;
      domains.add(dest.hostname.replace(/\.$/, ''));
    }
    return { external, domains: [...domains] };
  }

  function read(article) {
    const body = first(article, tweetText);
    return {
      key: article,
      ...identity(article), ...links(article, body),
      text: prose(body)
    };
  }

  function currentId() {
    return location.pathname.match(/^\/(?:[a-z0-9_]{1,15}|i\/web)\/status\/(\d+)\/?$/i)?.[1] || '';
  }

  function region(article) {
    return article.closest('section,[data-testid="primaryColumn"],main');
  }

  function replyFilter(root, container) {
    if (!container) return () => false;
    const follows = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    // X may append unrelated recommendations inside the same timeline.
    const end = [...container.querySelectorAll('[role="heading"], h2, h3')].find(heading =>
      !heading.closest('article') && (!root || follows(root, heading)) &&
      /^(Discover more|More posts|You might like|相关推荐|相關推薦|更多推荐|更多推薦|发现更多|探索更多|你可能喜欢|你可能喜歡|更多帖子|更多貼文|おすすめのポスト|もっと見つける|관련 게시물|더 찾아보기|추천 게시물)$/i.test(heading.textContent.trim()));
    return article => container === region(article) && (!root || follows(root, article)) &&
      (!end || follows(article, end));
  }

  globalThis.XShieldDOM = { read, isPost, currentId, region, replyFilter, owned, ownUI, userName, tweetText, quote, card };
})();
