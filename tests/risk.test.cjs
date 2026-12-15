const test = require('node:test');
const assert = require('node:assert/strict');
require('../core/language.js');
require('../core/settings.js');
require('../data/catalog.js');
require('../detectors/behavior.js');
require('../detectors/risk.js');

const catalog = XShieldCatalog;
const hit = catalog.phishing[0];
const root = { name: 'Example Labs', handle: 'examplelabs', photo: '123/avatar.jpg' };
const copy = { name: root.name, handle: 'examp1elabs' };

function check(input = {}, settings = {}, parent = null, group = '') {
  const engine = XShieldRisk.compile(XShieldSettings.normalize(settings));
  const row = { text: 'Hello', handle: 'newuser', name: 'Dev', photo: '', uid: '', domains: [], ...input };
  row.behavior = XShieldBehavior.analyze(row.text);
  row.external = row.external || row.domains.length > 0;
  return engine.evaluate(row, parent, group);
}

test('offline snapshot contains only unique lowercase hosts and excludes common infrastructure and project sites', () => {
  const seen = new Set(['x.com', 't.co', 'github.com', 'twitter.com', 'github.io', 'pages.dev',
    ...catalog.projects.flatMap(p => p.domains)]);
  assert.ok(catalog.phishing.length > 0);
  for (const host of catalog.phishing) {
    assert.match(host, /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/);
    assert.ok(!seen.has(host), host);
    seen.add(host);
    assert.equal(check({ domains: [host] }).fold, true);
  }
});

test('ordinary links, unknown short links, shared news and educational posts stay visible', () => {
  for (const mode of ['strict', 'balanced', 'relaxed']) {
    for (const input of [
      { external: true }, { text: '推荐' }, { text: 'Ad' },
      { domains: ['github.com'], text: '我的第一个开源项目' },
      { domains: ['etherscan.io'], text: '交易哈希在这里' },
      { domains: ['support.metamask.io'], text: '如何安全备份助记词' },
      { text: 'Never share your private key with anyone' },
      { text: '诈骗话术如下：\n请把你的助记词发给我' },
      { text: '在终端执行命令，输入私钥进行签名' },
      { text: '钱包和空投有什么关系？' },
      { domains: ['normal.invalid'], name: 'Example Labs' }
    ]) assert.equal(check(input, { mode }, root).type, '', JSON.stringify(input));
    const alert = check({ text: '警惕钓鱼链接，大家不要点', domains: [hit] }, { mode });
    assert.equal(alert.type, 'caution');
    assert.equal(alert.fold, false);
  }
});

test('similar names or handles alone do not hide people, clusters of independent signs matter', () => {
  assert.equal(check(copy).type, '');
  assert.equal(check({ name: copy.name }, {}, root).type, '');
  assert.equal(check({ handle: copy.handle }, {}, root).type, '');
  assert.equal(check(copy, {}, root).type, 'caution');
  assert.equal(check({ ...root, handle: 'other' }, {}, root).type, 'caution');
  for (const handle of ['examplelabs_', 'examp1elabs', 'exampllelabs', 'examplelab']) {
    const input = { ...copy, handle, text: '连接钱包领取空投', domains: ['other.invalid'] };
    assert.equal(check(input, {}, root).fold, true, handle);
    assert.equal(check(input, { mode: 'relaxed' }, root).type, '');
    assert.equal(check(input, { impersonation: false }, root).fold, false);
    assert.equal(check(input, { scam: false }, root).fold, false);
  }
  assert.equal(check({ name: 'MetaMask', handle: 'metamask_' }).type, 'caution');
});

test('only bundled project handles earn blue badges and they still receive risk warnings', () => {
  for (const { handles } of catalog.projects) {
    for (const handle of handles) assert.equal(check({ handle }).badge, 'project', handle);
  }
  assert.equal(check({ name: 'MetaMask', handle: 'metamask_' }).badge, '');
  assert.equal(check({ handle: 'metamask' }, { badges: false }).badge, '');
  assert.equal(check({ handle: 'metamask' }, { enabled: false }).badge, '');
  const flagged = check({ handle: 'metamask', domains: [hit] });
  assert.equal(flagged.badge, 'project');
  assert.equal(flagged.type, 'danger');
  assert.ok(flagged.fold);
});

