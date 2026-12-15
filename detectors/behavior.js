(() => {
  'use strict';

  // Keep link paths and handles out of the language rules. URLs are checked separately.
  function plain(text) {
    return text.normalize('NFKC').toLowerCase()
      .replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/gu, '')
      .replace(/https?:\/\/[^\s。，！？、；\p{Script=Han}]+|@[a-z0-9_]+/gu, ' ')
      .replace(/[ \t]+/g, ' ').replace(/(\p{Script=Han}) (?=\p{Script=Han})/gu, '$1').trim();
  }

  const matches = (...patterns) => text => patterns.some(pattern => pattern.test(text));
  const report = matches(
    /(?:有人|别人|对方|陌生人)(?:说|问我|让我|要求|叫我|私信我)|如果有人|私信我说|收到.{0,8}(?:私信|短信)/,
    /(?:诈骗|骗局|骗子|钓鱼|诈骗者)(?:的|常用|常见|通常)?(?:话术|案例|示例|短信|私信|说|写道|邮件)|(?:网页|页面)提示/,
    /举个例子|例如|例子[:如]|示例|(?:反诈|诈骗)话术/,
    /\b(?:asked me|asking for|if (?:anyone|someone)|asks you|told me to|sent me a dm|(?:scam |for )example)\b|^example:/,
  );
  const isWarning = matches(
    /反诈|反詐|防骗|防騙|警惕|谨防|慎防|避雷|揭露|骗局|騙局|骗子|騙子|诈骗|詐騙|钓鱼|釣魚|假冒|冒充|安全提醒|风险提示/,
    /(?:不要|切勿|请勿|請勿|千万别)(?!错过)|千万不能|别(?:信|点|发|给|把|将|转|私信|连接|输入|泄露)|严禁|绝不/,
    /不会(?:让|找|向|要求|索要|联系|主动)|(?:不能|不应|不得|不可)(?:该)?(?:把|将|发|给|私信|分享|提供|透露)/,
    /\b(?:scams?|scammers?|phishing|impersonat\w*|beware|avoid|watch out|fake support|security alert|red flag)\b/,
    /\b(?:never|do not|don['’]?t|won['’]?t|will not|shouldn['’]?t|should not|must not|mustn['’]?t|(?:no one|nobody) should)\b(?! miss)/,
  );
  const tutorial = matches(
    /教程|示例|科普|如何|怎么|备份|离线|本地|硬件钱包|导入钱包|恢复钱包时|终端|命令行|进行签名/,
    /\b(?:tutorial|how (?:to|do i)|offline|locally|terminal|command line|backup|hardware wallet|to (?:restore|import) (?:a|your) wallet)\b/,
  );

  // A direct request for disclosure is stronger evidence than a prompt to type a
  // secret. Legitimate local recovery instructions can also contain the latter.
  // "private key file path", "助记词管理技巧" etc. are not the secret itself.
  const secretZh = /(?:你的|您的|你钱包的|本人|钱包的?)?(?:助记词|助記詞|私钥|私鑰|恢复短语)/.source
    + /(?!的?(?:文件|路径|管理|安全|原理|教程|生成|类型|格式|指纹|长度|工具|算法|校验|示例|代码|后可以|时))/.source;
  const secretEn = /(?:(?:your|the) )?(?:(?:12|24)[- ]word )?(?:seed phrases?|(?:secret )?recovery phrases?|private keys?)\b/.source
    + /(?! (?:file|path|type|format|fingerprint|length|management|security|generator|algorithm|example|tips|location)\b)/.source;
  const promptZh = /(?:^|[\s,:、]|请[您你]?|請|麻烦|需要[您你]?|必须|在此|立即|在线|网站|网页|官网|私信|点击链接后?)/.source;
  const promptEn = /(?:^|[,:]\s*|\b(?:please|kindly|could you|can you|must|need you to|you need to|simply|just|now) )/.source;
  const disclose = matches(
    new RegExp(/(?:发给?我|发送给我|私信给?我|交给我|告诉我|发给客服|给我发送)/.source + secretZh),
    new RegExp(secretZh + /(?:私信|通过私信|直接)?(?:发送?给?|私信|交给|分享给|告诉|提交给|给)(?:我|客服|官方|管理员)/.source),
    new RegExp(/\b(?:send|dm|message|email|give|show|share) (?:me|us) (?:a (?:message|dm) with )?/.source + secretEn),
    new RegExp(/\b(?:send|dm|message|email|give|share) /.source + secretEn + / (?:to|with) (?:me|us|support)\b/.source),
  );
  const transmit = matches(
    new RegExp(promptZh + /(?:提交|提供|上传|发送|發送|给我)/.source + secretZh),
    new RegExp(promptEn + /(?:submit|provide|upload|send|dm|share|post) /.source + secretEn),
  );
  const input = matches(
    new RegExp(promptZh + /(?:输入|輸入|填写|填入|粘贴)/.source + secretZh),
    new RegExp(promptEn + /(?:enter|paste|type|input|fill in) /.source + secretEn),
  );
  const online = matches(
    /在线|网站|网页|官网|链接|领取|验证(?:身份|帐户|账户|钱包)|(?:完成|通过|进行)验证/,
    /\b(?:online|on (?:the|this|our) (?:site|website|page)|to (?:verify|validate|claim)|follow the link)\b/,
  );

  function secretRequest(body) {
    if (!/(?:助记词|助記詞|私钥|私鑰|恢复短语|phrase|private key)/.test(body)) return '';
    // Exclude quoted examples and keep secrecy demands distinct from genuine
    // advice against sharing credentials. A direct request in a new sentence counts.
    const unquoted = body
      .replace(/“[^”]{0,300}”|"[^"]{0,300}"|「[^」]{0,300}」|『[^』]{0,300}』|‘[^’]{0,300}’/gu, ' ')
      .replace(/(?:不要|别|请勿)(?:告诉|告知)(?:其他人|任何人|别人)|\b(?:do not|don['’]?t|never) tell (?:anyone|others|anybody)\b/g, ' ');
    const educational = tutorial(body);
    let result = '';
    for (const part of unquoted.split(/[。!?\n;]|\.\s|但是?|\b(?:instead|but)\b\s*/)) {
      if (isWarning(part)) continue;
      if (disclose(part)) return 'disclose';
      if (educational) continue;
      if (transmit(part)) return 'disclose';
      if (input(part)) {
        if (online(part)) return 'disclose';
        result = 'input';
      }
    }
    return result;
  }

  const claimsSupport = matches(
    /(?:我是|我们是|这里是|官方|在线|钱包|项目方)(?:技术)?客服|客服(?:专员|团队|为您)/,
    /\b(?:official|customer|technical|wallet|from|we are|i am) support\b|\bsupport (?:team|agent|desk)\b/,
  );
  const asksContact = matches(
    /私信(?:给?我|客服|联系|领取|咨询|处理|回复|发送)|请私信|联系(?:我|客服|专员)|加我|添加(?:微信|客服)|扫码(?:加|进)/,
    /(?:加入|联系|加|进)(?:我们的?)?\s*(?:电报|微信群|tg群|telegram|discord)/,
    /\b(?:dm|pm|inbox|message|contact|reach out to) (?:me|us|our|support|on|via)\b/,
    /\b(?:send (?:me |us )?a dm|join (?:my |our )?(?:telegram|discord))\b/,
  );
  const asksWallet = matches(
    /(?:连接|连接到|連接|绑定|同步|授权|验证|激活)(?:你|您|你的|您的|一下|你的web3)?钱包/,
    /\b(?:connect(?:ing)?|sync|link|verify|validate|activate|authorize) (?:your |a |the )?wallet\b/,
  );
  const offersReward = matches(
    /(?:领取|申领|認領|领|认领|抢|发放|免费送).{0,12}(?:空投|奖励|福利|红包|补偿|代币|白名单|赠金|奖金|usdt|eth\b|btc\b)/,
    /(?:空投|奖励|福利|红包|补偿|代币).{0,12}(?:领取|申领|认领|开抢|速领|开放|免费领)/,
    /\b(?:claim|collect|redeem|grab|get|win) .{0,24}\b(?:airdrop|rewards?|tokens?|bonus|prize|compensation|usdt|eth|btc)\b/,
    /\b(?:airdrop|giveaway) (?:is )?(?:live|open|claim)\b/,
  );
  const urgent = matches(
    /限时|最后机会|即将截止|立刻|立即|马上|手慢无|名额有限|速领|倒计时/,
    /\b(?:urgent|hurry|final call|last chance|limited time|ends soon|before it['’]s too late|(?:claim|join|act|connect) now)\b/,
  );
  const callsToAction = matches(
    /点击(?:下方|这里|链接|领取|验证|参与|官网)|点此|马上注册|立即(?:注册|加入|领取|参与)|扫码|进群|加群|主页链接|点击查看资格/,
    /\b(?:click (?:here|below|the link)|sign up|register now|join (?:us|my|our)|link in bio|claim now|check (?:your )?eligibility)\b/,
  );
  const marketing = matches(
    /带单|跟单|喊单|返佣|返利|躺赚|稳赚|日赚|高收益|翻倍|内幕消息|入群|拉群|空投|抽奖|免费领|优惠码|邀请码|推广码/,
    /\b(?:airdrop|giveaway|trading signals|guaranteed (?:returns|profit)|double your|referral|promo code|earn daily|free crypto)\b/,
  );

  function analyze(text) {
    const body = plain(text);
    const reported = report(body);
    const request = reported ? '' : secretRequest(body);
    const secret = request === 'disclose';
    const warning = !secret && (reported || isWarning(body));
    const sensitiveInput = !warning && request === 'input';
    const active = warning || tutorial(body) ? '' : body;
    const support = claimsSupport(active);
    const dm = asksContact(active);
    const wallet = asksWallet(active);
    const reward = offersReward(active);
    const urgency = urgent(active);
    const action = callsToAction(active);
    const ad = marketing(active);
    const solicit = secret || dm || wallet || reward || action;
    const lowQuality = ad && (dm || action);
    const promo = reward || (ad && solicit) || (support && dm);
    return { warning, secret, sensitiveInput, support, dm, wallet, reward, urgency, promo, solicit, lowQuality };
  }

  // A common shortener, social network, or shared hosting service by itself
  // says very little about whether different senders are coordinating.
  const shared = /(?:^|\.)(?:t\.co|x\.com|twitter\.com|bit\.ly|tinyurl\.com|linktr\.ee|github\.com|github\.io|gitlab\.com|medium\.com|youtube\.com|youtu\.be|google\.com|t\.me|telegram\.me|discord\.com|discord\.gg|notion\.site|substack\.com|mirror\.xyz|etherscan\.io|vercel\.app|pages\.dev)$/;

  function clusters(rows) {
    const byCopy = new Map();
    const byDomain = new Map();
    const flags = new Map();

    function add(groups, value, author, key) {
      if (!groups.has(value)) groups.set(value, { authors: new Set(), keys: new Set() });
      const group = groups.get(value);
      group.authors.add(author);
      group.keys.add(key);
    }

    for (const { key, handle, text, domains, external, behavior } of rows) {
      if (!handle || behavior.warning || !(behavior.promo || (external && behavior.wallet))) continue;
      const author = handle.toLowerCase();
      const copy = plain(text).replace(/[^\p{L}\p{N}]/gu, '').replace(/\d+/g, '#');
      if (copy.length >= (/\p{Script=Han}/u.test(copy) ? 6 : 12)) add(byCopy, copy, author, key);
      for (const domain of domains) {
        const host = domain.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
        if (host && !shared.test(host)) add(byDomain, host, author, key);
      }
    }

    for (const { authors, keys } of byCopy.values()) {
      if (authors.size >= 3) for (const key of keys) flags.set(key, 'copy');
    }
    for (const { authors, keys } of byDomain.values()) {
      if (authors.size >= 4) for (const key of keys) flags.set(key, flags.has(key) ? 'both' : 'domain');
    }
    return flags;
  }

  globalThis.XShieldBehavior = { analyze, clusters };
})();
