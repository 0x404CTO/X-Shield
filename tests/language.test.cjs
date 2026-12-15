const test = require('node:test');
const assert = require('node:assert/strict');
require('../core/language.js');
require('../core/settings.js');
require('../popup/labels.js');
const { resolve, options } = XShieldLanguage;

test('auto follows the first supported browser preference and falls back to English', () => {
  for (const [tags, expected] of [
    [['zh', 'en'], 'zh-CN'], [['zh-Hans-HK'], 'zh-CN'], [['zh-SG'], 'zh-CN'],
    [['zh-hant-CN'], 'zh-TW'], [['zh-HK'], 'zh-TW'], [['zh_MO'], 'zh-TW'],
    [['zh-TW'], 'zh-TW'], [['invalid!', 'de-DE', 'ja-JP'], 'ja'],
    [['ko_KR', 'zh-TW'], 'ko'], [['en-GB', 'ja-JP'], 'en'], [['de'], 'en'], [[], 'en']
  ]) assert.equal(resolve('auto', tags), expected, tags.join(','));
});

test('only supported language choices override the browser preference', () => {
  assert.equal(XShieldSettings.normalize({ mode: 'relaxed' }).language, 'auto');
  for (const value of options) {
    const { language } = XShieldSettings.validate({ language: value });
    assert.equal(resolve(language, ['ja-JP']), value === 'auto' ? 'ja' : value);
  }
  for (const language of [true, ['en'], 'en-US', 'fr', '__proto__', null, '']) {
    assert.throws(() => XShieldSettings.validate({ language }));
    assert.equal(XShieldSettings.normalize({ language }).language, 'auto');
  }
});

test('popup labels, placeholders and browser strings cover each supported language', () => {
  const keys = Object.keys(XShieldPopupLabels.en).sort();
  function tokens(text) { return (text.match(/{\w+}/g) || []).sort(); }
  for (const locale of options.slice(1)) {
    const labels = XShieldPopupLabels[locale];
    assert.deepEqual(Object.keys(labels).sort(), keys, locale);
    for (const key of keys) {
      assert.ok(labels[key].trim(), locale + '/' + key);
      assert.deepEqual(tokens(labels[key]), tokens(XShieldPopupLabels.en[key]));
    }
    const messages = require('../_locales/' + locale.replace('-', '_') + '/messages.json');
    for (const key of ['extensionName', 'extensionTitle', 'extensionDescription']) {
      assert.ok(messages[key].message.trim());
    }
  }
});
