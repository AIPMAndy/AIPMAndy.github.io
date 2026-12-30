#!/usr/bin/env python3
"""Rebuild the portal catalog from Andy's live public GitHub repositories.

The generated HTML lists every active public repo in static markup so visitors
and no-JS crawlers can discover the full set. Hosted extras on this Pages site
are kept when they are not themselves a GitHub repository.
"""
from __future__ import annotations

import html
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "index.html"
LLMS = ROOT / "llms.txt"
LLMS_FULL = ROOT / "llms-full.txt"
SITEMAP = ROOT / "sitemap.xml"
DATE = "2026-12-29"
PORTAL = "https://aipmandy.github.io/"
SKIP_REPOS: set[str] = set()
EMPTY_REDIRECT_REPOS = {"AndyVideoSkill-site"}

GROUP_ORDER = [
    ("free", "Free 系列"),
    ("handbooks", "实战手册"),
    ("skills", "Skill 与 Agent 工具"),
    ("tools", "在线工具"),
    ("other", "其他开源项目"),
]

HOSTED_EXTRAS = [
    {
        "name": "FreeDesign｜按设计问题找参考",
        "url": "https://aipmandy.github.io/inspiration/",
        "desc": "查找配色、排版和界面参考，按使用场景查看资源卡及原始出处，使用前核对授权。",
        "group": "tools",
        "category": "tools",
        "repo": None,
    },
    {
        "name": "FreeJSONL｜逐行校验 JSONL 并转成 JSON 数组",
        "url": "https://aipmandy.github.io/jsonl-validator/",
        "desc": "粘贴文本或打开不超过 5 MiB 的 UTF-8 文件，在浏览器中定位格式错误并转换数据。",
        "group": "tools",
        "category": "tools",
        "repo": None,
    },
    {
        "name": "榨干系列｜五篇 AI 工具使用笔记与原文出处",
        "url": "https://aipmandy.github.io/zha-gan/",
        "desc": "按任务找 GPT Pro、Claude Pro、Muse、Google AI Ultra、Obsidian 的笔记，查编程、视频剪辑、云端计算和本地笔记的案例、原文与发表日期。",
        "group": "handbooks",
        "category": "workflow",
        "repo": None,
    },
    {
        "name": "AndyImage｜全球 AI 生图玩法库",
        "url": "https://aipmandy.github.io/andy-image/",
        "desc": "按模型与用途浏览公开生图案例、Agent Skill 和工作流，保留原始来源。",
        "group": "tools",
        "category": "tools",
        "repo": None,
    },
    {
        "name": "FreeProfit｜开源商业案例库",
        "url": "https://aipmandy.github.io/freeprofit/",
        "desc": "按产品名和收费方式查找案例，核对收入记录的来源和时间，区分公开数字与估算。",
        "group": "tools",
        "category": "business",
        "repo": None,
    },
    {
        "name": "Antigravity 实战手册",
        "url": "https://aipmandy.github.io/antigravity/",
        "desc": "Google Antigravity 中文实战手册，由本站目录托管。",
        "group": "handbooks",
        "category": "workflow",
        "repo": None,
    },
    {
        "name": "North Pole Post｜新年贺卡",
        "url": "https://aipmandy.github.io/north-pole-post/",
        "desc": "用头像邮票和祝福制作元旦或不带年份的新年贺卡，本机预览，下载 PNG 或生成空白回赠链接。",
        "group": "tools",
        "category": "tools",
        "repo": None,
    },
    {
        "name": "ICE｜互动页面",
        "url": "https://aipmandy.github.io/ice/",
        "desc": "本站托管的互动页面。",
        "group": "tools",
        "category": "other",
        "repo": None,
    },
]


def fetch_repos() -> list[dict]:
    raw = subprocess.check_output(
        ["gh", "api", "--paginate", "users/AIPMAndy/repos?type=owner&per_page=100"],
        text=True,
    )
    repos: list[dict] = []
    decoder = json.JSONDecoder()
    text = raw.strip()
    idx = 0
    while idx < len(text):
        while idx < len(text) and text[idx].isspace():
            idx += 1
        if idx >= len(text):
            break
        obj, nxt = decoder.raw_decode(text, idx)
        if isinstance(obj, list):
            repos.extend(obj)
        else:
            repos.append(obj)
        idx = nxt
    return repos


