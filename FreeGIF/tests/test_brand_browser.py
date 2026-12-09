"""Run on real Chromium against the baseline and candidate static pages."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path("freegif-qa-screenshots")
root.mkdir(exist_ok=True)
base = "http://127.0.0.1:8765"
with sync_playwright() as p:
    browser = p.chromium.launch()
    for width in (360, 390, 1280):
        for theme in ("light", "dark"):
            ctx = browser.new_context(viewport={"width": width, "height": 900}, color_scheme=theme,
                                      reduced_motion="reduce", has_touch=width < 800,
                                      is_mobile=width < 800, permissions=["clipboard-read", "clipboard-write"],
                                      accept_downloads=True)
            page = ctx.new_page()
            page.goto(base + "/before/index.html", wait_until="load")
            page.locator(".about").scroll_into_view_if_needed()
            page.locator(".about").screenshot(path=str(root / f"{width}-{theme}-before.png"), animations="disabled")
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(base + "/after/index.html", wait_until="load")
            contact = page.locator(".brand-contact")
            contact.scroll_into_view_if_needed()
            expect(contact).to_be_visible()
            expect(page.locator("#brand-wechat")).to_have_text("AIPMAndy")
            for href in ("https://metaver.vip/", "https://www.a6no1.cn/", "https://metaver.vip/services"):
                expect(contact.locator(f'a[href="{href}"]')).to_be_visible()
            btn = page.locator("#brand-copy")
            btn.focus()
            expect(btn).to_be_focused()
            assert btn.evaluate("(e) => getComputedStyle(e).outlineStyle") != "none"
            if width < 800:
                btn.tap()
            else:
                btn.press("Enter")
            expect(page.locator("#brand-copy-status")).to_have_text("已复制微信号 AIPMAndy")
            assert page.evaluate("navigator.clipboard.readText()") == "AIPMAndy"
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert page.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches")
            page.locator(".about").screenshot(path=str(root / f"{width}-{theme}-after.png"), animations="disabled")
            page.locator("#size").select_option("240")
            page.locator("#duration").select_option("2")
            page.locator("#fps").select_option("8")
            page.locator("#export-btn").click()
            expect(page.locator("#result-link")).to_be_visible(timeout=90000)
            with page.expect_download(timeout=15000) as event:
                page.locator("#result-link").click()
            data = Path(event.value.path()).read_bytes()
            assert data[:6] in (b"GIF89a", b"GIF87a") and data[-1:] == b";"
            assert not errors, errors
            # Simulated clipboard denial must never display success.
            page.evaluate("Object.defineProperty(navigator.clipboard, 'writeText', {value: async () => {throw new Error('denied')}})")
            btn.click()
            expect(page.locator("#brand-copy-status")).to_contain_text("复制未成功")
            expect(btn).to_be_enabled()
            print(f"PASS {width} {theme}: contact, clipboard, keyboard, overflow, GIF download, denial")
            ctx.close()
    browser.close()
