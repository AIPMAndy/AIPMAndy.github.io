#!/usr/bin/env python3
"""Independent, byte-for-byte live audit for the GitHub Pages portal and PDF.

This must run AFTER a GitHub Pages deployment. A Git commit or an Actions
build alone is not treated as proof of a live website.
"""
from __future__ import annotations
import hashlib
import json
import time
import sys
import xml.etree.ElementTree as ET
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://aipmandy.github.io"
FILES = {
    "index.html": "index.html",
    "assets/portal-catalog.js": "assets/portal-catalog.js",
    "sitemap.xml": "sitemap.xml",
    "sitemap-index.xml": "sitemap-index.xml",
    "robots.txt": "robots.txt",
    "llms.txt": "llms.txt",
    "pdf/andy-open-source-catalog.pdf": "pdf/andy-open-source-catalog.pdf",
}

def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()

SITEMAP_NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
FREENAS_SITEMAP = f"{BASE}/FreeNAS/sitemap.xml"
FREENAS_ENGLISH = f"{BASE}/FreeNAS/README.en.html"
FREEKIT_SITEMAP = f"{BASE}/FreeKit/sitemap.xml"
FREEKIT_ORIGIN = "https://k.a6no1.cn"
FREEKIT_URLS = {
    f"{FREEKIT_ORIGIN}/{language}{page}"
    for language in ("", "en/")
    for page in ("", "compress-image/", "redact-screenshot/", "validate-jsonl/")
}

def check_sitemap_index(data: bytes) -> int:
    root = ET.fromstring(data)
    assert root.tag == SITEMAP_NS + "sitemapindex", "Expected sitemapindex root"
    entries = root.findall(SITEMAP_NS + "sitemap")
    locations = [entry.findtext(SITEMAP_NS + "loc") for entry in entries]
    assert all(loc and loc.startswith(BASE + "/") for loc in locations), "Invalid portal sitemap URL"
    assert len(locations) == len(set(locations)), "Duplicate sitemap URL"
    assert locations.count(FREENAS_SITEMAP) == 1, "FreeNAS sitemap must appear exactly once"
    assert locations.count(FREEKIT_SITEMAP) == 1, "FreeKit sitemap must appear exactly once"
    return len(locations)

def check_freenas_child() -> dict:
    req = urllib.request.Request(FREENAS_SITEMAP, headers={"User-Agent": "AIPMAndy-Portal-Live-QA/1.0"})
    with urllib.request.urlopen(req, timeout=25) as response:
        assert response.status == 200, f"FreeNAS sitemap HTTP {response.status}"
        body = response.read()
    root = ET.fromstring(body)
    assert root.tag == SITEMAP_NS + "urlset", "Expected FreeNAS urlset"
    urls = [entry.findtext(SITEMAP_NS + "loc") for entry in root.findall(SITEMAP_NS + "url")]
    assert urls.count(FREENAS_ENGLISH) == 1, "English manual must appear exactly once"
    return {"http_status": 200, "url_count": len(urls), "sha256": sha(body)}

def check_freekit_child() -> dict:
    req = urllib.request.Request(FREEKIT_SITEMAP, headers={"User-Agent": "AIPMAndy-Portal-Live-QA/1.0"})
    with urllib.request.urlopen(req, timeout=25) as response:
        assert response.status == 200, f"FreeKit sitemap HTTP {response.status}"
        assert response.geturl() == f"{FREEKIT_ORIGIN}/sitemap.xml", "Unexpected FreeKit sitemap destination"
        body = response.read()
    root = ET.fromstring(body)
    assert root.tag == SITEMAP_NS + "urlset", "Expected FreeKit urlset"
    urls = [entry.findtext(SITEMAP_NS + "loc") for entry in root.findall(SITEMAP_NS + "url")]
    assert len(urls) == len(set(urls)), "Duplicate FreeKit canonical URL"
    assert set(urls) == FREEKIT_URLS, (
        f"FreeKit sitemap mismatch: missing {FREEKIT_URLS - set(urls)}, extra {set(urls) - FREEKIT_URLS}"
    )
    return {"http_status": 200, "url_count": len(urls), "sha256": sha(body)}

