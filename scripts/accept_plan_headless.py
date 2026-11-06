# ponytail: headless accept — plan review panel matches Columbina glass, not warn-gold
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
        page.goto(f"{BASE}/?planaccept=1", wait_until="networkidle", timeout=60000)
        page.wait_for_timeout(4000)

        theme = page.evaluate("() => document.body.getAttribute('data-dsh-columbina')")
        css_ok = page.evaluate(
            """() => {
              const el = document.querySelector('style[data-dsh-colombia-skin=\"chrome-css\"]');
              return !!(el && el.textContent.includes('LVzXQa_card'));
            }"""
        )
        report["checks"]["theme"] = theme
        report["checks"]["cssHasPlan"] = css_ok
        if not theme or not str(theme).startswith("columbina-"):
            report["errors"].append("columbina theme not active")
        if not css_ok:
            report["errors"].append("chrome css missing LVzXQa_card rules")

        # Mount a faithful mock of PlanReviewPanel markup
        page.evaluate(
            """() => {
              document.querySelector('[data-plan-accept-mock]')?.remove();
              const frame = document.createElement('div');
              frame.className = 'LVzXQa_frame';
              frame.setAttribute('data-plan-accept-mock', '1');
              frame.style.cssText = 'position:fixed;inset:18% 18% auto;z-index:9999;display:flex;justify-content:center;';
              frame.innerHTML = `
                <div class="LVzXQa_card" style="width:100%;max-width:720px;max-height:420px;border-radius:20px;display:flex;flex-direction:column;overflow:hidden;">
                  <div class="LVzXQa_strip"><span class="LVzXQa_dot"></span><span>计划待审</span></div>
                  <div class="LVzXQa_body">
                    <h3>六、执行步骤（批准后实施）</h3>
                    <p>1. mock step A</p>
                    <p>2. mock step B</p>
                    <h3>七、假设与边界</h3>
                    <p>· mock boundary</p>
                  </div>
                  <div class="LVzXQa_footer">
                    <div></div>
                    <div class="LVzXQa_actions">
                      <button class="LVzXQa_discuss" type="button">去聊天里说</button>
                      <button type="button">拒绝</button>
                      <button type="button" data-variant="primary">确认执行</button>
                    </div>
                  </div>
                </div>`;
              document.body.appendChild(frame);
            }"""
        )
        page.wait_for_timeout(500)

        styles = page.evaluate(
            """() => {
              const card = document.querySelector('.LVzXQa_card');
              const strip = document.querySelector('.LVzXQa_strip');
              const body = document.querySelector('.LVzXQa_body');
              const p = body && body.querySelector('p');
              const g = (el) => {
                if (!el) return null;
                const cs = getComputedStyle(el);
                return {
                  bg: cs.backgroundColor,
                  border: cs.borderTopColor,
                  color: cs.color,
                  opacity: cs.opacity,
                  tagged: el.getAttribute('data-columbina-plan'),
                };
              };
              return { card: g(card), strip: g(strip), body: g(body), p: g(p) };
            }"""
        )
        report["checks"]["styles"] = styles

        def is_warn_gold(color: str | None) -> bool:
            if not color:
                return False
            import re

            m = re.match(r"rgba?\((\d+),\s*(\d+),\s*(\d+)", color)
            if not m:
                return False
            r, g, b = map(int, m.groups())
            return r > 160 and g > 120 and b < 120

        def is_warm_beige(color: str | None) -> bool:
            """Detect muddy warm off-white (high R/G, lower B)."""
            if not color:
                return False
            import re

            m = re.match(r"rgba?\((\d+),\s*(\d+),\s*(\d+)", color)
            if not m:
                return False
            r, g, b = map(int, m.groups())
            return r > 200 and g > 180 and b < r - 20 and b < g - 10

        card_border = (styles.get("card") or {}).get("border")
        strip_bg = (styles.get("strip") or {}).get("bg")
        body_color = (styles.get("body") or {}).get("color") or ""
        p_color = (styles.get("p") or {}).get("color") or ""
        if is_warn_gold(card_border):
            report["errors"].append(f"card border still warn-gold: {card_border}")
        if is_warn_gold(strip_bg):
            report["errors"].append(f"strip still warn-gold: {strip_bg}")
        if is_warm_beige(body_color) or is_warm_beige(p_color):
            report["errors"].append(f"plan text still warm/beige: body={body_color} p={p_color}")
        # expect cool primary-ish (#eef4ff => 238,244,255)
        import re

        m = re.match(r"rgba?\((\d+),\s*(\d+),\s*(\d+)", p_color or body_color)
        if m:
            r, g, b = map(int, m.groups())
            if b < 220 or r < 220:
                report["errors"].append(f"plan text not crisp primary white: {p_color or body_color}")

        page.screenshot(path=str(OUT / "plan_accept.png"), full_page=False)
        card = page.query_selector(".LVzXQa_card")
        if card:
            box = card.bounding_box()
            if box:
                page.screenshot(
                    path=str(OUT / "plan_accept_crop.png"),
                    clip={
                        "x": max(0, box["x"] - 20),
                        "y": max(0, box["y"] - 20),
                        "width": min(900, box["width"] + 40),
                        "height": min(500, box["height"] + 40),
                    },
                )

        report["ok"] = len(report["errors"]) == 0
        (OUT / "plan_accept.json").write_text(
            json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        print(json.dumps(report, ensure_ascii=False, indent=2))
        browser.close()
        return 0 if report["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
