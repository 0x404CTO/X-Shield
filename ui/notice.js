(() => {
  'use strict';

  const messages = {
    'zh-CN': {
      author: '原作者',
      sameAuthor: '这条回复与主帖来自同一账号',
      project: '内置项目名单 · 用户名匹配',
      checkPost: '。请单独核实帖子内容。',
      ad: '本条信息可能为广告，已被屏蔽',
      removedAd: '已屏蔽一条疑似广告',
      unavailable: '原帖已从信息流移除，无法展开',
      adOpen: '本条信息可能为广告',
      adPlacement: 'X 的信息流将这条帖子标记为推广内容',
      adMenu: '这条帖子的菜单中有广告专属选项',
      marketing: '疑似营销引流',
      repeated: '疑似重复推广',
      caution: '请留意这条推文',
      danger: '高风险内容',
      domain: '链接域名命中内置风险规则',
      secret: '疑似索要助记词或私钥',
      input: '输入助记词或私钥前，请核实操作环境',
      identity: '账号名称等特征与其他账号相似，可能存在冒充行为',
      lookalike: '链接域名与项目官网相似',
      copy: '多个账号发布了相似的推广文案',
      domainGroup: '多个账号在推广同一域名',
      both: '多个账号用相似文案推广同一域名',
      contact: '对方自称客服，要求你联系他们',
      wallet: '以领取奖励为由引导你操作钱包',
      urgent: '限时奖励附带外部链接',
      request: '引导你领奖、操作钱包或发送私信',
      redirect: '附带外部链接',
      show: '查看原文',
      collapse: '重新折叠',
      dismiss: '本页忽略',
      dismissHint: '仅忽略当前页面上这条帖子的提示，不会发送反馈。'
    },
    'zh-TW': {
      author: '原作者',
      sameAuthor: '這則回覆與原貼文來自同一帳號',
      project: '內建專案名單 · 使用者名稱相符',
      checkPost: '。請另外查證貼文內容。',
      ad: '這則訊息可能是廣告，已封鎖',
      removedAd: '已封鎖一則疑似廣告',
      unavailable: '原貼文已從動態消息移除，無法展開',
      adOpen: '這則訊息可能是廣告',
      adPlacement: 'X 的動態消息將這則貼文標示為推廣內容',
      adMenu: '這則貼文的選單中有廣告專屬選項',
      marketing: '疑似為行銷導流的回覆',
      repeated: '疑似重複推廣',
      caution: '請留意這則貼文',
      danger: '高風險內容',
      domain: '連結的網域符合內建風險規則',
      secret: '疑似索取助記詞或私鑰',
      input: '輸入助記詞或私鑰前，請確認操作環境是否安全',
      identity: '帳號名稱等特徵與其他帳號相似，可能有冒用身分的情形',
      lookalike: '連結的網域與專案官網相似',
      copy: '多個帳號發布了相似的推廣文案',
      domainGroup: '多個帳號在推廣同一個網域',
      both: '多個帳號用相似的文案推廣同一個網域',
      contact: '對方自稱客服，要求你與他們聯絡',
      wallet: '以領取獎勵為由引導你操作錢包',
      urgent: '限時獎勵附有外部連結',
      request: '引導你領獎、操作錢包或傳送私訊',
      redirect: '附有外部連結',
      show: '查看原文',
      collapse: '重新收合',
      dismiss: '在本頁忽略',
      dismissHint: '只忽略本頁這則貼文的提示，不會傳送任何回饋。'
    },
    en: {
      author: 'Author',
      sameAuthor: 'This reply is from the account that wrote the original post',
      project: 'Handle matches the built-in project list',
      checkPost: '. Check each post separately.',
      ad: 'Possible ad hidden',
      removedAd: 'One possible ad hidden',
      unavailable: 'The post is no longer in the feed and cannot be expanded',
      adOpen: 'This may be an ad',
      adPlacement: 'X marked this post as promoted in the feed',
      adMenu: 'The post menu contains an ad-specific option',
      marketing: 'Possible promotional reply',
      repeated: 'Possible repeated promotion',
      caution: 'Check this post carefully',
      danger: 'High-risk content',
      domain: 'The link points to a domain on the built-in risk list',
      secret: 'Possible request for a recovery phrase or private key',
      input: 'Check where you are entering a recovery phrase or private key',
      identity: 'Similar account details suggest possible impersonation',
      lookalike: 'The domain resembles an official project domain',
      copy: 'Several accounts posted similar promotions',
      domainGroup: 'Several accounts promote the same domain',
      both: 'Several accounts use similar wording to promote the same domain',
      contact: 'Someone claiming to be support asks you to contact them',
      wallet: 'Asks you to use your wallet to claim a reward',
      urgent: 'Offers a limited-time reward with an external link',
      request: 'Asks you to claim a reward, use a wallet or send a direct message',
      redirect: 'Includes an external link',
      show: 'Show post',
      collapse: 'Collapse',
      dismiss: 'Dismiss here',
      dismissHint: 'Dismiss this notice only for this post on this page. No feedback is sent.'
    },
    ja: {
      author: '投稿者本人',
      sameAuthor: '元の投稿と同じアカウントからの返信です',
      project: '内蔵のプロジェクト一覧のユーザー名と一致',
      checkPost: '。投稿の内容は個別に確認してください。',
      ad: '広告の可能性があるため非表示にしました',
      removedAd: '広告と思われる投稿を1件非表示にしました',
      unavailable: '元の投稿はタイムラインから削除されたため表示できません',
      adOpen: '広告の可能性があります',
      adPlacement: 'X のタイムラインでプロモーションとして配信された投稿です',
      adMenu: '投稿のメニューに広告専用の項目があります',
      marketing: '宣伝目的の返信の可能性があります',
      repeated: '同じ宣伝が繰り返されている可能性があります',
      caution: 'この投稿にご注意ください',
      danger: 'リスクの高い投稿',
      domain: 'リンク先のドメインが内蔵の危険ドメイン一覧に含まれています',
      secret: 'リカバリーフレーズや秘密鍵を聞き出そうとしている可能性があります',
      input: 'リカバリーフレーズや秘密鍵を入力する前に、入力先を確認してください',
      identity: '名前などが別のアカウントに似ており、なりすましの可能性があります',
      lookalike: 'リンク先のドメインがプロジェクトの公式サイトに似ています',
      copy: '複数のアカウントが似た文面で宣伝しています',
      domainGroup: '複数のアカウントが同じドメインを宣伝しています',
      both: '複数のアカウントが似た文面で同じドメインを宣伝しています',
      contact: 'サポート担当者を名乗り、連絡を求めています',
      wallet: '報酬を受け取るためにウォレットの操作を求めています',
      urgent: '期間限定の特典を案内し、外部リンクに誘導しています',
      request: '報酬の受け取り、ウォレットの操作、または DM の送信を促しています',
      redirect: '外部リンクが含まれています',
      show: '投稿を表示',
      collapse: '折りたたむ',
      dismiss: '通知を閉じる',
      dismissHint: 'このページでこの投稿の通知だけを非表示にします。フィードバックは送信されません。'
    },
    ko: {
      author: '원글 작성자',
      sameAuthor: '원글을 작성한 계정의 답글입니다',
      project: '기본 제공 프로젝트 목록의 사용자 아이디와 일치합니다',
      checkPost: '. 게시물 내용은 별도로 확인하세요.',
      ad: '광고로 의심되어 숨겼습니다',
      removedAd: '광고로 의심되는 게시물 1개를 숨겼습니다',
      unavailable: '원본 게시물이 피드에서 사라져 펼칠 수 없습니다',
      adOpen: '광고일 수 있습니다',
      adPlacement: 'X 피드에서 프로모션으로 표시된 게시물입니다',
      adMenu: '게시물 메뉴에 광고 전용 항목이 있습니다',
      marketing: '홍보성 답글로 의심됩니다',
      repeated: '반복 홍보로 의심됩니다',
      caution: '이 게시물에 주의하세요',
      danger: '위험도가 높은 게시물',
      domain: '링크의 도메인이 기본 제공 위험 도메인 목록에 있습니다',
      secret: '복구 문구나 개인 키를 요구하는 것으로 보입니다',
      input: '복구 문구나 개인 키를 입력하기 전에 입력할 곳이 안전한지 확인하세요',
      identity: '계정 이름 등이 다른 계정과 비슷해 사칭일 수 있습니다',
      lookalike: '링크의 도메인이 프로젝트 공식 사이트의 도메인과 비슷합니다',
      copy: '여러 계정이 비슷한 홍보 문구를 게시했습니다',
      domainGroup: '여러 계정이 같은 도메인을 홍보하고 있습니다',
      both: '여러 계정이 비슷한 문구로 같은 도메인을 홍보하고 있습니다',
      contact: '고객 지원 담당자라고 밝히며 연락을 요청합니다',
      wallet: '보상을 받으려면 지갑을 사용하라고 요구합니다',
      urgent: '기간 한정 보상을 안내하며 외부 링크로 유도합니다',
      request: '보상 수령, 지갑 사용 또는 쪽지 전송을 유도합니다',
      redirect: '외부 링크가 포함되어 있습니다',
      show: '게시물 보기',
      collapse: '다시 접기',
      dismiss: '이 페이지에서 무시',
      dismissHint: '이 페이지에서 이 게시물의 알림만 무시합니다. 피드백은 전송되지 않습니다.'
    }
  };

  let language = 'en';
  let labels = messages[language];

  function setLanguage(locale) {
    language = Object.hasOwn(messages, locale) ? locale : 'en';
    labels = messages[language];
  }

  function node(tag, cls, text) {
    const el = document.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    return el;
  }

  function icon(name) {
    const img = node('img', 'xs-icon');
    img.alt = '';
    img.draggable = false;
    img.src = chrome.runtime.getURL('images/' + name + '/32.png');
    return img;
  }

  function shield(mark) {
    if (mark === 'author') {
      const badge = node('span', 'xs-original', labels.author);
      badge.lang = language;
      badge.title = 'X-Shield · ' + labels.sameAuthor + labels.checkPost;
      badge.setAttribute('role', 'img');
      badge.setAttribute('aria-label', labels.author + ' · ' + badge.title);
      badge.prepend(glyph('xs-shield', 'M12 1.5 21 5v6c0 5.5-3.8 9.4-9 11.5C6.8 20.4 3 16.5 3 11V5z' +
        'M7 11.8l3.6 3.6L17.5 8.5 16 7l-5.4 5.4-2.1-2.1z'));
      return badge;
    }
    const badge = icon('verify');
    badge.lang = language;
    badge.title = badge.alt = 'X-Shield · ' + labels[mark] + labels.checkPost;
    return badge;
  }

  function glyph(cls, d) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', cls);
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.append(path);
    return svg;
  }

  function hiddenIcon() {
    return glyph('xs-eye', 'M3 3l18 18M9.4 5.5A11 11 0 0 1 12 5c6 0 10 7 10 7a20 20 0 0 1-3 3.8M6 6.8A18 18 0 0 0 2 12s4 7 10 7a10 10 0 0 0 5.5-1.6M10 10a3 3 0 0 0 4 4');
  }

  function addBadge(row, mark) {
    const badge = shield(mark);
    badge.translate = false;
    badge.dataset.xshieldUi = 'badge';
    badge.dataset.kind = mark;
    if (row.authorLink) row.authorLink.after(badge);
    else row.header.append(badge);
    return badge;
  }

  function button(text, callback) {
    const el = node('button', 'xs-button', text);
    el.type = 'button';
    el.addEventListener('click', e => {
      e.preventDefault();
      callback();
    });
    return el;
  }

  function addNotice(row, host, decision, showReasons, state, change) {
    const { type, reasons } = decision;
    const panel = node('div', 'xs-panel');
    panel.translate = false;
    panel.lang = language;
    panel.dataset.xshieldUi = row.receipt ? 'receipt' : 'notice';
    panel.dataset.kind = type;
    for (const event of ['click', 'pointerdown', 'keydown']) {
      panel.addEventListener(event, e => e.stopPropagation());
    }
    const title = node('div', 'xs-title');
    if (type === 'danger') title.append(icon('dangerous'));
    else if (type === 'ad' && !state.open) title.append(hiddenIcon());
    else if (type !== 'ad' && reasons.length) title.append(node('span', 'xs-alert', '!'));
    const headline = row.receipt ? labels.removedAd : type === 'ad' && state.open ? labels.adOpen : labels[type];
    title.append(node('span', 'xs-brand', 'X-Shield'), node('strong', '', headline));
    if (row.handle && (decision.fold || row.receipt) && !state.open) {
      title.append(node('span', 'xs-author', '@' + row.handle));
      // Keep a folded warning visually unambiguous even for the author.
      if (decision.badge === 'author') title.append(node('span', 'xs-author', labels.author));
      else if (decision.badge) title.append(shield(decision.badge));
    }
    const summary = node('div', 'xs-summary');
    summary.append(title);
    if (showReasons && reasons.length) {
      summary.append(node('div', 'xs-detail', reasons.map(code => labels[code]).join(' · ')));
    }
    panel.append(summary);
    const controls = node('div', 'xs-actions');
    if (decision.fold) {
      const toggle = button(state.open ? labels.collapse : labels.show,
        () => change({ open: !state.open }));
      toggle.setAttribute('aria-expanded', String(Boolean(state.open)));
      controls.append(toggle);
    }
    const dismiss = button(labels.dismiss, () => change({ ignored: true }));
    dismiss.title = labels.dismissHint;
    controls.append(dismiss);
    panel.append(controls);
    if (row.receipt) host.append(panel);
    else if (row.banner) host.before(panel);
    else host.prepend(panel);
    if (decision.fold && !state.open) host.setAttribute('data-xshield-folded', '');
    return panel;
  }

  function receipt(host, handle, showReasons, dismiss) {
    return addNotice({ receipt: true, handle }, host,
      { type: 'ad', reasons: ['unavailable'], fold: false }, showReasons, {}, dismiss);
  }

  const views = new WeakMap();
  const panels = new WeakMap();

  function clear(article) {
    const view = views.get(article);
    if (view?.panel) panels.delete(view.panel);
    view?.panel?.remove();
    view?.badge?.remove();
    view?.host.removeAttribute('data-xshield-folded');
    views.delete(article);
  }

  function render(row, decision, showReasons, state, change) {
    const article = row.key;
    const host = decision.type === 'ad' && row.slot ? row.slot : article;
    const prev = views.get(article);
    const signature = JSON.stringify([language, row.id, row.handle, decision, showReasons, state, row.banner]);
    if (prev?.signature === signature && prev.header === row.header && prev.authorLink === row.authorLink && prev.host === host &&
        (!prev.panel || host.hasAttribute('data-xshield-folded') === (decision.fold && !state.open)) &&
        (!prev.badge || row.header?.contains(prev.badge)) &&
        (!prev.panel || (row.banner ? host.previousElementSibling === prev.panel : prev.panel.parentNode === host))) return;

    clear(article);
    const view = { signature, header: row.header, authorLink: row.authorLink, host };
    if (decision.badge && row.header) view.badge = addBadge(row, decision.badge);
    if (decision.type && !state.ignored) {
      view.panel = addNotice(row, host, decision, showReasons, state, change);
      panels.set(view.panel, view);
    }
    views.set(article, view);
  }

  function invalidate(el) {
    const view = panels.get(el);
    if (!view?.host.isConnected) return null;
    view.signature = null;
    return view.host;
  }

  function missingBadge(article) {
    const badge = views.get(article)?.badge;
    return badge && !article.contains(badge);
  }

  function focus(key) {
    views.get(key)?.panel?.querySelector('button[aria-expanded]')?.focus({ preventScroll: true });
  }

  globalThis.XShieldUI = { setLanguage, clear, render, receipt, invalidate, missingBadge, focus };
})();