def main():
    check_sitemap_index((ROOT / "sitemap-index.xml").read_bytes())
    edition = json.loads((ROOT / "pdf" / "edition.json").read_text(encoding="utf-8"))
    expected = {remote: sha((ROOT / local).read_bytes()) for remote, local in FILES.items()}
    assert expected["pdf/andy-open-source-catalog.pdf"] == edition["pdf_sha256"]
    assert expected["index.html"] == edition["source_sha256"]
    last_error = None

    for attempt in range(1, 19):
        try:
            observed = {}
            for remote in FILES:
                url = f"{BASE}/{remote}?edition={edition['source_sha256'][:12]}"
                req = urllib.request.Request(url, headers={"User-Agent":"AIPMAndy-Portal-Live-QA/1.0"})
                with urllib.request.urlopen(req, timeout=25) as response:
                    assert response.status == 200, f"{remote} HTTP {response.status}"
                    body = response.read()
                got = sha(body)
                if got != expected[remote]:
                    raise RuntimeError(f"live source SHA mismatch for {remote}: {got} != {expected[remote]}")
                observed[remote] = {"http_status":200, "sha256":got, "bytes":len(body)}
                if remote == "sitemap-index.xml":
                    observed[remote]["unique_child_count"] = check_sitemap_index(body)
            # Also verify the exact anonymous URL, without the edition query.
            req = urllib.request.Request(f"{BASE}/sitemap-index.xml", headers={"User-Agent": "AIPMAndy-Portal-Live-QA/1.0"})
            with urllib.request.urlopen(req, timeout=25) as response:
                assert response.status == 200, f"Root sitemap HTTP {response.status}"
                root_body = response.read()
            assert sha(root_body) == expected["sitemap-index.xml"], "Anonymous root sitemap bytes differ"
            check_sitemap_index(root_body)
            child = check_freenas_child()
            freekit = check_freekit_child()
            html = (ROOT / "index.html").read_text(encoding="utf-8")
            assert 'id="catalog-search"' in html and 'id="catalog-category"' in html
            assert "andy-open-source-catalog.pdf" in html
            assert "https://aipmandy.github.io/pdf/andy-open-source-catalog.pdf" in (ROOT / "sitemap.xml").read_text()
            assert (ROOT / "pdf" / "andy-open-source-catalog.pdf").read_bytes().startswith(b"%PDF-")
            report = {
                "base": BASE,
                "source_sha256": edition["source_sha256"],
                "pdf_sha256": edition["pdf_sha256"],
                "checked": observed,
                "freenas_child_sitemap": child,
                "freekit_child_sitemap": freekit,
                "anonymous_index_sha256": sha(root_body),
                "status": "live-exact-byte-hash-verified",
                "limit": "Does not replace real mobile devices, screen readers or external project freshness audit"
            }
            (ROOT / "portal-live-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2)+"\n",encoding="utf-8")
            print("PASS: actual Pages verified with", len(observed), "exact SHA-256 matches")
            return
        except (OSError, RuntimeError, AssertionError, urllib.error.URLError, ET.ParseError) as exc:
            last_error = str(exc)
            print(f"Pages propagation check {attempt}/18 not yet matched: {last_error}")
            if attempt < 18:
                time.sleep(10)
    raise SystemExit(f"LIVE QA FAILED, do not mark Stage 6 DONE: {last_error}")

if __name__ == "__main__":
    if sys.argv[1:] == ["--check-sitemap-index"]:
        count = check_sitemap_index((ROOT / "sitemap-index.xml").read_bytes())
        print(f"PASS: {count} unique child sitemaps; FreeNAS and FreeKit each occur once")
    else:
        main()