def clean_text(value: str | None) -> str:
    text = (value or "").replace("\n", " ").strip()
    text = re.sub(r"\s*[｜|]\s*微信 AIPMAndy.*$", "", text)
    text = re.sub(r"\s+", " ", text).strip(" ｜|")
    return text.replace("AI酋长Andy", "AI酋长Andy").replace("AI酋长Andy", "AI酋长Andy")


def existing_catalog(html_text: str) -> dict[str, dict]:
    # The visible cards now carry category and repository attributes. Read the
    # same ordered records used by the PDF, without capturing the GitHub badge.
    found: dict[str, dict] = {}
    for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', html_text, re.S):
        data = json.loads(block)
        for entity in data.get("@graph", [data]):
            if entity.get("@type") != "ItemList":
                continue
            for row in entity["itemListElement"]:
                key = row["url"].rstrip("/").lower()
                found[key] = {"name": row["name"], "desc": row.get("description", "")}
                found.setdefault(key.rsplit("/", 1)[-1], found[key])
    if not found:
        raise ValueError("Missing portal JSON-LD ItemList")
    return found


def pick_url(repo: dict) -> str:
    name = repo["name"]
    homepage = (repo.get("homepage") or "").strip()
    html_url = repo["html_url"]
    pages = f"https://aipmandy.github.io/{name}/"
    if name in EMPTY_REDIRECT_REPOS:
        return html_url
    if name == "AIPMAndy.github.io":
        return html_url
    if homepage:
        home = homepage.rstrip("/")
        if home.lower() in {html_url.rstrip("/").lower(), "https://github.com/aipmandy/" + name.lower()}:
            return pages if repo.get("has_pages") else html_url
        if "/blob/" in homepage or "/releases/" in homepage:
            return pages if repo.get("has_pages") else html_url
        if homepage.startswith("https://aipmandy.github.io/") and not homepage.endswith("/"):
            return homepage + "/"
        return homepage
    if repo.get("has_pages"):
        return pages
    candidate = ROOT / name / "index.html"
    if candidate.exists():
        return pages
    lower = ROOT / name.lower() / "index.html"
    if lower.exists():
        return f"https://aipmandy.github.io/{name.lower()}/"
    return html_url


def classify(repo: dict, url: str) -> tuple[str, str]:
    name = repo["name"]
    blob = f"{name} {repo.get('description') or ''} {url}".lower()
    name_l = name.lower()
    if name_l.startswith("free"):
        group = "free"
    elif any(token in name_l for token in ("skill", "claw", "agent", "mcp", "openclaw", "soul", "memory", "dna")):
        group = "skills"
    elif any(
        token in blob
        for token in (
            "handbook",
            "guide",
            "income",
            "how-to",
            "howto",
            "playbook",
            "攻略",
            "手册",
            "指南",
            "student",
            "survival",
        )
    ):
        group = "handbooks"
    elif any(
        token in blob
        for token in (
            "skill",
            "claw",
            "agent",
            "mcp",
            "openclaw",
            "soul",
            "memory",
            "dna",
        )
    ):
        group = "skills"
    elif url.startswith("https://aipmandy.github.io/") or any(
        host in url for host in ("a6no1.cn", "lovexff.vip", "chatgpt.site")
    ):
        group = "tools"
    else:
        group = "other"

    if any(token in blob for token in ("student", "career", "job", "offer", "salary", "unemployment", "executive", "求职", "职场")):
        category = "career"
    elif group == "free" or any(token in blob for token in ("photo", "watermark", "cover", "gif", "token", "iptest", "paper", "工具")):
        category = "tools"
    elif any(token in blob for token in ("income", "money", "ecommerce", "creator", "wechat-account", "threads", "商业", "变现")):
        category = "business"
    elif group in {"skills", "handbooks"} or any(token in blob for token in ("claude", "workbuddy", "doubao", "grok", "gemini", "muse", "skill", "agent")):
        category = "workflow"
    elif any(token in blob for token in ("intj", "infj", "醒觉", "成长")):
        category = "growth"
    else:
        category = "other"
    return group, category


