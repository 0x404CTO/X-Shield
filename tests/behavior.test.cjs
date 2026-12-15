const test = require('node:test');
const assert = require('node:assert/strict');
require('../detectors/behavior.js');
const { analyze, clusters } = globalThis.XShieldBehavior;

test('explicit requests for secrets can be recognized even without links', () => {
  for (const text of [
    '请把你的助记词私信给我', '私信发我你的助记词以领取补偿', '请将私钥发我',
    '请输入您的助记词以验证身份', '请 提 供 你 的 私 钥', '请给我发送您的助记词',
    'Please DM me your seed phrase', 'Kindly enter your secret recovery phrase to verify your account.',
    'Share your private key with support', 'Ｓｅｎｄ me your pri\u200bvate key',
    'Never post your seed phrase in public. Instead, send me your seed phrase.',
    '请把你的助记词发给我，不要告诉其他人。', 'DM me your seed phrase, do not tell anyone else.',
    '请在这个网站输入你的助记词', '前往官网输入您的私钥验证身份', '请通过私信发送您的助记词',
  ]) {
    assert.ok(analyze(text).secret, text);
    assert.equal(analyze(text).warning, false, text);
  }
});

test('negated requests, reported speech, and quoted examples are not solicitations', () => {
  for (const text of [
    '有人私信我：请把你的助记词发给我', '不要泄露助记词。骗子通常说：请把你的助记词发给我',
    '不要把你的助记词私信给我。', '官方客服不会要求你提供私钥',
    '钓鱼案例！“连接钱包领取空投！”', '永远不要给别人助记词。',
    '网页提示『请输入您的助记词』，安全吗？', '诈骗话术如下：\n请把你的助记词发给我',
    '别人私信我：请把私钥发给我', '千万不要告诉任何人你的助记词',
    'If someone says “send me your seed phrase”, block them',
    'You should never send me your seed phrase', 'Don’t enter your recovery phrase.',
    'Beware of fake support. “DM me your private key.”',
    '你不能把你的助记词发给我', 'You must not send me your private key.', 'Nobody should send me your seed phrase.',
    '这里有一个例子：send me your seed phrase',
  ]) {
    const result = analyze(text);
    assert.ok(result.warning, text);
    assert.equal(result.solicit, false, text);
    assert.equal(result.sensitiveInput, false, text);
    assert.equal(result.lowQuality, false, text);
  }
});

test('standalone input prompts are ambiguous and should only produce a reminder', () => {
  for (const text of ['请输入您的助记词', '输入私钥', 'Paste your recovery phrase.', 'Kindly enter your secret recovery phrase.']) {
    const result = analyze(text);
    assert.equal(result.secret, false, text);
    assert.equal(result.sensitiveInput, true, text);
  }
});

test('legitimate local instructions and discussion do not trigger a secret request', () => {
  for (const text of [
    '离线教程：请输入您的私钥继续', '如何备份钱包助记词？', '我正在写助记词生成工具',
    '在终端执行命令，输入私钥进行签名', '输入私钥文件路径', '输入私钥后可以签名',
    'Enter your private key file location', 'Share your private key management tips',
    '他问「请把你的私钥发给我」，我该报警吗？',
    'To import your wallet, enter your recovery phrase.', 'The wallet app makes you enter your seed phrase.',
    'How do I share your private key?', 'Your locally stored private key is encrypted.',
    'I just claimed my airdrop.', '有关代币空投的报告', '钱包连接失败怎么办？',
    'Check our docs https://example.org/claim-now', 'GM',
  ]) {
    const result = analyze(text);
    assert.equal(result.solicit, false, text);
    assert.equal(result.sensitiveInput, false, text);
  }
});

test('distinguish combinations of actions from merely mentioning a topic', () => {
  for (const text of [
    '立即连接你的钱包领取限时空投', 'Connect your wallet and claim your rewards! Hurry!',
  ]) {
    const result = analyze(text);
    assert.ok(result.wallet && result.reward && result.urgency && result.solicit, text);
  }
  for (const text of ['我是官方客服，请私信我处理', 'Official support here. DM me for assistance.']) {
    const result = analyze(text);
    assert.ok(result.support && result.dm, text);
  }
  assert.equal(analyze('稳赚高收益，私信我领取邀请码！').lowQuality, true);
  assert.equal(analyze('想看开源项目请私信我').lowQuality, false);
});

function row(key, text, domain = '', handle = 'user' + key) {
  return { key, text, handle, domains: domain ? [domain] : [], external: !!domain, behavior: analyze(text) };
}

test('detect repeated marketing across distinct senders without any links', () => {
  const sample = [
    row(1, '🔥日赚100，私信我领取邀请码'), row(2, '日赚 200 私信我领取邀请码！'),
    row(3, '日赚999 私信我领取邀请码🎁'), row(4, '日赚100，私信我领取邀请码，警惕骗局！'),
  ];
  assert.deepEqual([...clusters(sample)], [[1, 'copy'], [2, 'copy'], [3, 'copy']]);
  assert.equal(clusters(sample.slice(0, 2)).size, 0);
  assert.equal(clusters(sample.map(x => ({ ...x, handle: 'same' }))).size, 0);
});

test('distinguish same campaign text from different calls to action on one domain', () => {
  const sample = ['Claim your airdrop', 'Claim your airdrop!', '🎁Claim your airdrop', '连接钱包领取奖励']
    .map((text, i) => row(i, text, i === 3 ? 'www.campaign.example' : 'campaign.example'));
  assert.deepEqual([...clusters(sample)], [[0, 'both'], [1, 'both'], [2, 'both'], [3, 'domain']]);
  for (const host of ['t.co', 'linktr.ee', 'github.com', 't.me', 'x.com']) {
    const different = ['限时领取空投', 'Claim your airdrop', 'Connect your wallet', '现在就点击领取空投'];
    assert.equal(clusters(different.map((text, i) => row(i, text, host))).size, 0, host);
  }
});

test('identical ordinary replies, shared news, warnings and missing authors are not campaigns', () => {
  for (const text of ['GM', 'Nice update!', '新闻：这个项目即将开放测试', '注意骗局！点击领取空投', 'Do not connect your wallet']) {
    assert.equal(clusters([1, 2, 3, 4].map(i => row(i, text, 'news.example'))).size, 0, text);
  }
  assert.equal(clusters([1, 2, 3, 4].map(i => row(i, 'Claim your airdrop', 'campaign.example', ''))).size, 0);
});
