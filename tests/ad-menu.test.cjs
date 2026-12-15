const test = require('node:test');
const assert = require('node:assert/strict');
require('../detectors/ad-menu.js');

const { matches } = XShieldAdMenu;

test('ad-specific menu labels match independently of popup language, spacing and punctuation', () => {
  for (const text of [
    '为什么播放这条广告？', '对这条广告不感兴趣', '举报广告', '為什麼我會看到這則廣告？', '檢舉這則廣告',
    'Why am I seeing this ad?', ' WHY\u200B THIS\u00a0AD? ', 'Not interested in this ad', 'Report ad',
    'この広告が表示されている理由を見る', 'この広告に興味がない', '広告を報告',
    '이 광고가 표시되는 이유', '이 광고에 관심 없음', '광고 신고하기',
    '¿Por qué veo este anuncio?', 'Pourquoi cette publicité ?', 'Warum sehe ich diese Anzeige?', 'Denunciar anúncio'
  ]) assert.equal(matches(text), true, text);
});

test('ordinary post feedback and mentions of an ad action are not evidence', () => {
  for (const text of [
    '对这条信息不感兴趣', '不感兴趣', '举报帖子', '檢舉貼文', '對這則貼文不感興趣', '举报广告账号',
    '为什么播放这条广告？看完这篇文章就知道了', '推广你的帖子', '广告偏好设置',
    'Not interested in this post', 'Why am I seeing this post?', 'Report post', 'Report advertiser',
    'Advertising', 'Not interested', 'Report', 'このポストに興味がない', '게시물 신고', '관심 없음',
    'No me interesa esta publicación', 'Signaler ce post', '', undefined, null
  ]) assert.equal(matches(text), false, text);
});
