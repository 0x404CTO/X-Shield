# X-Shield 隐私政策

更新日期为 2026 年 12 月 15 日，适用于 2.3.1 和 2.3.2 版。

## 页面处理

X-Shield 仅在浏览器内检查 `https://x.com/*` 和 `https://twitter.com/*` 的页面。扩展读取页面已有的推文文本、作者名称和账号标识、头像地址、链接属性、广告标记和会话结构，用于标识原作者回复和内置项目、识别风险内容和折叠广告。

开启「折叠广告」时，扩展在页面脚本环境中检查当前条目的推广标记，并通过包装页面的 Fetch 和 XMLHttpRequest 方法，在本机读取 X 网页自行请求的首页、搜索、帖子详情、个人主页或视频信息流响应。只对匹配的 X 信息流接口处理 JSON，不查看请求头、登录 Cookie 或凭证，不修改请求和响应，不为检测额外发起请求。页面和扩展之间使用本页事件核对帖子 ID 和推广状态。你主动打开帖子菜单时，扩展也会检查广告专属选项，不会自动打开菜单、举报、关注或拉黑账号。

扩展不使用外部检测服务、服务器或模型，不访问推文中的链接来解析跳转，不向外部发送推文、账号、浏览历史、设置或反馈。用户访问 X、主动打开链接或使用浏览器扩展更新服务时，相关网站或浏览器会按各自规则处理数据。

## 本机数据

- 扩展使用 `storage` 权限，在 `chrome.storage.local` 保存界面语言、防护模式和功能开关，不使用云同步。自动选择语言时，仅在本机读取语言偏好。
- 信息流响应只在本机解析。扩展在当前页面内存中临时记录最多 800 个信息流帖子 ID 及对应的展示类型，并为已识别的广告位暂存核对重绘所需的帖子、作者或卡片特征。关闭广告过滤、切换页面路径或更换搜索条件、暂停防护或刷新页面时清空这些记录。首页及帖子详情页仅变更分享参数时保留记录。扩展不会持久保存原始响应或创建浏览历史。
- 为在广告整行消失后保留提示，扩展在页面内存中暂存最多 40 组广告帖 ID、广告主用户名及前后两条帖子 ID。清除时机与上面的信息流记录相同，不保存被移除的广告原文。
- 当前页面的主帖作者、回复关系、帖子特征、重复推广统计、展开和忽略状态仅在内存中使用，切换页面、暂停防护或刷新后清除。
- 2.2.0 起不再读取或写入个人名单和关键词。升级不会主动删除旧版留在浏览器中的这些数据。卸载扩展会清除其本机存储。旧版手动导出的文件由你自行保管。
- 使用同一浏览器配置的人可能看到设置。扩展将盾牌、提示和折叠状态插入 X 页面的 DOM，页面脚本可以观察页面变化及本页事件。

## 权限和限制

扩展只在上述两个网站运行，不需要读取全部标签页、下载权限或额外网站访问权限。供网页加载的扩展资源仅有一枚蓝盾和一枚风险警告图标。原作者绿盾由扩展在页面内绘制。

页面结构、广告标记、可见地址和内置规则会影响识别效果，可能误判或漏判。绿盾表示回复账号与主帖账号匹配，蓝盾表示用户名匹配内置项目记录。请自行核实帖子内容、链接和操作请求。

## 更新和联系

功能或数据处理方式变更时会同步修订本文。联系邮箱为 singularitylab@tuta.io。

## X-Shield privacy policy in English

Updated December 15, 2026 for versions 2.3.1 and 2.3.2.

X-Shield runs only on https://x.com/ and https://twitter.com/. It processes post text, author names and account identifiers, avatar URLs, link attributes, ad markers and thread structure on your device to identify author replies, show project badges, flag suspicious content and collapse ads.

When ad filtering is enabled, X-Shield checks promotion markers on the page and wraps the page’s Fetch and XMLHttpRequest methods to inspect matching JSON feed responses already requested by X. These may include home, search, thread, profile and video feeds. It does not inspect request headers, cookies or credentials, alter requests or responses, or send additional requests for detection. Page events communicate post IDs and promotion status. X-Shield checks ad-specific menu options only when you open a menu. It does not report, follow or block accounts.

The extension does not send posts, account information, browsing history, preferences or feedback to an external service. It does not follow links to resolve redirects. X, websites you open and your browser’s update service handle their own data separately.

### Local storage and retention

- The storage permission saves language, protection mode and feature switches in chrome.storage.local on this device. Browser language preferences are read locally. Settings are not synced and may be visible to others using the same browser profile.
- The page temporarily holds up to 800 feed post IDs and placement types, plus details needed to recognize redrawn ads. Up to 40 sets of ad IDs, advertiser usernames and neighboring post IDs can be retained in memory to position notices for removed ads. X-Shield does not keep the text of removed ads, persist raw responses or build a browsing history.
- These ad records are cleared when you disable ad filtering, pause protection, reload, change page paths or change search criteria. Share parameter changes alone on home or post pages do not clear them. Thread context, post features, repetition counts and reveal or dismissal choices stay in memory until navigation, pause or reload.
- Personal lists and keywords stored by older versions have not been used since version 2.2.0. Upgrading does not erase them. Uninstalling clears the extension’s local storage. Previously exported files remain under your control.

Page scripts can observe inserted badges, notices, collapsed states and page events. Only the blue shield and warning icon are exposed as extension image resources. Detection can miss risks or flag harmless posts. Shields indicate account matches and do not establish that a link is safe.

This policy will be updated when features or data handling change. For questions, contact singularitylab@tuta.io.
