// panel_shot.cjs — screenshots of the session-header subagent dropdown on the live 3080 page:
// collapsed/expanded x cursor-away/hover, plus an alpha trial so the skin's menu glass can be
// judged by eye instead of guessed. Read-only apart from opening the panel / a synthesized
// running flag (always restored) / a temporary inline --dsw-specific-menu override (removed).
//
// usage: $env:DSH_ATTACH='3080'; $env:SHOT_PREFIX='panel'; node tools/panel_shot.cjs [cdpPort]
//        $env:TRY_MENU_ALPHA='0.86,0.72,0.62,0.52' node tools/panel_shot.cjs   (trial crops only)
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const PORT = process.env.DSH_ATTACH || "";
const CDP = Number(process.argv[2] || 9098);
const OUT = path.join(__dirname, "..", "accept_out");
const PREFIX = process.env.SHOT_PREFIX || "panel";
const ALPHAS = (process.env.TRY_MENU_ALPHA || "").split(",").map((s) => s.trim()).filter(Boolean);
// TRY_CARD_HEIGHT=28,30 -> same frame, only the 展开更多 card height overridden (user picks one)
const HEIGHTS = (process.env.TRY_CARD_HEIGHT || "").split(",").map((s) => s.trim()).filter(Boolean);
const SET_H_JS = (h) => "(function () { var s = document.getElementById('probe-h-trial'); if (!s) { s = document.createElement('style'); s.id = 'probe-h-trial'; document.head.appendChild(s); }" +
  " s.textContent = '.dcm-expand-more{height:" + h + "px !important;min-height:" + h + "px !important;}';" +
  " var c = document.querySelector('[data-dcm-expand-more]'); return c ? String(Math.round(c.getBoundingClientRect().height)) : 'no-card'; })()";
