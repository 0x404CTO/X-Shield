[English](README.md) · [简体中文](README_ZH.md) · [Chrome Web Store](https://chromewebstore.google.com/detail/eobohieajklknfehicjgogonohkoecjb)

# <img src="images/logo/128.png" width="40" height="40" alt="" align="absmiddle"> X-Shield

X-Shield is a Manifest V3 Chrome extension that collapses ads and flags possible impersonation, phishing links and repeated promotions on X. It uses rules bundled with the extension and data already loaded by X. All checks run on your device.

## Getting started

Install from the [Chrome Web Store](https://chromewebstore.google.com/detail/eobohieajklknfehicjgogonohkoecjb) or load this repository as an unpacked extension. For local development, enable Developer mode at `chrome://extensions`, choose **Load unpacked**, then select the folder containing `manifest.json`. Reload open X tabs after installing or updating.

Click the Shiba Inu icon in the toolbar to change the language, protection mode or individual filters. The popup and page notices support English, Simplified Chinese, Traditional Chinese, Japanese and Korean. Scam wording checks focus on English and Chinese.

## Reading a thread

- A **green shield** marks replies from the account that wrote the original post. The extension compares full usernames and, when available on both posts, numeric account IDs.
- A **blue shield** marks usernames that match the [bundled project list](data/SOURCES.md). Account names can change hands. Neither shield guarantees the safety of a post or link.
- **Teal notices** replace detected ads. An **amber warning** explains a possible risk. **Red notices** flag a higher risk, such as a request for a recovery phrase.
- Choose **Show post** to expand a collapsed post while it remains on the page. If X removes an ad entirely, a dismissible notice may remain between its neighboring posts. Pausing protection restores the content still on the page.

## Filtering

**Balanced** is the default. It collapses high-risk posts and leaves other suspicious posts visible with a warning. **Relaxed** focuses on explicit requests for sensitive information and known risky hosts. **Strict** also collapses repeated promotions and posts with multiple warning signs. Ad filtering and optional filtering of promotional replies work independently of these modes.

To identify ads, X-Shield checks page labels, promotion markers in feeds already loaded by X, and ad-specific menu options when you open a post menu. It does not click menus, interact with your account or request additional feeds. Disabling ad filtering stops new promotion checks. When you re-enable it, some ads can only be recognized after X loads the relevant feed again.

Checks can miss posts or flag harmless ones. The extension cannot see the destination of every shortened link, read text in images or inspect QR codes. Changes to X and outdated rules can affect detection. Always verify requests before acting.

## Privacy

X-Shield runs only on `https://x.com/*` and `https://twitter.com/*`. It keeps preferences in `chrome.storage.local`. No external detection service is used. Personal lists and keywords from versions before 2.2.0 are no longer used. See the [privacy policy](Policy.md) for details.

## Development

The extension uses plain JavaScript. No build step is required. Run the offline tests with Node.js 22 or later.

```sh
node --test tests/*.test.cjs
```

The optional browser test needs Playwright and a Chromium build that supports unpacked extensions. It uses an isolated profile and offline fixtures. Set `CHROMIUM_PATH` to select a browser executable.

```sh
node tests/browser.cjs
sh scripts/package.sh
```

The ZIP in `dist/` contains the runtime files, data attribution and privacy policy. See the [Chinese guide](README_ZH.md) for a detailed explanation of matching rules and edge cases.

<p align="center">
  <img src="images/404cto.png" width="124" height="124" alt="404CTO Shiba Inu"><br>
  <strong>X-Shield by 404CTO</strong>
</p>
