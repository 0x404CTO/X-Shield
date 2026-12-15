(() => {
  'use strict';

  // Use similarity only as corroboration. Keep the original handle for identity.
  function skeleton(value) {
    return value.normalize('NFKC').toLowerCase().replace(/[\p{Cf}\s_.-]/gu, '')
      .replace(/[1i|]/g, 'l').replace(/0/g, 'o').replace(/5/g, 's');
  }

  function near(x, y) {
    const a = skeleton(x), b = skeleton(y);
    if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
    if (a === b) return true;
    let i = 0;
    while (a[i] === b[i]) i++;
    if (a.length !== b.length) {
      return a.slice(i + (a.length > b.length ? 1 : 0)) === b.slice(i + (b.length > a.length ? 1 : 0));
    }
    return a.slice(i + 1) === b.slice(i + 1) ||
      (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  }

  function mimics(row, target) {
    const name = skeleton(row.name);
    const sameName = name.length >= 3 && name === skeleton(target.name);
    const copyPhoto = row.photo && row.photo === target.photo;
    const handles = target.handles || [target.handle];
    if (!row.handle || handles.includes(row.handle)) return false;
    return (sameName || copyPhoto) && (copyPhoto && sameName || handles.some(h => near(row.handle, h)));
  }

  function resembles(host, domain) {
    if (host === domain || host.endsWith('.' + domain)) return false;
    if (host.startsWith(domain + '.')) return true;
    const label = host.replace(/^www\./, '').split('.')[0];
    const official = domain.replace(/^www\./, '').split('.')[0];
    return near(label, official) ||
      (official.length >= 5 && label.startsWith(official + '-') &&
        /(?:claim|airdrop|verify|support|rewards?|connect|wallet|bonus)/.test(label.slice(official.length)));
  }

  function compile(settings, catalog = XShieldCatalog) {
    const blockedHosts = new Set(catalog.phishing);
    const official = catalog.projects.flatMap(p => p.domains);

    function badge(row, root) {
      if (!settings.badges) return '';
      // A display name or avatar is never proof. Use the profile link's exact
      // normalized handle and reject contradictory numeric IDs when available.
      if (root && !row.ad && row.handle && row.handle === root.handle) {
        if (row.uid && root.uid && row.uid !== root.uid) return '';
        return 'author';
      }
      if (catalog.projects.some(p => p.handles.includes(row.handle) &&
        (!p.ids?.length || !row.uid || p.ids.includes(row.uid)))) return 'project';
      return '';
    }

    function suspicious(domain) {
      if (official.some(d => domain === d || domain.endsWith('.' + d))) return false;
      return official.some(d => resembles(domain, d));
    }

    function evaluate(row, root, group) {
      const mark = settings.enabled ? badge(row, root) : '';
      const result = (type = '', fold = false, reasons = []) => ({ badge: mark, type, fold, reasons });
      if (!settings.enabled) return result();
      if (settings.ads && row.ad) return result('ad', true, row.adPlacement ? ['adPlacement'] : row.adMenu ? ['adMenu'] : []);

      const b = row.behavior;
      const hard = [];
      if (settings.phishing && row.domains.some(host => blockedHosts.has(host))) hard.push('domain');
      if (settings.scam && b.secret) hard.push('secret');
      if (hard.length && (!b.warning || b.secret)) return result('danger', true, hard);
      // Keep educational warnings readable even if they cite a blocked destination.
      if (b.warning) return hard.length ? result('caution', false, hard) : result();
      if (root && settings.lowQuality && b.lowQuality) return result('marketing', true);
      if (settings.mode === 'relaxed') return result();
      if (settings.scam && b.sensitiveInput) return result('caution', false, ['input']);

      let score = 0;
      const why = [];
      function add(points, code) {
        score += points;
        why.push(code);
      }

      const imitating = settings.impersonation && (
        (root && row.handle !== root.handle && mimics(row, root)) ||
        catalog.projects.some(p => mimics(row, p))
      );
      const similar = settings.phishing && row.domains.some(suspicious);
      const repeated = settings.spam && root && group;
      if (imitating) add(45, 'identity');
      if (similar) add(40, 'lookalike');
      if (repeated) add(group === 'both' ? 50 : 40, group === 'domain' ? 'domainGroup' : group);
      if (settings.scam) {
        if (b.support && b.dm) add(45, 'contact');
        if (b.wallet && b.reward) add(45, 'wallet');
        else if ((b.wallet || b.reward || b.dm) && (imitating || similar)) add(25, 'request');
        else if (b.reward && b.urgency && row.external) add(40, 'urgent');
        if ((imitating || similar) && row.external && b.solicit) add(10, 'redirect');
      }

      if (score < 40) return result();
      const strict = settings.mode === 'strict';
      // Similar names and shared links alone never justify a default collapse.
      const compound = score >= 90 && b.solicit && settings.scam && (imitating || similar);
      if (compound) return result('danger', true, why);
      if (repeated) return result('repeated', strict, why);
      return result('caution', strict && score >= 70, why);
    }
    return { evaluate };
  }

  globalThis.XShieldRisk = { compile };
})();
