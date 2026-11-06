from playwright.sync_api import sync_playwright
from pathlib import Path
import json

out = Path(r"d:/cursor编程文件/工作区1相关/工作区1/具体项目/dsh-colombia-skin/accept_out")
out.mkdir(exist_ok=True)

with sync_playwright() as p:
    b = p.chromium.launch(headless=True, channel="msedge")
    context = b.new_context(viewport={"width": 1440, "height": 900}, locale="zh-CN")
    page = context.new_page()
    page.goto("http://127.0.0.1:3080/", wait_until="networkidle")
    page.evaluate(
        """() => {
      for (const k of Object.keys(localStorage)) {
        if (k.includes('dsh-colombia') || k.includes('dsh-skin') || k.includes('colombia') || k.includes('columbina')) {
          localStorage.removeItem(k);
        }
      }
    }"""
    )
    page.reload(wait_until="networkidle")
    page.wait_for_timeout(4000)
    info = page.evaluate(
        """() => {
      const cs = getComputedStyle(document.body);
      const wp = document.querySelector('[data-dsh-colombia-wallpaper]');
      const bg = wp ? getComputedStyle(wp).backgroundImage : '';
      return {
        brand: cs.getPropertyValue('--dsw-alias-brand-primary').trim(),
        bgBase: cs.getPropertyValue('--dsw-alias-bg-base').trim(),
        lsSkin: localStorage.getItem('dsh-colombia-skin:skin'),
        artVer: localStorage.getItem('dsh-colombia-skin:art-version'),
        hasWpData: !!(localStorage.getItem('dsh-colombia-skin:wallpaper')||'').startsWith('data:image'),
        hasWpEl: !!wp,
        wpIsUrl: bg.includes('url('),
        fail: document.body.innerText.includes('Failed to load plugins'),
      };
    }"""
    )
    page.screenshot(path=str(out / "06-main-after-boot.png"), full_page=False)
    btn = page.get_by_role("button", name="设置", exact=True)
    if btn.count():
        btn.first.click()
        page.wait_for_timeout(1500)
        page.screenshot(path=str(out / "07-settings-boot.png"), full_page=False)
    (out / "boot_check.json").write_text(json.dumps(info, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(info, ensure_ascii=False, indent=2))
    b.close()
