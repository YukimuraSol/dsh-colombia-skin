# ponytail: one-shot check — seat transparent, only card has shell
from __future__ import annotations

import json
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "accept_out"
OUT.mkdir(exist_ok=True)


def main() -> None:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, channel="msedge")
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        page.goto("http://127.0.0.1:3080/?nocache=3", wait_until="networkidle", timeout=60000)
        page.wait_for_timeout(3500)

        clicked = page.evaluate(
            """() => {
              const side = document.querySelector('[data-pane=sidebar], [class*=sidebar]');
              if (!side) return null;
              for (const el of side.querySelectorAll('button,[role=button],a,div')) {
                const t = (el.innerText || '').trim().split('\\n')[0];
                if (t.includes('你好') && el.getBoundingClientRect().height > 8) {
                  el.click();
                  return t;
                }
              }
              return null;
            }"""
        )
        page.wait_for_timeout(3500)

        info = page.evaluate(
            """() => {
              const g = (el) => {
                if (!el) return null;
                const cs = getComputedStyle(el);
                return {
                  cls: (el.className || '').toString().slice(0, 70),
                  bg: cs.backgroundColor,
                  border: cs.borderTopWidth + ' ' + cs.borderTopColor,
                  radius: cs.borderRadius,
                };
              };
              const bottomBg = [];
              for (const el of document.querySelectorAll('div')) {
                const r = el.getBoundingClientRect();
                if (r.top < 520 || r.width < 500 || r.height < 70 || r.height > 300) continue;
                const cs = getComputedStyle(el);
                if (cs.backgroundColor === 'rgba(0, 0, 0, 0)') continue;
                bottomBg.push({
                  cls: (el.className || '').toString().slice(0, 70),
                  bg: cs.backgroundColor,
                  border: cs.borderTopWidth,
                  radius: cs.borderRadius.slice(0, 40),
                  w: Math.round(r.width),
                  h: Math.round(r.height),
                  top: Math.round(r.top),
                });
              }
              return {
                url: location.href,
                theme: document.body.getAttribute('data-dsh-columbina'),
                seat: g(document.querySelector('[class*=composerSeat]')),
                card: g(document.querySelector('[class*=uV2eYG_card]')),
                mascot: document.querySelectorAll('[data-columbina-chrome=\"mascot\"]').length,
                bottomBg,
              };
            }"""
        )
        info["clicked"] = clicked
        (OUT / "composer_check.json").write_text(
            json.dumps(info, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        print(json.dumps(info, ensure_ascii=False, indent=2))

        card = page.query_selector('[class*="uV2eYG_card"]')
        if card:
            box = card.bounding_box()
            if box:
                page.screenshot(
                    path=str(OUT / "07-composer-verify.png"),
                    clip={
                        "x": max(0, box["x"] - 30),
                        "y": max(0, box["y"] - 40),
                        "width": min(1000, box["width"] + 60),
                        "height": min(280, box["height"] + 100),
                    },
                )
        browser.close()


if __name__ == "__main__":
    main()