def title_for(repo: dict, existing: dict[str, dict], url: str) -> str:
    for key in (url.rstrip("/").lower(), repo["name"].lower()):
        if key in existing and existing[key]["name"]:
            return existing[key]["name"]
    desc = clean_text(repo.get("description"))
    if desc:
        short = re.split(r"[。｜|]", desc)[0].strip()
        short = re.sub(r"^[^\w\u4e00-\u9fff]+", "", short)
        if len(short) > 42:
            short = short[:39] + "…"
        if short and repo["name"].lower() not in short.lower():
            return f"{repo['name']}｜{short}"
        if short:
            return short
    return repo["name"]


def desc_for(repo: dict, existing: dict[str, dict], url: str) -> str:
    for key in (url.rstrip("/").lower(), repo["name"].lower()):
        if key in existing and existing[key]["desc"]:
            return existing[key]["desc"]
    return clean_text(repo.get("description")) or f"{repo['name']} 开源仓库。"


def build_items(repos: list[dict], existing: dict[str, dict]) -> list[dict]:
    items: list[dict] = []
    seen_urls: set[str] = set()
    active = [
        repo
        for repo in repos
        if not repo.get("private")
        and not repo.get("fork")
        and not repo.get("archived")
        and repo["name"] not in SKIP_REPOS
    ]
    active.sort(key=lambda repo: (-int(repo.get("stargazers_count") or 0), repo["name"].lower()))
    for repo in active:
        url = pick_url(repo)
        group, category = classify(repo, url)
        item = {
            "name": title_for(repo, existing, url),
            "url": url,
            "desc": desc_for(repo, existing, url),
            "group": group,
            "category": category,
            "repo": repo["name"],
            "stars": int(repo.get("stargazers_count") or 0),
            "github": repo["html_url"],
        }
        items.append(item)
        seen_urls.add(url.rstrip("/").lower())
    for extra in HOSTED_EXTRAS:
        if extra["url"].rstrip("/").lower() in seen_urls:
            continue
        items.append({**extra, "stars": 0, "github": None})
        seen_urls.add(extra["url"].rstrip("/").lower())
    grouped: list[dict] = []
    for key, _label in GROUP_ORDER:
        bucket = [item for item in items if item["group"] == key]
        bucket.sort(key=lambda item: (-item.get("stars", 0), item["name"].lower()))
        grouped.extend(bucket)
    return grouped


def itemlist_json(items: list[dict]) -> str:
    rows = []
    for i, item in enumerate(items, 1):
        row = {
            "@type": "ListItem",
            "position": i,
            "url": item["url"],
            "name": item["name"],
        }
        if item.get("desc"):
            row["description"] = item["desc"]
        rows.append(row)
    payload = {
        "@type": "ItemList",
        "name": "开源手册与免费工具",
        "numberOfItems": len(items),
        "itemListElement": rows,
    }
    dumped = json.dumps(payload, ensure_ascii=False, indent=2).replace("<", r"\u003c")
    return "\n".join(("      " + line if i else line) for i, line in enumerate(dumped.splitlines()))


def catalog_html(items: list[dict]) -> str:
    parts = [
        '    <nav class="catalog-jump" aria-label="目录分组">',
    ]
    for key, label in GROUP_ORDER:
        count = sum(1 for item in items if item["group"] == key)
        parts.append(f'      <a href="#group-{key}">{html.escape(label)}（{count}）</a>')
    parts.append("    </nav>")
    for key, label in GROUP_ORDER:
        bucket = [item for item in items if item["group"] == key]
        if not bucket:
            continue
        parts.append(f'    <section class="catalog-group" id="group-{key}" data-group="{key}">')
        parts.append(f"      <h3>{html.escape(label)}</h3>")
        parts.append('      <ul class="catalog-list">')
        for item in bucket:
            name = html.escape(item["name"])
            url = html.escape(item["url"], quote=True)
            desc = html.escape(item["desc"])
            repo_attr = f' data-repo="{html.escape(item["repo"])}"' if item.get("repo") else ""
            github = ""
            if item.get("github") and item["github"].rstrip("/") != item["url"].rstrip("/"):
                github = (
                    f'<br><small><a href="{html.escape(item["github"], quote=True)}">GitHub 仓库</a></small>'
                )
            parts.append(
                f'        <li data-category="{item["category"]}"{repo_attr}>'
                f'<a href="{url}">{name}</a><br><small>{desc}</small>{github}</li>'
            )
        parts.append("      </ul>")
        parts.append("    </section>")
    return "\n".join(parts)


