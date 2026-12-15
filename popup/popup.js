'use strict';

const store = globalThis.XShieldSettings;
const languages = globalThis.XShieldLanguage;
const names = { 'zh-CN': '简体中文', 'zh-TW': '繁體中文', en: 'English', ja: '日本語', ko: '한국어' };
const el = id => document.getElementById(id);
let state;

for (const choice of languages.options) {
  const option = new Option(names[choice] || '', choice);
  if (choice !== 'auto') option.lang = choice;
  el('language').add(option);
}

function addSwitches(group, keys) {
  for (const key of keys) {
    const label = document.createElement('label');
    label.className = 'row';
    const caption = document.createElement('span');
    caption.dataset.t = key;
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.id = key;
    input.setAttribute('role', 'switch');
    label.append(caption, input);
    el(group).append(label);
  }
}

addSwitches('filters', ['ads', 'phishing', 'impersonation', 'scam', 'spam', 'lowQuality']);
addSwitches('display', ['badges', 'reasons']);

function render(next) {
  state = next;
  const locale = languages.resolve(state.language);
  const labels = XShieldPopupLabels[locale];
  document.documentElement.lang = locale;
  document.querySelectorAll('[data-t]').forEach(node => { node.textContent = labels[node.dataset.t]; });
  el('language').value = state.language;
  el('language').querySelector('[value=auto]').textContent = labels.auto;
  el('language').title = labels.language;
  el('language').setAttribute('aria-label', labels.language);
  el('enabled').setAttribute('aria-label', labels.enabled);
  el('status').textContent = state.enabled ? labels.active : labels.paused;
  el('explanation').textContent = labels[state.mode + 'Hint'];
  for (const control of document.querySelectorAll('input[role=switch]')) {
    control.checked = state[control.id];
  }
  for (const radio of document.querySelectorAll('[name=mode]')) {
    radio.checked = state.mode === radio.value;
  }
}

document.addEventListener('change', async ({ target }) => {
  const key = target.name || target.id;
  const value = target.type === 'checkbox' ? target.checked : target.value;
  el('feedback').hidden = true;
  try {
    await store.save({ [key]: value });
    render({ ...state, [key]: value });
  } catch {
    render(state);
    el('feedback').hidden = false;
  }
});

window.addEventListener('languagechange', () => {
  if (state?.language === 'auto') render(state);
});

store.load().then(initial => {
  render(initial);
  store.subscribe(render);
  el('enabled').disabled = false;
  document.querySelector('main').inert = false;
}).catch(() => {
  const locale = languages.resolve('auto');
  document.documentElement.lang = locale;
  el('feedback').textContent = XShieldPopupLabels[locale].failed;
  el('feedback').hidden = false;
});
