"""Run on real Chromium against the baseline and candidate static pages."""
from pathlib import Path
from io import BytesIO
import os
from PIL import Image
from playwright.sync_api import sync_playwright, expect

root = Path("freegif-qa-screenshots")
root.mkdir(exist_ok=True)
base = "http://127.0.0.1:8765"
live = os.environ.get("FREEGIF_LIVE_URL")
url = live or base + "/after/index.html"
with sync_playwright() as p:
    browser = p.chromium.launch()
    for width in (360, 390, 1280):
        for theme in ("light", "dark"):
            ctx = browser.new_context(locale="zh-CN", viewport={"width": width, "height": 900}, color_scheme=theme,
                                      reduced_motion="reduce", has_touch=width < 800,
                                      is_mobile=width < 800, permissions=["clipboard-read", "clipboard-write"],
                                      accept_downloads=True)
            page = ctx.new_page()
            if not live:
                page.goto(base + "/before/index.html", wait_until="load")
                page.screenshot(path=str(root / f"{width}-{theme}-full-before.png"), full_page=True, animations="disabled")
                page.locator(".about").scroll_into_view_if_needed()
                page.locator(".about").screenshot(path=str(root / f"{width}-{theme}-before.png"), animations="disabled")
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            response = page.goto(url, wait_until="load")
            assert response and response.status == 200
            expect(page.locator("html")).to_have_attribute("lang", "zh-CN")
            assert page.evaluate("window.innerWidth") == width
            assert page.evaluate("document.documentElement.scrollWidth") <= width + 1
            assert page.title()
            expect(page.locator('link[rel="canonical"]')).to_have_attribute("href", "https://aipmandy.github.io/FreeGIF/")
            page.screenshot(path=str(root / f"{width}-{theme}-full-after.png"), full_page=True, animations="disabled")
            toggle = page.locator("#preview-motion")
            expect(toggle).to_have_text("播放预览")
            sample = page.locator("#canvas").evaluate("(c) => c.toDataURL()")
            # Wait through actual animation ticks rather than merely checking matchMedia.
            page.wait_for_timeout(250)
            assert page.locator("#canvas").evaluate("(c) => c.toDataURL()") == sample
            toggle.click()
            expect(toggle).to_have_text("暂停预览")
            page.wait_for_function("(initial) => document.querySelector('#canvas').toDataURL() !== initial", arg=sample)
            toggle.click()
            expect(toggle).to_have_text("播放预览")
            stopped = page.locator("#canvas").evaluate("(c) => c.toDataURL()")
            page.wait_for_timeout(250)
            assert page.locator("#canvas").evaluate("(c) => c.toDataURL()") == stopped
            page.emulate_media(reduced_motion="no-preference")
            expect(toggle).to_have_text("暂停预览")
            page.emulate_media(reduced_motion="reduce")
            expect(toggle).to_have_text("播放预览")
            contact = page.locator(".brand-contact")
            contact.scroll_into_view_if_needed()
            expect(contact).to_be_visible()
            expect(page.locator("#brand-wechat")).to_have_text("AIPMAndy")
            for href in ("https://metaver.vip/", "https://www.a6no1.cn/", "https://metaver.vip/services"):
                expect(contact.locator(f'a[href="{href}"]')).to_be_visible()
            btn = page.locator("#brand-copy")
            # The preceding preview test uses pointer input. Real Tab navigation
            # switches modality so :focus-visible is tested as a keyboard user.
            btn.focus()
            page.keyboard.press("Tab")
            page.keyboard.press("Shift+Tab")
            expect(btn).to_be_focused()
            assert btn.evaluate("(e) => e.matches(':focus-visible') && getComputedStyle(e).outlineStyle !== 'none'")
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
            with Image.open(BytesIO(data)) as gif:
                assert gif.format == "GIF" and gif.size == (240, 240)
                assert gif.n_frames == 16
                for frame in range(gif.n_frames):
                    gif.seek(frame)
                    gif.convert("RGBA").load()
                    assert gif.info.get("duration") == 130
                assert gif.info.get("loop") == 0
            if width == 360 and theme == "light":
                # Edit deterministically after the export handler reaches its first yield.
                page.evaluate('''() => {
                    window.__resultScrolls = 0;
                    const result = document.querySelector('#result');
                    const scroll = result.scrollIntoView.bind(result);
                    result.scrollIntoView = (...args) => { window.__resultScrolls++; return scroll(...args); };
                    document.querySelector('#export-btn').click();
                    const caption = document.querySelector('#caption');
                    caption.value = 'Edited during export';
                    caption.dispatchEvent(new Event('input', {bubbles:true}));
                    const fps = document.querySelector('#fps');
                    fps.value = '15';
                    fps.dispatchEvent(new Event('change', {bubbles:true}));
                }''')
                expect(page.locator('#status')).to_contain_text('按开始生成时的设置', timeout=90000)
                expect(page.locator('#caption')).to_have_value('Edited during export')
                expect(page.locator('#fps')).to_have_value('15')
                assert page.evaluate('window.__resultScrolls') == 0, 'Export completion must not scroll the editor'
                with page.expect_download(timeout=15000) as concurrent:
                    page.locator('#result-link').click()
                assert Path(concurrent.value.path()).read_bytes() == data, 'Export changed after concurrent edits'
                print('PASS export snapshot: concurrent caption/FPS edits preserve original GIF bytes')
                # Deterministically resolve valid image decodes out of order.
                page.evaluate("""() => {
                    const original = Image.prototype.decode;
                    window.__decodeQueue = [];
                    Image.prototype.decode = function () {
                        const native = original.call(this);
                        native.catch(() => {});
                        return new Promise((resolve, reject) => {
                            window.__decodeQueue.push({
                                release: () => native.then(resolve, reject),
                                fail: () => reject(new Error('simulated decode failure'))
                            });
                        });
                    };
                }""")
                def choose_image(name, color):
                    buf = BytesIO()
                    Image.new("RGB", (8, 8), color).save(buf, format="PNG")
                    page.locator("#file-a").set_input_files({"name": name, "mimeType": "image/png", "buffer": buf.getvalue()})
                choose_image("old.png", "red")
                page.wait_for_function("window.__decodeQueue.length === 1")
                choose_image("new.png", "blue")
                page.wait_for_function("window.__decodeQueue.length === 2")
                expect(page.locator("#drop-a")).to_have_attribute("aria-busy", "true")
                page.locator("#export-btn").click()
                expect(page.locator("#status")).to_contain_text("图片仍在加载")
                expect(page.locator("#progress")).to_be_hidden()
                page.evaluate("window.__decodeQueue[1].release()")
                expect(page.locator("#state-a")).to_have_text("new.png")
                newest = page.locator("#image-a").get_attribute("src")
                page.evaluate("window.__decodeQueue[0].release()")
                page.wait_for_timeout(150)
                expect(page.locator("#state-a")).to_have_text("new.png")
                assert page.locator("#image-a").get_attribute("src") == newest
                choose_image("fail.png", "green")
                page.wait_for_function("window.__decodeQueue.length === 3")
                page.evaluate("window.__decodeQueue[2].fail()")
                expect(page.locator("#state-a")).to_have_text("加载失败，已保留原图")
                assert page.locator("#image-a").get_attribute("src") == newest
                choose_image("pending.png", "yellow")
                page.wait_for_function("window.__decodeQueue.length === 4")
                page.locator("#reset").click()
                expect(page.locator("#state-a")).to_have_text("点击上传或拖拽图片")
                page.evaluate("window.__decodeQueue[3].release()")
                page.wait_for_timeout(150)
                expect(page.locator("#image-a")).to_be_hidden()
                expect(page.locator("#status")).to_have_text("已恢复示例素材。")
                assert page.locator("#drop-a").get_attribute("aria-busy") is None
                print("PASS upload race: latest selection wins, pending export blocked, failure preserves prior image, reset invalidates decode")
            assert not errors, errors
            # Simulated clipboard denial must never display success.
            page.evaluate("Object.defineProperty(navigator.clipboard, 'writeText', {value: async () => {throw new Error('denied')}})")
            btn.click()
            expect(page.locator("#brand-copy-status")).to_contain_text("复制未成功")
            expect(btn).to_be_enabled()
            print(f"PASS {width} {theme}: contact, clipboard, keyboard, exact viewport, motion pause/resume, 16-frame GIF decode, denial")
            ctx.close()
    # A fresh profile should follow browser language without a saved override.
    english = browser.new_context(locale="en-US", reduced_motion="reduce")
    page = english.new_page()
    page.goto(url, wait_until="load")
    expect(page.locator("html")).to_have_attribute("lang", "en")
    expect(page.locator("#preview-motion")).to_have_text("Play")
    expect(page.locator("#export-btn")).to_have_text("Generate GIF →")
    page.locator('[data-mode="flip"]').press("Enter")
    page.locator("#export-btn").press("Enter")
    expect(page.locator("#file-a")).to_be_focused()
    english.close()
    print("PASS English startup and keyboard focus for missing photos")
    browser.close()