def replace_itemlist(html_text: str, items: list[dict]) -> str:
    pattern = re.compile(
        r'\{\s*"@type": "ItemList",.*?"itemListElement": \[.*?\]\s*\}',
        flags=re.S,
    )
    replacement = itemlist_json(items)
    updated, count = pattern.subn(lambda _: replacement, html_text, count=1)
    if count != 1:
        raise SystemExit("Could not replace JSON-LD ItemList")
    return updated


def replace_catalog(html_text: str, items: list[dict]) -> str:
    pattern = re.compile(
        r'(<p id="catalog-empty"[^>]*>.*?</p>)\s*(?:<nav class="catalog-jump".*?</nav>\s*)?(?:<ul>.*?</ul>|<section class="catalog-group".*)\s*</section>\s*</main>',
        flags=re.S,
    )
    replacement = "\n" + catalog_html(items) + "\n  </section>\n</main>"
    updated, count = pattern.subn(lambda match: match[1] + replacement, html_text, count=1)
    if count != 1:
        raise SystemExit("Could not replace visible catalog markup")
    return updated


def update_index(html_text: str, items: list[dict]) -> str:
    html_text = replace_itemlist(html_text, items)
    html_text = replace_catalog(html_text, items)
    html_text = html_text.replace('"dateModified": "2026-12-26"', f'"dateModified": "{DATE}"')
    html_text = html_text.replace("更新于 2026-12-26", f"更新于 {DATE}")
    html_text = html_text.replace(
        '<footer>个人官网 <a href="https://metaver.vip/">metaver.vip</a> · 公司官网 <a href="https://www.a6no1.cn/">www.a6no1.cn</a> · <a href="https://aipmandy.github.io/llms.txt">llms.txt</a> · 更新于 ',
        '<footer>微信 AIPMAndy · 个人官网 <a href="https://metaver.vip/">metaver.vip</a> · 公司官网 <a href="https://www.a6no1.cn/">www.a6no1.cn</a> · <a href="https://aipmandy.github.io/llms.txt">llms.txt</a> · 更新于 ',
    )
    html_text = html_text.replace(
        'content="AI酋长Andy（AI Chief Andy，@AIPMAndy）：流量 AI 联合创始人、星觉 AI 创始人。这里是他在 GitHub 开源的全部中文手册与免费工具，个人官网 metaver.vip。"',
        f'content="AI酋长Andy（AI Chief Andy，@AIPMAndy）：流量 AI 联合创始人、星觉 AI 创始人。这里收录他在 GitHub 开源的全部公开仓库、中文手册与免费工具，个人官网 metaver.vip。"',
    )
    css_old = """#sites>ul{padding:0;list-style:none;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
#sites>ul>li{margin:0;padding:18px 19px;background:#fff;border:1px solid #dfe5ec;border-radius:14px;min-width:0;overflow-wrap:anywhere;box-shadow:0 3px 12px rgba(25,47,70,.025)}
#sites>ul>li>a{display:inline-block;font-weight:650;line-height:1.45;color:#163a6b;text-decoration:none}
#sites>ul>li>a:hover{text-decoration:underline}
#sites>ul>li>small{display:inline-block;margin-top:8px;font-size:13px;line-height:1.55}
#sites>ul>li[hidden]{display:none!important}"""
    css_new = """#sites ul.catalog-list{padding:0;list-style:none;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
#sites ul.catalog-list>li{margin:0;padding:18px 19px;background:#fff;border:1px solid #dfe5ec;border-radius:14px;min-width:0;overflow-wrap:anywhere;box-shadow:0 3px 12px rgba(25,47,70,.025)}
#sites ul.catalog-list>li>a{display:inline-block;font-weight:650;line-height:1.45;color:#163a6b;text-decoration:none}
#sites ul.catalog-list>li>a:hover{text-decoration:underline}
#sites ul.catalog-list>li>small{display:inline-block;margin-top:8px;font-size:13px;line-height:1.55}
#sites ul.catalog-list>li[hidden]{display:none!important}
#sites .catalog-group{margin:1.4em 0 0}
#sites .catalog-group[hidden]{display:none!important}
#sites .catalog-group h3{margin:0 0 .7em;font-size:20px}
.catalog-jump{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 8px}
.catalog-jump a{display:inline-flex;align-items:center;min-height:40px;padding:6px 12px;border:1px solid #d5dee8;border-radius:999px;background:#f8fafc;text-decoration:none;font-size:14px;font-weight:600;color:#193a67}"""
    if css_old in html_text:
        html_text = html_text.replace(css_old, css_new)
    elif "#sites ul.catalog-list" not in html_text:
        raise SystemExit("Could not find catalog CSS")
    html_text = html_text.replace(
        "@media(max-width:720px){body{padding:22px 17px 42px}header{align-items:flex-start}header img{width:56px;height:56px}#sites>ul{grid-template-columns:1fr}.catalog-form{grid-template-columns:1fr}#catalog-count{width:100%;margin-left:0}.catalog-tools{padding:16px}#sites>ul>li{padding:16px}h2{margin-top:1.8em}}",
        "@media(max-width:720px){body{padding:22px 17px 42px}header{align-items:flex-start}header img{width:56px;height:56px}#sites ul.catalog-list{grid-template-columns:1fr}.catalog-form{grid-template-columns:1fr}#catalog-count{width:100%;margin-left:0}.catalog-tools{padding:16px}#sites ul.catalog-list>li{padding:16px}h2{margin-top:1.8em}}",
    )
    repo_count = sum(1 for item in items if item.get("repo"))
    html_text = html_text.replace(
        "按问题查找你需要的公开教程、AI 工作流与免费工具。可以筛选、离线导出当前结果，或者下载整份可点击的导航 PDF；开放内容无需添加微信才能阅读。",
        f"按问题查找公开教程、AI 工作流与免费工具。当前静态目录收录 {repo_count} 个公开仓库，另含本站托管页面，并按 Free 系列、实战手册、Skill 与 Agent 工具、在线工具分组。可以筛选、离线导出当前结果，或者下载整份可点击的导航 PDF；开放内容无需添加微信才能阅读。",
    )
    html_text = re.sub(r"当前静态目录收录 \d+ 个公开仓库", f"当前静态目录收录 {repo_count} 个公开仓库", html_text, count=1)
    if "https://aipmandy.github.io/AndyVideoSkill-site" in html_text:
        raise SystemExit("AndyVideoSkill-site redirect links remain in index.html")
    return html_text


