(() => {
  'use strict';

  // X can remove the entire ad row and renumber all following list items.
  // Identify the gap by the two surrounding posts. Never mark the new
  // occupant of the old index as an ad or keep a copy of the removed post.
  const gaps = new Map();

  function forget(key) {
    gaps.get(key)?.panel?.remove();
    gaps.delete(key);
  }

  function reset() {
    for (const key of gaps.keys()) forget(key);
  }

  function sync(rows, showReasons) {
    const ads = [];
    for (const row of rows.values()) {
      if (row.id && row.ad && row.slot?.matches('li[data-index]')) ads.push(row);
    }
    if (!ads.length && !gaps.size) return;

    const ids = new Map(), slots = new Map();
    for (const row of rows.values()) {
      if (!row.id || row.ad) continue;
      const slot = row.key.closest('li[data-index]');
      if (!slot) continue;
      ids.set(slot, row.id);
      slots.set(row.id, slot);
    }
    for (const row of ads) {
      const before = ids.get(row.slot.previousElementSibling);
      const after = ids.get(row.slot.nextElementSibling);
      if (!before || !after || before === after) continue;
      const key = before + '/' + after;
      forget(key);
      if (row.state?.ignored || row.state?.open) continue;
      gaps.set(key, { before, after, id: row.id, handle: row.handle });
      if (gaps.size > 40) forget(gaps.keys().next().value);
    }

    for (const [key, gap] of gaps) {
      const left = slots.get(gap.before), right = slots.get(gap.after);
      const visible = left && right && left.nextElementSibling === right &&
        Number(left.dataset.index) + 1 === Number(right.dataset.index) &&
        !slots.has(gap.id) && !ads.some(row => row.id === gap.id);
      if (!visible) {
        gap.panel?.remove();
        gap.panel = null;
      } else if (!gap.panel || left.lastElementChild !== gap.panel || !gap.panel.querySelector('button')) {
        gap.panel?.remove();
        gap.panel = XShieldUI.receipt(left, gap.handle, showReasons, () => forget(key));
      }
    }
  }

  function redraw() {
    for (const gap of gaps.values()) gap.panel?.remove();
  }

  globalThis.XShieldReceipts = { reset, sync, redraw };
})();
