// docktab_probe.cjs — regression check for the dockkit right-panel tab bar on a LIVE instance.
//
// The ACTIVE tab must paint the skin's translucent "selected" tint (--columbina-select) instead of
// the native opaque neutral grey (--dsw-alias-markdown-tag == #2c2c2e), and that tint must be denser
// than the hover tier the same strip uses (--columbina-select-hover). The probe therefore:
//   1. reads the active tab's computed background (the shipped value);
//   2. neutralises the skin's rule in-page and re-reads it, which is exactly the pre-fix pixel
//      (native token) — an A/B on one page, so "the rule is what paints it" is proven, not assumed;
//   3. hovers the tab in that neutralised state to read the hover tier the strip really paints;
//   4. samples the crop's own pixels, so the report can say the tab and the surrounding frost are
//      the same blue family rather than only quoting computed style.
//
// Why a LIVE instance: a spawned instance resolves the skin from D:\dsh-fallback\plugins, not this
// repo (same reason chrome_token_probe.cjs has attach mode).
//
// usage: $env:DSH_ATTACH='4000'; $env:DSH_TOKEN='<token>'; node tools/docktab_probe.cjs [cdpPort]
//        DSH_TOKEN may be omitted when the port matches ~/.dsh/launch-token.json (e.g. 3080).
// exit 0 = PASS, 1 = FAIL, 2 = cannot verify (no dockkit tab bar on the page)
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const PORT = process.env.DSH_ATTACH || "";
const CDP = Number(process.argv[2] || 9096);
const OUT = path.join(__dirname, "..", "accept_out");
const SHOT = process.env.SHOT_NAME || ("after-docktab-" + new Date().toISOString().slice(0, 10).replace(/-/g, ""));
const BROWSERS = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].filter((p) => fs.existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (v) => String(v).replace(/\s/g, "");
const TABSEL = "[data-dockkit-tab][aria-selected=\"true\"]";
const BG_JS = "getComputedStyle(document.querySelector('" + TABSEL + "')).backgroundColor";

// Geometry + the colours this pass is about, for every dockkit tab on the page.
const TABS_JS = "(() => { const tabs = [...document.querySelectorAll('[data-dockkit-tab]')];" +
  " return JSON.stringify(tabs.map((t) => { const cs = getComputedStyle(t); const r = t.getBoundingClientRect();" +
  " return { id: t.getAttribute('data-dockkit-tab'), role: t.getAttribute('role'), selected: t.getAttribute('aria-selected')," +
  " cls: t.className, text: (t.textContent || '').trim().slice(0, 10), bg: cs.backgroundColor, color: cs.color," +
  " top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width), x: Math.round(r.left) }; })); })()";
const OPEN_PANEL_JS = "(() => { const b = [...document.querySelectorAll('button[aria-label]')]" +
  ".filter((n) => /打开右侧边栏|open right/i.test(n.getAttribute('aria-label')))[0]; if (!b) return 'already-open'; b.click(); return 'clicked'; })()";
// A/B control: cut the skin's own rule out of its stylesheet, so the NATIVE rules apply again — the
// page as it looked before the fix. An !important override of my own would pin :hover too, hence the cut.
const STRIP_JS = "(function () { var w = window.__dcsDocktab = window.__dcsDocktab || {};" +
  " for (var i = 0; i < document.styleSheets.length; i++) { var s = document.styleSheets[i].ownerNode;" +
  " if (!s || typeof s.textContent !== 'string') continue; var t = s.textContent;" +
  " var k = t.indexOf('body[data-dsh-columbina] " + TABSEL + "'); if (k < 0) continue;" +
  " var end = t.indexOf('}', k); w.node = s; w.text = t; w.from = k; w.to = end + 1;" +
  " s.textContent = t.slice(0, k) + t.slice(end + 1); return 'stripped'; } return 'not-found'; })()";
const RESTORE_JS = "(function () { var w = window.__dcsDocktab; if (!w) return 'no-strip';" +
  " w.node.textContent = w.text; return " + BG_JS + "; })()";

async function main() {
  let token = process.env.DSH_TOKEN || "", port = Number(PORT);
  if (!port || !/^\d+$/.test(String(port))) { console.error("usage: set DSH_ATTACH to the live port"); process.exit(2); }
  if (!token) {
    const cfg = JSON.parse(fs.readFileSync(path.join(process.env.USERPROFILE, ".dsh", "launch-token.json"), "utf8"));
    if (Number(cfg.port) !== port) { console.error("no token for port " + port + " (launch-token.json holds " + cfg.port + "); pass DSH_TOKEN"); process.exit(2); }
    token = cfg.token;
  }
  fs.mkdirSync(OUT, { recursive: true });
  const prof = path.join(os.tmpdir(), "dsh-docktab-" + CDP + "-" + process.pid);
  try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 }); } catch {}
  const chrome = spawn(BROWSERS[0], ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1600,1000",
    "--remote-debugging-port=" + CDP, "--user-data-dir=" + prof, "about:blank"], { stdio: "ignore", windowsHide: true });
  const killChrome = () => { try { spawn("taskkill", ["/PID", String(chrome.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true }); } catch (e) {} try { chrome.kill(); } catch (e) {} };
  let ws = null;
  for (let i = 0; i < 100 && !ws; i++) {
    await sleep(200);
    try { const list = await (await fetch("http://127.0.0.1:" + CDP + "/json/list")).json(); const page = list.find((x) => x.type === "page"); if (page) ws = new WebSocket(page.webSocketDebuggerUrl); } catch {}
  }
  if (!ws) { console.error("FAIL: could not attach to headless chrome"); killChrome(); process.exit(2); }
  let id = 0; const pending = new Map();
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); });
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); } };
  await new Promise((r) => (ws.onopen = r));
  for (const d of ["Page.enable", "Runtime.enable"]) await send(d);
  const evalJs = async (expr) => {
    const r = await Promise.race([send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }), sleep(25000).then(() => "TIMEOUT")]);
    if (r === "TIMEOUT") return "TIMEOUT";
    if (r && r.exceptionDetails) return "EXC " + String((r.exceptionDetails.exception || {}).description || JSON.stringify(r.exceptionDetails)).slice(0, 200);
    return r && r.result ? r.result.value : undefined;
  };
  const shotB64 = async (clip) => {
    const params = { format: "png" };
    if (clip) params.clip = { x: clip.x, y: clip.y, width: clip.w, height: clip.h, scale: 1 };
    const r = await send("Page.captureScreenshot", params);
    return r && r.data ? r.data : null;
  };
  const hover = async (x, y) => { await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x, y: y, button: "none", buttons: 0 }); await sleep(700); };

  await send("Page.navigate", { url: "http://127.0.0.1:" + port + "/?token=" + token });
  let ready = false;
  for (let i = 0; i < 60 && !ready; i++) { await sleep(500); ready = (await evalJs("document.querySelector('[data-composer-input]') !== null")) === true; }
  if (!ready) { console.error("FAIL: composer never appeared"); killChrome(); process.exit(2); }
  // Open a session so the dock pane shows a real tab strip, not just the empty-state guide tab.
  await evalJs("(function () { var r = document.querySelectorAll('[class*=sessionRow]')[0]; if (r) { r.click(); return 'opened'; } return 'none'; })()");
  await sleep(5000);
  await evalJs(OPEN_PANEL_JS);
  await sleep(2500);

  const skin = await evalJs("document.body.getAttribute('data-dsh-columbina')");
  const sel = norm(await evalJs("getComputedStyle(document.body).getPropertyValue('--columbina-select').trim()"));
  const hovTok = norm(await evalJs("getComputedStyle(document.body).getPropertyValue('--columbina-select-hover').trim()"));
  console.log("skin=" + skin + "  --columbina-select=" + sel + "  --columbina-select-hover=" + hovTok);
  let tabs = JSON.parse(await evalJs(TABS_JS));
  console.log("tabs " + JSON.stringify(tabs));
  // The guide ("开始") tab is _tabQuiet_ and natively transparent, so it cannot A/B the grey it never
  // painted. A session's own tab (文件/终端) is the surface the report is about: add a terminal so the
  // strip holds a real tab, then activate it.
  const quiet = (t) => /_tabQuiet_/.test(t.cls || "");
  if (!tabs.some((t) => t.role === "tab" && t.selected === "true" && !quiet(t))) {
    const added = await evalJs("(() => { const b = [...document.querySelectorAll('button[aria-label]')]" +
      ".filter((n) => /新建终端|new terminal/i.test(n.getAttribute('aria-label')))[0]; if (!b) return 'no-button'; b.click(); return 'clicked'; })()");
    console.log("add real tab: " + added);
    await sleep(5000);
    tabs = JSON.parse(await evalJs(TABS_JS));
    console.log("tabs " + JSON.stringify(tabs));
    const target = tabs.filter((t) => t.role === "tab" && !quiet(t))[0];
    if (target) { await evalJs("(function () { var t = [...document.querySelectorAll('[data-dockkit-tab]')].filter((n) => n.getAttribute('data-dockkit-tab') === '" + target.id + "')[0]; if (t) t.click(); return true; })()"); await sleep(2500); tabs = JSON.parse(await evalJs(TABS_JS)); console.log("tabs " + JSON.stringify(tabs)); }
  }
  const tab = tabs.filter((t) => t.role === "tab" && t.selected === "true" && !quiet(t))[0] || tabs.filter((t) => t.role === "tab" && t.selected === "true")[0] || tabs[0];
  if (!tab) { console.error("CANNOT VERIFY: no [data-dockkit-tab] on the page"); killChrome(); process.exit(2); }
  const cx = tab.x + Math.round(tab.w / 2), cy = tab.top + Math.round(tab.h / 2);
  await hover(20, 400);   // start with the cursor away from the strip

  const after = norm(tab.bg);
  const hoverTierTok = norm(await evalJs("getComputedStyle(document.querySelector('" + TABSEL + "')).getPropertyValue('--dsw-alias-interactive-bg-hover').trim()"));
  const pinnedHover = await (async () => { await hover(cx, cy); return norm(await evalJs(BG_JS)); })();
  await hover(20, 400);
  const stripped = await evalJs(STRIP_JS);                            // skin rule cut out == pre-fix ruleset
  const native = norm(await evalJs(BG_JS));
  await hover(cx, cy);
  const hoverPaint = norm(await evalJs(BG_JS));                       // the tier the same strip paints on hover
  await hover(20, 400);
  const restored = norm(await evalJs(RESTORE_JS));
  if (stripped !== "stripped") console.error("note: A/B strip returned " + stripped);
  console.log("active tab bg:  shipped=" + after + "   pre-fix(native token)=" + native + "   restored=" + restored);
  console.log("hover tier:     --dsw-alias-interactive-bg-hover=" + hoverTierTok + "   painted on hover (pre-fix A/B)=" + hoverPaint);
  console.log("note: with the fix live the active tab is pinned by !important, so hovering it stays " + pinnedHover + " (the native :hover tier shows on inactive tabs)");

  const clip = { x: Math.max(0, tab.x - 110), y: Math.max(0, tab.top - 8), w: tab.w + 220, h: tab.h + 16 };
  const b64 = await shotB64(clip);
  if (!b64) { console.error("FAIL: screenshot failed"); killChrome(); process.exit(1); }
  const file = path.join(OUT, SHOT + ".png");
  fs.writeFileSync(file, Buffer.from(b64, "base64"));
  console.log("SHOT " + file + " " + fs.statSync(file).size + "B  clip=" + JSON.stringify(clip));
  const full = await shotB64(null);
  if (full) fs.writeFileSync(path.join(OUT, SHOT + "-full.png"), Buffer.from(full, "base64"));

  const sampleJs = "(async () => { try {" +
    " const img = new Image(); img.src = 'data:image/png;base64," + b64 + "'; await img.decode();" +
    " const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;" +
    " const g = c.getContext('2d'); g.drawImage(img, 0, 0);" +
    " const px = (x, y) => { const d = g.getImageData(x, y, 1, 1).data;" +
    " return '#' + [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('') + ' a' + (d[3] / 255).toFixed(2); };" +
    " const mx = 110 + Math.round(" + tab.w + " / 2), my = 8 + Math.round(" + tab.h + " / 2);" +
    " const X0 = 110, W = " + tab.w + ";" +
    " return JSON.stringify({ size: [img.width, img.height]," +
    " frostLeft: px(30, my), frostRight: px(X0 + W + 60, my), aboveStrip: px(mx, 1)," +
    " tabTop: px(mx, 11), tabLeftPad: px(X0 + 4, my), tabInner: px(X0 + 20, my), tabRightPad: px(X0 + W - 4, my) });" +
    " } catch (e) { return JSON.stringify({ error: String(e && e.message || e) }); } })()";
  const raw = await evalJs(sampleJs);
  console.log("PNG samples " + raw);
  const samples = raw && String(raw).charAt(0) === "{" ? JSON.parse(raw) : null;

  const alpha = (v) => { const m = String(v).match(/rgba\([^)]*,\s*([\d.]+)\)/); return m ? Number(m[1]) : 1; };
  const fails = [];
  if (after !== sel) fails.push("active tab bg " + after + " != --columbina-select " + sel + " (rule did not win)");
  if (after === "rgb(44,44,46)") fails.push("active tab still paints the native opaque grey");
  if (native !== "rgb(44,44,46)") fails.push("A/B control did not reproduce the native grey (got " + native + ")");
  if (stripped !== "stripped") fails.push("A/B control could not cut the skin rule out (got " + stripped + ")");
  if (hoverTierTok !== hovTok) fails.push("hover tier token " + hoverTierTok + " != --columbina-select-hover " + hovTok);
  if (hoverPaint !== hovTok) fails.push("painted hover tier " + hoverPaint + " != --columbina-select-hover " + hovTok);
  if (!(alpha(after) > alpha(hoverTierTok))) fails.push("active alpha " + alpha(after) + " is not denser than hover alpha " + alpha(hoverTierTok));
  if (restored !== sel) fails.push("removing the A/B control did not restore " + sel + " (got " + restored + ")");
  killChrome();
  if (fails.length) { for (const f of fails) console.error("FAIL: " + f); process.exit(1); }
  console.log("PASS: active dockkit tab paints " + after + ", denser than the strip's hover tier " + hoverPaint + " (pre-fix paint was " + native + ")");
}
main().catch((e) => { console.error("FAIL " + (e && e.stack || e)); process.exit(1); });