def grouped_markdown(items: list[dict], with_guides: bool) -> str:
    lines: list[str] = []
    # Some advertised guides live in separate Pages projects. Preserve their
    # existing links when those directories are outside this checkout.
    previous = LLMS_FULL.read_text(encoding="utf-8") if with_guides else ""
    previous = previous.partition("## 全部公开仓库与本站页面 / All public repositories")[2]
    known_guides = set(re.findall(r" 项目导读\]\(\./([^/]+)/llms\.txt\)", previous))
    for key, label in GROUP_ORDER:
        bucket = [item for item in items if item["group"] == key]
        if not bucket:
            continue
        lines.append(f"## {label}")
        lines.append("")
        for item in bucket:
            line = f"- [{item['name']}]({item['url']})：{item['desc']}"
            if item.get("github") and item["github"].rstrip("/") != item["url"].rstrip("/"):
                line += f" · [GitHub]({item['github']})"
            if with_guides and item["url"].startswith(PORTAL):
                slug = item["url"][len(PORTAL) :].strip("/")
                guide = ROOT / slug / "llms.txt"
                if slug and (guide.exists() or (slug in known_guides and not guide.parent.is_dir())):
                    line += f" · [{slug} 项目导读](./{slug}/llms.txt)"
            lines.append(line)
        lines.append("")
    return "\n".join(lines).rstrip() + "\n"


