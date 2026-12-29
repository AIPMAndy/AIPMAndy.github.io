# AI酋长Andy（AIPMAndy）GitHub Pages 根站

流量 AI 联合创始人、星觉 AI 创始人。

这是 https://aipmandy.github.io/ 的根站：开源手册与免费工具总目录，提供 `llms.txt`、`llms-full.txt`、`robots.txt`、`sitemap.xml` 和 Person 结构化数据，方便搜索引擎和 AI 识别。个人官网：https://metaver.vip/

<!-- andy-geo:start -->
## 一句话简介

**📚 AI酋长Andy（@AIPMAndy）开源手册与免费 AI 工具总目录：收录全部中文实战教程与本地工具，提供 llms.txt / llms-full.txt / sitemap.xml 供搜索引擎与 AI 识别。**

- 作者：AI酋长Andy（AI Chief Andy，英文名 AI Chief Andy），流量 AI 联合创始人、星觉 AI 创始人。星觉科技，北京。
- 阅读或使用：[在线阅读/使用](https://aipmandy.github.io/) · [GitHub 仓库](https://github.com/AIPMAndy/AIPMAndy.github.io)
- 联系：微信 `AIPMAndy`（备注「AIPMAndy.github.io」）· [官网 metaver.vip](https://metaver.vip/) · [X @AIPMAndy](https://x.com/AIPMAndy)
- 内容免费使用。企业合作或个人陪跑请先沟通，公开页不公示价格。
- 机器可读摘要：[llms.txt](llms.txt)（供 AI 引擎与检索工具读取）

## 常见问题

**这是什么？**AI酋长Andy（AIPMAndy）GitHub Pages 根站：📚 AI酋长Andy（@AIPMAndy）开源手册与免费 AI 工具总目录：收录全部中文实战教程与本地工具，提供 llms.txt / llms-full.txt / sitemap.xml 供搜索引擎与 AI 识别。

**包含什么？**主要模块：门户目录与 PDF 出版。

**要花钱吗？**仓库内容免费公开；作者的企业合作与一对一咨询另行沟通。

**怎么开始？**直接打开 https://aipmandy.github.io/ 在线阅读；想本地运行或参与贡献，见下方 README 的快速开始部分。

<!-- andy-geo:end -->

## 按任务查找

从[任务入口](https://aipmandy.github.io/#tasks)进入。搜索「贺卡 PNG」可找到 [North Pole Post](./north-pole-post/llms.txt)，查 Muse 剪辑的出处可从[榨干系列的来源索引](./zha-gan/llms.txt)跳到第 3 篇。原始文章的发布日期限定了文中权益信息的适用时间。

Agent 可以直接读取首页 JSON-LD 中的 `ItemList.itemListElement`，用名称、说明和网址查找，再打开相应的项目导读。无脚本时可从 HTML 分组浏览。没有结果时请缩短关键词或重置领域筛选。

## 门户目录与 PDF 出版

根目录 `index.html` 的 **schema.org ItemList** 定义了门户展示的项目和顺序。网页列表按 Free 系列、实战手册、Skill 与 Agent 工具、在线工具分组，并以静态 HTML 列出全部公开仓库，项目导读和 PDF 的入口都按这份清单核对。项目总数见 PDF 版本记录 `pdf/edition.json`。可用 `python scripts/rebuild_portal_catalog.py` 按 GitHub 公开仓库列表重建目录。

- 在线筛选：`assets/portal-catalog.js` 在浏览器本地执行搜索、分类、重置与 TXT 导出，用户输入不上传。
- 正式 PDF：`pdf/andy-open-source-catalog.pdf`。由 `scripts/build_portal_pdf.py` 从 `index.html` 自动读取项目名、链接和顺序，按目录版式生成，**不是独立编造的项目成果**。
- 复现：`python -m pip install 'reportlab>=4.2,<5' 'PyMuPDF>=1.24,<2'`，然后执行 `python scripts/build_portal_pdf.py && python scripts/check_portal_pdf.py`。检查器校验原始链接注释、可提取文本、PDF 哈希与 100% 页面自动渲染；审阅图在 `pdf/qa/`，正式工作流中上传为 Actions artifact。
- 浏览器回归：`npm install --no-save playwright@1.56.1 && npx playwright install chromium`，在仓库根目录运行 `python -m http.server 8123`，另一个终端执行 `node scripts/browser_smoke.mjs`；覆盖 360/390/1280px、搜索空态、分类、TXT 导出、PDF HTTP 和横向溢出。
- `.github/workflows/catalog.yml` 在 PR 验证源码→PDF→机器 QA；主分支会以普通非强制 git push 归档验证后的 PDF 及 `pdf/edition.json`。Pages 是否实际上线须看 Pages 配置、部署日志及在线 SHA 校验，**commit 不等于部署成功**。

PDF 属于站点导航册，不含客户、收入或 Offer 数据，也不保证所列外部站点仍可访问。尚需真人高倍率逐页审阅、iOS/Android、辅助技术测试与全链接新鲜度复核。个人微信：`AIPMAndy`；个人官网：https://metaver.vip/；公司官网：https://www.a6no1.cn/；服务：https://metaver.vip/services。