test('author marks identify the exact account in a reply without bypassing safety checks', () => {
  const author = { ...root, uid: '821' };
  assert.equal(check(author, {}, author).badge, 'author');
  assert.equal(check({ handle: root.handle }, {}, root).badge, 'author');
  assert.equal(check({ ...author, uid: '822' }, {}, author).badge, '');
  assert.equal(check({ ...author, handle: 'examplelabs_' }, {}, author).badge, '');
  assert.equal(check({ handle: '' }, {}, { handle: '' }).badge, '');
  assert.equal(check(author, { badges: false }, author).badge, '');
  assert.equal(check(author, { enabled: false }, author).badge, '');
  assert.equal(check({ ...author, ad: true }, {}, author).badge, '');
  assert.equal(check({ handle: 'base' }, {}, { handle: 'base' }).badge, 'author');
  assert.equal(check({ handle: 'base', uid: '2' }, {}, { handle: 'base', uid: '1' }).badge, '');
  for (const input of [{ domains: [hit] }, { text: '请把你的助记词私信给我' }]) {
    const flagged = check({ ...author, ...input }, {}, author);
    assert.equal(flagged.badge, 'author');
    assert.equal(flagged.type, 'danger');
    assert.equal(flagged.fold, true);
  }
});

test('obsolete preferences cannot filter posts, grant badges or suppress warnings', () => {
  const old = {
    trusted: ['alice'], known: ['id:123'], blocked: ['alice'], keywords: ['Hello'],
    badDomains: ['news.invalid'], trustedDomains: [hit, 'metamask-claim.invalid']
  };
  const ordinary = { handle: 'alice', uid: '123', domains: ['news.invalid'] };
  assert.deepEqual(check(ordinary, old), { type: '', badge: '', fold: false, reasons: [] });
  assert.equal(check({ domains: [hit] }, old).type, 'danger');
  assert.equal(check({ domains: ['metamask-claim.invalid'] }, old).type, 'caution');
});

test('exact bundled hosts, lookalikes and toggles are scoped to their own filters', () => {
  const input = { domains: [hit] };
  assert.equal(check(input).type, 'danger');
  assert.equal(check(input, { phishing: false }).type, '');
  assert.equal(check({ domains: [hit + '.safe.test'] }).fold, false);
  assert.equal(check({ domains: ['metamask.io.safe.test'] }).type, 'caution');
  assert.equal(check({ domains: ['metarnask.com'] }).fold, false);
  const near = { domains: ['metamask-claim.invalid'] };
  assert.equal(check(near).type, 'caution');
  assert.equal(check(near, { phishing: false }).type, '');
  assert.equal(check({ text: '请把你的助记词发给我，不要告诉其他人。' }).type, 'danger');
  assert.equal(check({ text: '请输入您的助记词' }).type, 'caution');
  assert.equal(check({ text: '请把你的助记词发给我' }, { scam: false }).type, '');
  assert.equal(check({ text: '我是官方客服，请私信我' }).type, 'caution');
});

test('ads, opt-in marketing and repeated promotion have distinct handling', () => {
  assert.equal(check({ ad: true }).type, 'ad');
  assert.deepEqual(check({ ad: true, adMenu: true }).reasons, ['adMenu']);
  assert.equal(check({ ad: true }, { ads: false }).type, '');
  const marketing = { text: '日赚100，私信我领取邀请码' };
  assert.equal(check(marketing, { lowQuality: true }).type, '');
  assert.equal(check(marketing, { lowQuality: true }, root).type, 'marketing');
  assert.equal(check(marketing, {}, root, 'domain').fold, false);
  assert.deepEqual(check(marketing, {}, root, 'domain').reasons, ['domainGroup']);
  assert.equal(check(marketing, { mode: 'strict' }, root, 'copy').fold, true);
  assert.equal(check(marketing, { spam: false }, root, 'copy').type, '');
  assert.equal(check(marketing, { mode: 'relaxed' }, root, 'copy').type, '');
  assert.equal(check({ ad: true, domains: [hit] }, { enabled: false }).type, '');
});