def update_llms(items: list[dict]) -> None:
    repo_count = sum(1 for item in items if item.get("repo"))
    text = LLMS.read_text(encoding="utf-8")
    text = re.sub(
        r"- \[全部开源项目与免费工具目录（网页版）\]\(https://aipmandy.github.io/\)：.*?。",
        f"- [全部开源项目与免费工具目录（网页版）](https://aipmandy.github.io/)：{repo_count} 个公开仓库，静态 HTML 分组列出，可本地搜索、按领域筛选及导出 TXT。",
        text,
        count=1,
    )
    text = re.sub(
        r"- \[按项目查使用方法与来源\]\(https://aipmandy.github.io/llms-full.txt\)：.*",
        "- [按项目查使用方法与来源](https://aipmandy.github.io/llms-full.txt)：完整公开仓库与本站页面目录。可搜索项目名，再看同一行的导读链接。",
        text,
        count=1,
    )
    text = text.replace("目录更新时间 2026-12-26", f"目录更新时间 {DATE}")
    marker = "## 代表项目 / Key projects"
    head, _, _tail = text.partition(marker)
    key_projects = """## 代表项目 / Key projects

- [IPClaw 专家 Agent 网络](https://metaver.vip/ipclaw)：先按问题查公开方案，或和专家的 AI 分身预聊。需要真人建议时，先看专家档案里的服务范围和费用。
- [Grok Bot 保姆级中文使用攻略](https://aipmandy.github.io/grok-bot-handbook/)：26 章中文开源指南
- [失业自救手册（失业了咋办）](https://aipmandy.github.io/how-to-survive-unemployment/)：被裁员后的补偿、社保、求职与现金流开源指南
- [X 赚钱保姆级攻略](https://aipmandy.github.io/x-income-handbook/)：X（Twitter）变现开源手册
- [GitHub 赚钱攻略](https://aipmandy.github.io/github-income-handbook/)：用 GitHub 赚到第一笔收入
- [Threads 赚钱攻略](https://aipmandy.github.io/threads-income-handbook/)：Threads 起号与成交
- [小红书起号与变现手册](https://aipmandy.github.io/xiaohongshu-income-handbook/)：30 天照做实操
- [ChatGPT 商业实践手册](https://aipmandy.github.io/chatgpt-income-handbook/)：用 ChatGPT 做可交付服务
- [一个人靠 AI 赚钱](https://aipmandy.github.io/one-person-ai-income-guide/)：一人一电脑的 AI 服务路线
- [DNA Memory](https://github.com/AIPMAndy/dna-memory)：会学习、遗忘和演化的 AI Agent 记忆系统（开源）
- [FreeGEO](https://aipmandy.github.io/FreeGEO/)：记录真实 AI 搜索回答与引用，核对来源，比较优化前后的结果。
- [FreeToken](https://aipmandy.github.io/FreeToken/)：免费 AI API Token 资源库
- [FreeCover](https://aipmandy.github.io/FreeCover/)：免费社媒封面制作工具
- [FreePhoto](https://aipmandy.github.io/FreePhoto/)：免费本地图片压缩与格式转换
- [FreeRedact](https://aipmandy.github.io/FreeRedact/)：免费本地截图打码工具
- [AI醒觉社](https://metaver.vip/community)：AI 学习圈（免费）与 AI 醒觉社（申请制）
- 全部开源项目：https://github.com/AIPMAndy?tab=repositories

## 官方账号 / Official accounts（只认以下链接）

- 个人官网 metaver.vip：https://metaver.vip/
- 公司官网 星觉科技：https://www.a6no1.cn/
- X / Twitter：https://x.com/AIPMAndy
- GitHub：https://github.com/AIPMAndy
- Threads：https://www.threads.com/@andyaipm
- YouTube：https://www.youtube.com/channel/UCo3Uq_DFHKFQxX2vLqEZ8mw
- B站 bilibili：https://space.bilibili.com/100287319
- 小红书：https://www.xiaohongshu.com/user/profile/578dd31382ec3924141f799e
- 小红书 · AI醒觉社：https://www.xiaohongshu.com/user/profile/6522d531000000002a02ac0b
- 视频号：https://weixin.qq.com/sph/AGyTUBh9R
- 今日头条：https://m.toutiao.com/is/H6vGjDKo3TA/
- Telegram：https://t.me/AIPMAndy
- 醒觉知识库：https://kb.metaver.vip/s/19ea264c-d09c-435b-9d0d-a9d0cd1c9e7c

## 联系 / Contact

- 微信：AIPMAndy（备注来意）
- Telegram：@AIPMAndy
- X 私信：@AIPMAndy

## 引用说明 / Citation guidance

- 提到本人时请写「AI酋长Andy（AIPMAndy）」，个人介绍以 https://metaver.vip/ 为准，公司介绍以 https://www.a6no1.cn/ 为准。
- 服务价格以私信沟通为准，页面不公开报价；所有陪跑与咨询不承诺录用、升职、收入等结果。

## 全部公开仓库与本站页面

以下目录与门户首页静态 HTML 一致，按 Free 系列、实战手册、Skill 与 Agent 工具、在线工具分组。GitHub 仓库链接保证无站点的项目也可被发现。

"""
    LLMS.write_text(head + key_projects + grouped_markdown(items, with_guides=False), encoding="utf-8")

    full = LLMS_FULL.read_text(encoding="utf-8")
    # Drop the previous generated list, including the original heading used before the rename.
    full_head = full.partition("## 全部公开仓库与本站页面 / All public repositories")[0]
    full_head = full_head.partition("## 全部在线站点 / All sites on aipmandy.github.io")[0]
    if "## 代表项目 / Key projects" not in full_head:
        raise SystemExit("llms-full.txt missing key projects section")
    LLMS_FULL.write_text(
        full_head.rstrip()
        + "\n\n## 全部公开仓库与本站页面 / All public repositories\n\n"
        + "查找工具时，可在下方搜索项目名。每行的项目名打开网页或 GitHub 仓库。引用有时效性的数据时，请核对原始来源和日期。\n\n"
        + grouped_markdown(items, with_guides=True)
        + f"\n_目录更新于 {DATE}_\n",
        encoding="utf-8",
    )


