(() => {
  'use strict';

  const options = Object.freeze(['auto', 'zh-CN', 'zh-TW', 'en', 'ja', 'ko']);

  function preferences() {
    const nav = globalThis.navigator;
    return [
      ...(nav?.languages || []), nav?.language,
      globalThis.chrome?.i18n?.getUILanguage?.(),
      Intl.DateTimeFormat().resolvedOptions().locale
    ];
  }

  // Use the same language in the popup and every tab, regardless of X's own UI.
  function resolve(choice, preferred) {
    if (choice !== 'auto' && options.includes(choice)) return choice;
    for (const value of preferred || preferences()) {
      if (!value || typeof value !== 'string') continue;
      let tag;
      try {
        tag = new Intl.Locale(value.replaceAll('_', '-'));
      } catch {
        continue;
      }
      if (tag.language === 'zh') {
        const traditional = tag.script ? tag.script === 'Hant' : ['TW', 'HK', 'MO'].includes(tag.region);
        return traditional ? 'zh-TW' : 'zh-CN';
      }
      if (['en', 'ja', 'ko'].includes(tag.language)) return tag.language;
    }
    return 'en';
  }

  globalThis.XShieldLanguage = Object.freeze({ options, resolve });
})();