const CLEAR_H_JS = "(function () { var s = document.getElementById('probe-h-trial'); if (s) s.remove(); var c = document.querySelector('[data-dcm-expand-more]'); return c ? String(Math.round(c.getBoundingClientRect().height)) : 'no-card'; })()";
const BROWSERS = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].filter((p) => fs.existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const OPEN_JS = "(function () { if ([].slice.call(document.querySelectorAll('[role=tree]')).filter(function (n) { return n.querySelector('[role=treeitem][aria-level]'); }).length) return 'already-open'; var b = [].slice.call(document.querySelectorAll('button[aria-label]')).filter(function (n) { return (n.getAttribute('aria-label') || '').indexOf('个子智能体') >= 0; })[0]; if (!b) return 'no-trigger'; b.click(); return 'clicked'; })()";
const RECT_JS = "(function () { var m = document.querySelector('[class*=ZKlsPq_menu]'); if (!m) return JSON.stringify({ ok: false }); var r = m.getBoundingClientRect(); return JSON.stringify({ ok: true, x: r.x, y: r.y, w: r.width, h: r.height, card: !!document.querySelector('[data-dcm-expand-more]'), text: (document.querySelector('.dcm-expand-more-text') || {}).textContent || null }); })()";
const SYNTH_JS = "(function (v) { var root = [].slice.call(document.querySelectorAll('[role=tree]')).filter(function (n) { return n.querySelector('[role=treeitem][aria-level]'); }).pop(); if (!root) return 'no-root'; var rows = [].slice.call(root.querySelectorAll('[role=treeitem][aria-level]')); var min = Math.min.apply(null, rows.map(function (r) { return parseInt(r.getAttribute('aria-level'), 10); })); var row = rows.filter(function (r) { return parseInt(r.getAttribute('aria-level'), 10) === min; })[0]; var dot = row.querySelector('[data-state]'); var old = dot.getAttribute('data-state'); dot.setAttribute('data-state', v); return old; })";
const SET_ALPHA_JS = (a) => "(function () { document.body.style.setProperty('--columbina-menu', 'rgba(14,22,42," + a + ")', 'important'); return getComputedStyle(document.body).getPropertyValue('--dsw-specific-menu').trim(); })()";
const CLEAR_ALPHA_JS = "(function () { document.body.style.removeProperty('--columbina-menu'); return getComputedStyle(document.body).getPropertyValue('--dsw-specific-menu').trim(); })()";
const CARD_CENTER_JS = "(function () { var c = document.querySelector('[data-dcm-expand-more]'); if (!c) return null; var r = c.getBoundingClientRect(); return JSON.stringify({ x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }); })()";

async function main() {
  let token = "", port = PORT;
  if (/^\d+$/.test(PORT)) {
    const cfg = JSON.parse(fs.readFileSync(path.join(process.env.USERPROFILE, ".dsh", "launch-token.json"), "utf8"));
    port = cfg.port; token = cfg.token;
  } else { console.error("usage: set DSH_ATTACH to the live port"); process.exit(2); }
  fs.mkdirSync(OUT, { recursive: true });
  const CHROME = BROWSERS[0];
  const prof = path.join(os.tmpdir(), "dsh-panelshot-" + CDP + "-" + process.pid);
  try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 }); } catch {}
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1440,900",
    "--remote-debugging-port=" + CDP, "--user-data-dir=" + prof, "about:blank"], { stdio: "ignore", windowsHide: true });
  const killChrome = () => { try { spawn("taskkill", ["/PID", String(chrome.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true }); } catch (e) {} try { chrome.kill(); } catch (e) {} };
  let ws = null;
  for (let i = 0; i < 100 && !ws; i++) {
    await sleep(200);
    try { const list = await (await fetch("http://127.0.0.1:" + CDP + "/json/list")).json(); const page = list.find((x) => x.type === "page"); if (page) ws = new WebSocket(page.webSocketDebuggerUrl); } catch {}
  }
  if (!ws) { console.error("FAIL: could not attach"); killChrome(); process.exit(2); }
  let id = 0; const pending = new Map();
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); });
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); } };
  await new Promise((r) => (ws.onopen = r));
  for (const d of ["Page.enable", "Runtime.enable"]) await send(d);
  const evalJs = async (expr) => {
    const r = await Promise.race([send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }), sleep(20000).then(() => "TIMEOUT")]);
    if (r === "TIMEOUT") return "TIMEOUT";
    if (r && r.exceptionDetails) return "EXC " + JSON.stringify(r.exceptionDetails).slice(0, 200);
    return r && r.result ? r.result.value : undefined;
  };
  const mouse = (type, x, y) => send("Input.dispatchMouseEvent", { type: type, x: x, y: y, button: "none", buttons: 0 });
  const shot = async (name, clip) => {
    const params = { format: "png" };
    if (clip) params.clip = { x: clip.x, y: clip.y, width: clip.w, height: clip.h, scale: 1 };
    const r = await send("Page.captureScreenshot", params);
    if (!r || !r.data) { console.log("SHOT-FAIL " + name + " " + JSON.stringify(r).slice(0, 120)); return; }
    const file = path.join(OUT, name + ".png");
    fs.writeFileSync(file, Buffer.from(r.data, "base64"));
    console.log("SHOT " + file + " " + fs.statSync(file).size + "B");
  };
  const around = (r, pad) => ({ x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), w: r.w + pad * 2, h: r.h + pad * 2 });

  let ok = false;
  for (const index of [1, 2, 3, 4, 5, 6]) {
    await send("Page.navigate", { url: "http://127.0.0.1:" + port + "/?token=" + token });
    let ready = false;
    for (let i = 0; i < 40 && !ready; i++) { await sleep(500); ready = (await evalJs("document.querySelectorAll('[class*=sessionRow]').length")) > index; }
    await sleep(1500);
    const label = await evalJs("(function () { var rows = [].slice.call(document.querySelectorAll('[class*=sessionRow]')); var n = rows[" + index + "]; if (!n) return null; var t = (n.innerText || '').split(String.fromCharCode(10))[0].slice(0, 30); n.click(); return t; })()");
    if (label === null) continue;
    await sleep(6000);
    await evalJs(OPEN_JS);
    await sleep(1500);
    let rect = JSON.parse(await evalJs(RECT_JS));
    if (!rect.ok) { console.log("session[" + index + "] " + JSON.stringify(label) + " -> no panel"); continue; }
    let synthOld = null;
    if (!rect.card) { synthOld = await evalJs(SYNTH_JS + "('ongoing')"); await sleep(1200); rect = JSON.parse(await evalJs(RECT_JS)); }
    if (!rect.card) { console.log("session[" + index + "] " + JSON.stringify(label) + " -> panel but no card"); continue; }
    console.log("panel on session[" + index + "] " + JSON.stringify(label) + " rect=" + JSON.stringify(rect));
    await mouse("mouseMoved", 5, 780);   // cursor away from the panel
    await sleep(400);

    if (ALPHAS.length) {
      for (const a of ALPHAS) {
        console.log("alpha " + a + " -> " + (await evalJs(SET_ALPHA_JS(a))));
        await sleep(350);
        await shot("alpha-menu-" + a, around(rect, 30));
      }
      console.log("alpha cleared -> " + (await evalJs(CLEAR_ALPHA_JS)));
      await sleep(350);
      ok = true;
      break;
    }

    if (HEIGHTS.length) {
      // 28 vs 30 in the same frame: the only difference is the card height override
      for (const h of HEIGHTS) {
        console.log("card height " + h + "px -> measured " + (await evalJs(SET_H_JS(h))));
        await sleep(350);
        await mouse("mouseMoved", 5, 780);
        await sleep(300);
        await shot(PREFIX + "-h" + h + "-collapsed-nohover", around(rect, 24));
        const cc = JSON.parse(await evalJs(CARD_CENTER_JS) || "null");
        if (cc) {
          await mouse("mouseMoved", cc.x, cc.y);
          await sleep(450);
          await shot(PREFIX + "-h" + h + "-collapsed-hover", around(rect, 24));
          await mouse("mouseMoved", 5, 780);
          await sleep(300);
        }
      }
      console.log("card height override cleared -> " + (await evalJs(CLEAR_H_JS)));
      ok = true;
      break;
    }

    await shot(PREFIX + "-collapsed-nohover", around(rect, 24));
    await shot(PREFIX + "-collapsed-full", null);
    const c = JSON.parse(await evalJs(CARD_CENTER_JS) || "null");
    if (c) {
      await mouse("mouseMoved", c.x, c.y);
      await sleep(450);
      await shot(PREFIX + "-collapsed-hover", around(rect, 24));
      await evalJs("(function () { var el = document.querySelector('[data-dcm-expand-more]'); if (el) el.click(); })()");
      await sleep(600);
      const rect2 = JSON.parse(await evalJs(RECT_JS));
      if (rect2.card && rect2.text === "收起") {
        await shot(PREFIX + "-expanded-hover", around(rect2, 24));
        await mouse("mouseMoved", 5, 780);
        await sleep(450);
        await shot(PREFIX + "-expanded-nohover", around(rect2, 24));
        await shot(PREFIX + "-rowleft", { x: Math.max(0, rect2.x - 8), y: rect2.y, w: 190, h: Math.min(rect2.h, 260) });
        console.log("state: expanded=" + JSON.stringify(rect2));
      } else { console.log("expand click did not take: " + JSON.stringify(rect2)); }
    }
    if (synthOld) { await evalJs(SYNTH_JS + "(" + JSON.stringify(synthOld) + ")"); await sleep(500); }
    await mouse("mouseMoved", 5, 780);
    ok = true;
    break;
  }
  if (!ok) console.log("no panel with a card found in sessions 1..6");
  killChrome();
  await sleep(800);
  process.exit(ok ? 0 : 2);
}
main().catch((e) => { console.error("shot crashed: " + (e && e.stack ? e.stack : e)); process.exit(2); });