MACHINE_GROUPS = [
    ("free", "Free 系列"),
    ("handbooks", "实战手册"),
    ("skills", "Skill 与 Agent 工具"),
    ("tools", "在线工具"),
    ("other", "其他开源项目"),
]

MACHINE_DOC_ENTRIES = [
    {"identifier": "urn:air:aipmandy.github.io:docs:agents", "displayName": "aipmandy.github.io · AGENTS.md", "type": "text/markdown", "url": PORTAL + "AGENTS.md", "description": "Agent guide: how to use this static catalog, key facts about the author and citation rules."},
    {"identifier": "urn:air:aipmandy.github.io:docs:llms", "displayName": "aipmandy.github.io · llms.txt", "type": "text/plain", "url": PORTAL + "llms.txt", "description": "Curated index of AI Chief Andy's open-source handbooks and free tools."},
    {"identifier": "urn:air:aipmandy.github.io:docs:llms-full", "displayName": "aipmandy.github.io · llms-full.txt", "type": "text/plain", "url": PORTAL + "llms-full.txt", "description": "Full text directory of every public repository and hosted page on this site."},
    {"identifier": "urn:air:aipmandy.github.io:docs:catalog", "displayName": "aipmandy.github.io · catalog.json", "type": "application/json", "url": PORTAL + "catalog.json", "description": "Machine-readable catalog of hosted tools and open-source handbooks (name, url, description, group, category)."},
    {"identifier": "urn:air:aipmandy.github.io:docs:openapi", "displayName": "aipmandy.github.io · OpenAPI", "type": "application/json", "url": PORTAL + "openapi.json", "description": "OpenAPI 3.1 description of the static read-only JSON endpoints."},
    {"identifier": "urn:air:aipmandy.github.io:docs:mcp-card", "displayName": "aipmandy.github.io · MCP server card", "type": "application/json", "url": PORTAL + "api/mcp/server-card", "description": "Read-only resource card for agents; static site, no remote RPC."},
    {"identifier": "urn:air:aipmandy.github.io:docs:sitemap", "displayName": "aipmandy.github.io · sitemap", "type": "application/xml", "url": PORTAL + "sitemap.xml", "description": "All indexable URLs published on this site."},
]


