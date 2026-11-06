# ponytail: headless accept — no GUI window; screenshots to accept_out/
"""Headless acceptance for dsh-colombia-skin against local dsh web.

Does not steal focus (Edge/Chrome headless). Writes JSON + PNGs under accept_out/.
"""
from __future__ import annotations

import json
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
# When copied to %TEMP% for MCP runs, still write under the workspace plugin.
if ROOT.name != "dsh-colombia-skin" or not (ROOT / "lib" / "client.js").exists():
    ROOT = Path(r"d:/cursor编程文件/工作区1相关/工作区1/具体项目/dsh-colombia-skin")
OUT = ROOT / "accept_out"
BASE = "http://127.0.0.1:3080"


def main() -> int:
    OUT.mkdir(exist_ok=True)
    report: dict = {"ok": False, "steps": [], "errors": []}

    with sync_playwright() as p:
        browser = None
        last_err = None
        for channel in ("msedge", "chrome", None):
            try:
                kwargs = {"headless": True}
                if channel:
                    kwargs["channel"] = channel
                browser = p.chromium.launch(**kwargs)
                report["steps"].append({"name": "browser_launch", "channel": channel or "bundled"})
                break
            except Exception as e:
                last_err = e
        if browser is None:
            report["errors"].append(f"browser launch failed: {last_err}")
            (OUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
            print(json.dumps(report, ensure_ascii=False, indent=2))
            return 1

        context = browser.new_context(viewport={"width": 1440, "height": 900}, locale="zh-CN")
        page = context.new_page()
        page.set_default_timeout(45000)

        try:
            resp = page.request.get(f"{BASE}/plugins/dsh-colombia-skin/client.js")
            body = resp.text()
            report["steps"].append(
                {
                    "name": "plugin_bundle",
                    "status": resp.status,
                    "has_moon": "columbina-moon" in body,
                    "has_preset_data": "data:image/jpeg;base64," in body,
                    "bytes": len(body),
                }
            )
            if resp.status != 200 or "columbina-moon" not in body:
                report["errors"].append("plugin client.js missing or incomplete")
                raise RuntimeError("plugin bundle check failed")

            page.goto(BASE, wait_until="networkidle")
            page.wait_for_timeout(3000)
            page.screenshot(path=str(OUT / "01-home.png"), full_page=False)
            home_text = page.inner_text("body")
            load_fail = "Failed to load plugins" in home_text or "failed to import loader" in home_text
            report["steps"].append(
                {
                    "name": "home",
                    "title": page.title(),
                    "url": page.url,
                    "load_fail": load_fail,
                    "body_snip": home_text[:300],
                }
            )
            if load_fail:
                report["errors"].append("plugin failed to load at runtime")
                raise RuntimeError("plugin runtime load failed")

            # Open settings (sidebar button text is exactly 设置)
            opened = False
            settings_btn = page.get_by_role("button", name="设置", exact=True)
            if settings_btn.count():
                settings_btn.first.click()
                opened = True
            else:
                alt = page.locator("button", has_text="设置")
                if alt.count():
                    alt.first.click()
                    opened = True
            page.wait_for_timeout(2000)
            page.screenshot(path=str(OUT / "02-after-settings-click.png"), full_page=False)
            report["steps"].append({"name": "settings_click", "opened": opened})

            # Settings may open a panel; scroll and wait for our rows
            for _ in range(8):
                content = page.content()
                if "哥伦比娅皮肤" in content or "月之少女" in content:
                    break
                page.mouse.wheel(0, 600)
                page.wait_for_timeout(400)

            content = page.content()
            markers = {
                "zh_title": "哥伦比娅皮肤" in content,
                "moon_zh": "月之少女" in content,
                "damselette_zh": "少女·执行官" in content,
                "frost_zh": "霜月之夜" in content,
                "presets": "氛围预设" in content or "月夜主视觉" in content,
            }
            report["steps"].append({"name": "dom_markers", **markers})
            page.screenshot(path=str(OUT / "03-settings.png"), full_page=True)

            applied = False
            for name in ["月之少女", "Moon Maiden"]:
                card = page.get_by_role("button", name=name)
                if card.count():
                    card.first.scroll_into_view_if_needed()
                    card.first.click()
                    applied = True
                    page.wait_for_timeout(1000)
                    break
            report["steps"].append({"name": "apply_moon", "applied": applied})

            vars_dump = page.evaluate(
                """() => {
                  const cs = getComputedStyle(document.body);
                  const inline = document.body.getAttribute('style') || '';
                  return {
                    brand: cs.getPropertyValue('--dsw-alias-brand-primary').trim(),
                    bg: cs.getPropertyValue('--dsw-alias-bg-base').trim(),
                    darkAttr: document.body.getAttribute('data-ds-dark-theme'),
                    inlineHasBlue: inline.includes('9ec5ff') || inline.includes('158, 197, 255'),
                    lsSkin: localStorage.getItem('dsh-colombia-skin:skin'),
                  };
                }"""
            )
            report["steps"].append({"name": "theme_vars", **vars_dump})
            page.screenshot(path=str(OUT / "04-after-skin.png"), full_page=False)

            preset_clicked = False
            for name in ["月夜主视觉", "Moon hero"]:
                btn = page.get_by_role("button", name=name)
                if btn.count() and btn.first.is_enabled():
                    btn.first.scroll_into_view_if_needed()
                    btn.first.click()
                    preset_clicked = True
                    page.wait_for_timeout(1000)
                    break
            wallpaper = page.evaluate(
                """() => ({
                  ls: !!(localStorage.getItem('dsh-colombia-skin:wallpaper') || '').startsWith('data:image'),
                  backdrop: !!document.querySelector('div[style*=\"z-index: -1\"]'),
                })"""
            )
            report["steps"].append(
                {"name": "wallpaper_preset", "clicked": preset_clicked, **wallpaper}
            )
            page.screenshot(path=str(OUT / "05-wallpaper.png"), full_page=False)

            brand = (vars_dump.get("brand") or "").lower()
            brand_ok = (
                "9ec5ff" in brand
                or "158, 197, 255" in brand
                or vars_dump.get("inlineHasBlue")
                or (vars_dump.get("lsSkin") == "columbina-moon")
            )
            ui_ok = any(markers.values())
            report["ok"] = bool(ui_ok and (applied or brand_ok or wallpaper.get("ls")))
            if not ui_ok:
                report["ok"] = False
                report["errors"].append("Columbina skin rows not found in settings DOM")
            elif not applied and not wallpaper.get("ls"):
                report["ok"] = False
                report["errors"].append("Could not apply moon skin or wallpaper preset")

        except Exception as e:
            report["errors"].append(str(e))
            try:
                page.screenshot(path=str(OUT / "error.png"), full_page=False)
            except Exception:
                pass
        finally:
            browser.close()

    (OUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if report.get("ok") else 1


if __name__ == "__main__":
    time.sleep(0.2)
    raise SystemExit(main())
