# X-Shield 离线数据来源

2026-12-15 核对。[catalog.js](catalog.js) 随扩展发布。下文链接供维护者核查，扩展运行时不访问这些来源，也不探测名单内的网站。

## 钓鱼主机名

从 [MetaMask/eth-phishing-detect 的固定快照](https://github.com/MetaMask/eth-phishing-detect/blob/3d9911534bf4808e17874f157d6cfb017419801f/src/config.json) 中人工选取 108 个主机名。原作 Copyright © 2018 kumavis，采用 [DON'T BE A DICK PUBLIC LICENSE 1.2](https://github.com/MetaMask/eth-phishing-detect/blob/3d9911534bf4808e17874f157d6cfb017419801f/LICENSE)。X-Shield 仅摘选并重新排列数据。

- 原始 JSON 的 SHA-256 为 `de9b65a4900129284f87fdfb93f2931b1efea5a013f1940da01d70b7bcc84860`。
- 从 `blacklist` 尾部 11,500 条中筛选显著仿冒钱包、交易所或诱导账户验证的独立主机名。排除 `whitelist`、项目官网、公共短链和共享托管根域。未引入模糊匹配表。
- 该样本只说明快照日期的名单状态。域名会过期或转手，名单也可能漏报、误报。不应仅因为帖子在做安全分析时引用了这些地址就隐藏全文。

## 项目身份

16 个账号来自以下项目公开的组织资料及帮助页。只保存展示名称、用户名和官网域名。未从资料中推测数字 ID。用户名可能转让，蓝盾仅表示与本地名单匹配，不能为链接或操作担保。

| 项目 | 资料来源 |
| --- | --- |
| Base | [组织资料](https://github.com/base) |
| Coinbase | [社交账号](https://help.coinbase.com/en/coinbase/other-topics/other/is-coinbase-present-on-social-media) |
| DefiLlama | [组织资料](https://github.com/DefiLlama) |
| Exodus | [组织资料](https://github.com/ExodusMovement) |
| Kraken | [社交账号](https://support.kraken.com/articles/201351886-how-to-follow-kraken-on-social-media) |
| Ledger | [官方防冒充公告](https://www.ledger.com/blog/our-communications-about-data-breach) |
| MetaMask | [组织资料](https://github.com/MetaMask) 及 [官网](https://metamask.com/) |
| OpenSea | [组织资料](https://github.com/ProjectOpenSea) |
| PancakeSwap | [组织资料](https://github.com/pancakeswap) |
| Phantom | [官方支持渠道](https://help.phantom.com/articles/40411433367187) 及 [组织资料](https://github.com/phantom) |
| Rabby | [组织资料](https://github.com/RabbyHub) |
| Solana | [组织资料](https://github.com/solana) |
| Solana Foundation | [组织资料](https://github.com/solana-foundation) |
| Trezor | [组织资料](https://github.com/trezor) |
| Trust Wallet | [组织资料](https://github.com/TrustWallet) |
| Uniswap | [组织资料](https://github.com/Uniswap) |

## 发版前复核

1. 选定上游提交并核实许可证，记录快照地址和原始文件摘要。仅将 JSON 作为数据读取，无需访问被列出的网站。
2. 核对保留条目仍在上游拦截名单中，删除已撤销和有争议的条目。复核项目身份及官网，排除重复、通配符、共享域名和名单冲突。
3. 更新 `asOf` 及本文。运行回归测试，覆盖相似域名、普通外链、引用风险网址的反诈帖、已知账号发布可疑链接等情形。