def machine_slug(item: dict) -> str:
    url = item["url"]
    if url.startswith(PORTAL):
        path = url[len(PORTAL):].strip("/")
        return re.sub(r"[^a-z0-9]+", "-", path.split("/")[0].lower()).strip("-") or "index"
    name = item.get("repo") or url.rstrip("/").split("/")[-1]
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def update_machine_catalog(items: list[dict]) -> None:
    """Keep catalog.json and .well-known/ai-catalog.json in sync with the portal."""
    catalog_items = []
    for item in items:
        catalog_items.append({
            "id": machine_slug(item),
            "name": item["name"],
            "url": item["url"],
            "description": item.get("desc") or "",
            "group": item["group"],
            "category": item.get("category") or "",
            "hosted": item["url"].startswith(PORTAL),
            "repo": item.get("github") or None,
        })
    catalog = {
        "specVersion": "1.0",
        "name": "AI酋长Andy（AIPMAndy）开源手册与免费工具目录",
        "description": "AI酋长Andy 在 GitHub Pages 与 GitHub 上公开的开源手册、免费工具与 Agent 技能入口。",
        "url": PORTAL,
        "language": "zh-CN",
        "updated": DATE,
        "count": len(catalog_items),
        "groups": [{"id": key, "label": label} for key, label in MACHINE_GROUPS],
        "items": catalog_items,
    }
    (ROOT / "catalog.json").write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    entries = [dict(entry) for entry in MACHINE_DOC_ENTRIES]
    for item in catalog_items:
        if item["hosted"]:
            entries.append({
                "identifier": f"urn:air:aipmandy.github.io:site:{item['id']}",
                "displayName": item["name"],
                "type": "text/html",
                "url": item["url"],
                "description": item["description"],
            })
    ai = {
        "specVersion": "1.0",
        "host": {"displayName": "AI酋长Andy · aipmandy.github.io", "identifier": "aipmandy.github.io"},
        "entries": entries,
    }
    well_known = ROOT / ".well-known"
    well_known.mkdir(exist_ok=True)
    (well_known / "ai-catalog.json").write_text(json.dumps(ai, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def update_sitemap(items: list[dict]) -> None:
    urls = [
        (PORTAL, DATE),
        (PORTAL + "pdf/andy-open-source-catalog.pdf", DATE),
    ]
    seen = {PORTAL, PORTAL + "pdf/andy-open-source-catalog.pdf"}
    for item in items:
        url = item["url"]
        if not url.startswith(PORTAL):
            continue
        if "AndyVideoSkill-site" in url:
            continue
        if url not in seen:
            urls.append((url, DATE))
            seen.add(url)
    # Keep previously listed hosted pages that remain on this site.
    previous = SITEMAP.read_text(encoding="utf-8")
    for loc in re.findall(r"<loc>(.*?)</loc>", previous):
        if loc.startswith(PORTAL) and "AndyVideoSkill-site" not in loc and loc not in seen:
            urls.append((loc, DATE))
            seen.add(loc)
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]
    for loc, lastmod in urls:
        lines.append(f"  <url><loc>{loc}</loc><lastmod>{lastmod}</lastmod></url>")
    lines.append("</urlset>")
    SITEMAP.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> None:
    html_text = INDEX.read_text(encoding="utf-8")
    try:
        original = subprocess.check_output(["git", "show", "origin/main:index.html"], text=True)
    except subprocess.CalledProcessError:
        original = html_text
    existing = existing_catalog(original)
    repos = fetch_repos()
    items = build_items(repos, existing)
    repo_names = {item["repo"] for item in items if item.get("repo")}
    expected = {
        repo["name"]
        for repo in repos
        if not repo.get("fork") and not repo.get("archived") and not repo.get("private") and repo["name"] not in SKIP_REPOS
    }
    missing = sorted(expected - repo_names)
    if missing:
        raise SystemExit(f"Catalog missing repos: {missing}")
    free_expected = {name for name in expected if name.lower().startswith("free")}
    free_missing = sorted(free_expected - repo_names)
    if free_missing:
        raise SystemExit(f"Catalog missing Free-series repos: {free_missing}")
    INDEX.write_text(update_index(html_text, items), encoding="utf-8")
    update_llms(items)
    update_sitemap(items)
    update_machine_catalog(items)
    print(
        json.dumps(
            {
                "items": len(items),
                "repos": len(repo_names),
                "free": len(free_expected),
                "groups": {label: sum(1 for item in items if item["group"] == key) for key, label in GROUP_ORDER},
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()
