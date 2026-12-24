"""Test the actual source HTML, with baseline screenshots when available."""
import os, subprocess, json, re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
OUT = Path("/tmp/freedesign-visual")
OUT.mkdir(parents=True, exist_ok=True)
src = ROOT / "inspiration/index.html"
html = src.read_text(encoding="utf-8")
catalog = json.loads(re.search(r'<script[^>]*id="catalog"[^>]*>([\s\S]*?)</script>', html).group(1))
total = len(catalog)
assert total == len({x["id"] for x in catalog})
base = os.getenv("BASE_SHA", "")
before = OUT / "before.html"
if re.fullmatch(r"[a-f0-9]{40}", base):
    old = subprocess.run(["git", "show", f"{base}:inspiration/index.html"], cwd=ROOT, capture_output=True)
    if old.returncode == 0:
        before.write_bytes(old.stdout)
        old_catalog = json.loads(re.search(r'<script[^>]*id="catalog"[^>]*>([\s\S]*?)</script>', old.stdout.decode()).group(1))
        assert all(any(x["id"] == y["id"] and x["url"] == y["url"] for y in catalog) for x in old_catalog), "Existing catalog links removed"
with sync_playwright() as p:
    browser = p.chromium.launch()
    for width in (320, 360, 390, 1280):
        for theme in ("light", "dark"):
            ctx = browser.new_context(locale="zh-CN", viewport={"width":width,"height":900}, color_scheme=theme, reduced_motion="reduce")
            page = ctx.new_page()
            if before.exists():
                page.goto(before.as_uri())
                page.screenshot(path=str(OUT / f"before-{width}-{theme}.png"), animations="disabled")
            errors = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.goto(src.as_uri())
            expect(page.locator("#grid article.card")).to_have_count(total)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, theme)
            expect(page.locator(".hero-art")).to_have_count(0)
            expect(page.locator(".hero-primary")).to_have_count(1)
            if width <= 500:
                assert page.locator("#q").bounding_box()["y"] < 560, "Search pushed too far down"
                assert page.locator("#grid article.card").first.bounding_box()["y"] < 760, "First resource below discovery fold"
            page.screenshot(path=str(OUT / f"after-{width}-{theme}.png"), animations="disabled")
            assert page.locator(".card").first.evaluate("(e)=>getComputedStyle(e).transitionDuration==='0s'")
            page.locator('[data-jump="组件"]').click()
            expect(page.locator("#tabs button", has_text="组件")).to_have_attribute("aria-pressed","true")
            expect(page.locator("#tabs button", has_text="组件")).to_be_focused()
            assert page.locator("#grid article.card").count() == sum(x["cat"] == "组件" for x in catalog)
            page.locator("#tabs button", has_text="全部").click()
            page.locator("#q").fill("Magic UI")
            expect(page.locator("#grid article.card")).to_have_count(1)
            page.locator(".art").click()
            expect(page.locator("#detail")).to_be_visible()
            expect(page.locator("#prompt")).to_contain_text("Magic UI")
            page.keyboard.press("Escape")
            expect(page.locator("#detail")).not_to_be_visible()
            page.locator(".heart").click()
            expect(page.locator(".heart")).to_have_attribute("aria-pressed","true")
            page.reload()
            page.locator("#saved").click()
            expect(page.locator("#grid article.card")).to_have_count(1)
            page.locator("#q").fill("unmatchable-zz999")
            expect(page.locator("#empty")).to_be_visible()
            page.locator("#resetFilters").click()
            expect(page.locator("#q")).to_be_focused()
            expect(page.locator("#grid article.card")).to_have_count(total)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, theme)
            page.evaluate("() => { Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async v=>{window.__wechat=v}}}); }")
            page.locator("#copy-wechat").click()
            expect(page.locator("#wechat-status")).to_have_text("已复制微信号。")
            assert page.evaluate("window.__wechat") == "AIPMAndy"
            page.evaluate("() => { navigator.clipboard.writeText=async()=>{throw new Error('denied')}; }")
            page.locator("#copy-wechat").click()
            expect(page.locator("#wechat-status")).to_contain_text("手动复制")
            assert not errors, errors
            ctx.close()
            print(f"PASS {width}px {theme}: gallery, hero category shortcut, dialog, favorites, keyboard, reduced motion, overflow")
    # Confirm English deep links open the same catalog item on a fresh visit.
    ctx = browser.new_context(locale="en-US")
    page = ctx.new_page()
    for item in catalog:
        page.goto(f"{src.as_uri()}#ref-{item['id']}")
        expect(page.locator("#detail")).to_be_visible()
        expect(page.locator("#dname")).to_have_text(item["name"])
        page.locator("#close").click()
        page.wait_for_function("!location.hash")
    expect(page.locator("html")).to_have_attribute("lang", "en")
    ctx.close()
    ctx = browser.new_context(java_script_enabled=False)
    page = ctx.new_page()
    page.goto(src.as_uri())
    expect(page.locator(".fallback")).to_be_visible()
    assert page.locator(".fallback a").count() >= total
    ctx.close()
    browser.close()
