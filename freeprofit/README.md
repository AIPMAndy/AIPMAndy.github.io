# FreeProfit

**Discover the next business worth building.** 免费开源商业机会库，面向 AI 创业者与独立开发者。

Live site: https://aipmandy.github.io/freeprofit/

## Features

- Search by name, market, business model, and keywords.
- Filter by revenue metric, USD range, source type, category, and monetization model.
- MRR-only leaderboard, metric-grouped revenue sorting, local bookmarks, CSV export.
- Evidence links, disclosure dates, business-model observations, MVP hypotheses and validation risks.
- Responsive layout, no login, no dependencies, no API key or paid infrastructure required.

## Run locally

Open index.html in a browser or run `python3 -m http.server 8000` from this directory, then visit http://localhost:8000/.

## Data policy

The seed records are manually researched snapshots of publicly disclosed metrics, not live payment data. All entries contain a source URL and evidence type. MRR, ARR and monthly run rate are not interchangeable; different metrics must not be ranked together. Historical figures should not be described as current. Search-date labels are not reporting cutoff dates. Revenue is not profit. Chatbase's disclosed ARR is a lower-bound milestone. Business observations and proposed MVPs are research hypotheses, not evidence of likely profitability. Product illustrations are original stylized graphics, not actual screenshots.

The source file holds the initial `projects` array. Add records with unique ids, original source URL, date, currency/metric, source type, amount and a clear business-model description. Do not copy private datasets, bypass access controls, fabricate data or republish proprietary content. Preserve the source's terms and permissions; only link third-party sites or use permitted factual data.

## Official opportunity leads (not in revenue rankings)

Independently checked 2026-12-14 UTC. These are separate research leads, not measured revenue records and not part of the CSV export.

- [Tencent ExpertHub](https://experthub.tencent.com/): official expert-task platform. Validate individual task terms and net hourly return; no fixed-income or acceptance promise.
- [Survivor's Notes](https://store.steampowered.com/app/4354460/): an AI-produced interactive film game with a public Steam release and [developer announcements](https://steamcommunity.com/app/4354460/allnews/). Test a rights-cleared original interactive demo before investing; no independently verified revenue figure is claimed.

## Roadmap (not yet implemented)

- Split records into validated JSON with schema and automated data checks.
- Add opt-in submissions with review, permitted API integrations, source-specific freshness checks.
- Expand to smaller AI products with documented revenue, keeping source and timestamp.
- Add multi-period history and growth ranking only where comparable data exists.
- Add English localization and dedicated crawlable detail pages.

## License

MIT for the original FreeProfit code in this directory. Third-party company names, trademarks, websites, and linked materials remain subject to their respective rights and terms. Public factual metrics retain their original source attribution.
