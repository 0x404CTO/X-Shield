(() => {
  'use strict';

  const defaults = Object.freeze({
    enabled: true, mode: 'balanced', language: 'auto',
    ads: true, phishing: true, impersonation: true, scam: true, spam: true,
    lowQuality: false, badges: true, reasons: true
  });
  const keys = Object.keys(defaults);

  // Ignore obsolete preferences when reading. Reject invalid writes as a whole.
  function parse(raw, strict) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      if (strict) throw new TypeError('settings');
      return { ...defaults };
    }
    const result = strict ? {} : { ...defaults };
    for (const [key, value] of Object.entries(raw)) {
      if (!Object.hasOwn(defaults, key)) {
        if (strict) throw new TypeError('settings');
      } else if (key === 'language') {
        if (XShieldLanguage.options.includes(value)) result.language = value;
        else if (strict) throw new TypeError(key);
      } else if (key === 'mode' ? ['relaxed', 'balanced', 'strict'].includes(value) : typeof value === 'boolean') {
        result[key] = value;
      } else if (strict) {
        throw new TypeError(key);
      }
    }
    if (strict && !Object.keys(result).length) throw new TypeError('settings');
    return result;
  }

  const normalize = raw => parse(raw, false);
  const validate = raw => parse(raw, true);
  const load = async () => normalize(await chrome.storage.local.get(keys));

  async function save(partial) {
    await chrome.storage.local.set(validate(partial));
  }

  function subscribe(callback) {
    let revision = 0;
    const changed = async (changes, area) => {
      if (area !== 'local' || !Object.keys(changes).some(key => keys.includes(key))) return;
      const current = ++revision;
      const settings = await load();
      if (current === revision) callback(settings);
    };
    chrome.storage.onChanged.addListener(changed);
    return () => {
      revision++;
      chrome.storage.onChanged.removeListener(changed);
    };
  }

  globalThis.XShieldSettings = Object.freeze({ defaults, normalize, validate, load, save, subscribe });
})();
