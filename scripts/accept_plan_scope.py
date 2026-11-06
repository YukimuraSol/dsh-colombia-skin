# ponytail: headless — plan chrome stays on LVzXQa_card; chat roots must not get plan bg
from __future__ import annotations

import json
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "accept_out"
OUT.mkdir(exist_ok=True)
BASE = "http://127.0.0.1:3080"


def main() -> int:
    report: dict = {"ok": False, "checks": {}, "errors": []}
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, channel="msedge")
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        page.goto(f"{BASE}/?planscope=1", wait_until="networkidle", timeout=60000)
        page.wait_for_timeout(4000)

        theme = page.evaluate("() => document.body.getAttribute('data-dsh-columbina')")
        report["checks"]["theme"] = theme
        if not theme or not str(theme).startswith("columbina-"):
            report["errors"].append("columbina theme not active")

        css_leak = page.evaluate(
            """() => {
              const el = document.querySelector('style[data-dsh-colombia-skin=\"chrome-css\"]');
              const t = el ? el.textContent : '';
              return {
                hasPlanClass: t.includes('LVzXQa_card'),
                stylesByDataAttr: t.includes('[data-columbina-plan='),
                hasTagger: false,
              };
            }"""
        )
        # also check JS didn't leave tagger
        has_tagger = page.evaluate("() => typeof window.tagPlanReviewCards === 'function'")
        css_leak["hasTagger"] = has_tagger
        report["checks"]["css"] = css_leak
        if css_leak.get("stylesByDataAttr"):
            report["errors"].append("chrome css still styles [data-columbina-plan] (leak vector)")
        if not css_leak.get("hasPlanClass"):
            report["errors"].append("missing LVzXQa_card rules")

        # Mount mock plan + ensure a large chat-like ancestor exists with same text
        page.evaluate(
            """() => {
              document.querySelector('[data-plan-scope-mock]')?.remove();
              const root = document.createElement('div');
              root.setAttribute('data-plan-scope-mock', '1');
              root.className = 'mockChatRoot';
              root.style.cssText = 'position:fixed;inset:8% 10%;z-index:9998;padding:12px;';
              root.innerHTML = `
                <div class="mockBubble" style="margin-bottom:12px;color:#eef4ff">项目情况我已经摸清了（聊天气泡）</div>
                <div class="LVzXQa_frame" style="display:flex;justify-content:center;">
                  <div class="LVzXQa_card" style="width:100%;max-width:720px;border-radius:20px;display:flex;flex-direction:column;overflow:hidden;">
                    <div class="LVzXQa_strip"><span class="LVzXQa_dot"></span><span>计划待审</span></div>
                    <div class="LVzXQa_body"><p>计划正文 mock</p></div>
                    <div class="LVzXQa_footer"><div class="LVzXQa_actions">
                      <button type="button">去聊天里说</button>
                      <button type="button">拒绝</button>
                      <button type="button" data-variant="primary">确认执行</button>
                    </div></div>
                  </div>
                </div>`;
              document.body.appendChild(root);
            }"""
        )
        page.wait_for_timeout(400)

        leak = page.evaluate(
            """() => {
              const root = document.querySelector('[data-plan-scope-mock]');
              const card = document.querySelector('.LVzXQa_card');
              const bubble = document.querySelector('.mockBubble');
              const g = (el) => {
                if (!el) return null;
                const cs = getComputedStyle(el);
                return {
                  bg: cs.backgroundColor,
                  border: cs.borderTopWidth + ' ' + cs.borderTopColor,
                  tagged: el.getAttribute('data-columbina-plan'),
                };
              };
              return {
                root: g(root),
                card: g(card),
                bubble: g(bubble),
                taggedCount: document.querySelectorAll('[data-columbina-plan]').length,
              };
            }"""
        )
        report["checks"]["leak"] = leak

        root_bg = (leak.get("root") or {}).get("bg") or ""
        card_bg = (leak.get("card") or {}).get("bg") or ""
        # root must stay transparent / not glass-strong
        if "12, 20, 40" in root_bg or "14, 22, 42" in root_bg:
            report["errors"].append(f"plan glass leaked onto chat root: {root_bg}")
        if leak.get("taggedCount", 0) > 0:
            report["errors"].append(f"leftover data-columbina-plan tags: {leak['taggedCount']}")
        if "12, 20, 40" not in card_bg and "14, 22, 42" not in card_bg:
            report["errors"].append(f"plan card missing moon glass: {card_bg}")

        page.screenshot(path=str(OUT / "plan_scope.png"), full_page=False)
        report["ok"] = len(report["errors"]) == 0
        (OUT / "plan_scope.json").write_text(
            json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        print(json.dumps(report, ensure_ascii=False, indent=2))
        browser.close()
        return 0 if report["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
