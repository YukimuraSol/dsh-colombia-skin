// row_left_trial.cjs — throwaway measurement loop for the subagent-row left edge: injects a
// candidate <style> into the LIVE page, measures the row/node/clickarea/disclosure boxes and the
// real hover fill, then removes it. Read-only apart from that temporary style element.
// usage: $env:DSH_ATTACH='3080'; node tools/row_left_trial.cjs [cdpPort]
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const PORT = process.env.DSH_ATTACH || "";
const CDP = Number(process.argv[2] || 9099);
const BROWSERS = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].filter((p) => fs.existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CANDIDATES = [
  { name: "baseline", css: "" },
  { name: "C6: menuBody>node, pad16", css: "body[data-dsh-columbina] .ZKlsPq_menuBody>.ZKlsPq_node{margin-left:0 !important}body[data-dsh-columbina] .ZKlsPq_row{padding-left:0 !important;gap:0 !important}body[data-dsh-columbina] .ZKlsPq_row>.ZKlsPq_disclosureSpace{width:0 !important;margin:0 !important}body[data-dsh-columbina] .ZKlsPq_clickarea{margin-left:0 !important;padding-left:16px !important}body[data-dsh-columbina] .ZKlsPq_row:has(>button.ZKlsPq_disclosure)>.ZKlsPq_clickarea{margin-left:-14px !important}" },
  { name: "C6b: menuBody>node, pad14", css: "body[data-dsh-columbina] .ZKlsPq_menuBody>.ZKlsPq_node{margin-left:0 !important}body[data-dsh-columbina] .ZKlsPq_row{padding-left:0 !important;gap:0 !important}body[data-dsh-columbina] .ZKlsPq_row>.ZKlsPq_disclosureSpace{width:0 !important;margin:0 !important}body[data-dsh-columbina] .ZKlsPq_clickarea{margin-left:0 !important;padding-left:14px !important}body[data-dsh-columbina] .ZKlsPq_row:has(>button.ZKlsPq_disclosure)>.ZKlsPq_clickarea{margin-left:-14px !important}" },
  { name: "C6c: both node selectors, pad16", css: "body[data-dsh-columbina] .ZKlsPq_menu>.ZKlsPq_node,.ZKlsPq_menuBody>.ZKlsPq_node{margin-left:0 !important}body[data-dsh-columbina] .ZKlsPq_row{padding-left:0 !important;gap:0 !important}body[data-dsh-columbina] .ZKlsPq_row>.ZKlsPq_disclosureSpace{width:0 !important;margin:0 !important}body[data-dsh-columbina] .ZKlsPq_clickarea{margin-left:0 !important;padding-left:16px !important}body[data-dsh-columbina] .ZKlsPq_row:has(>button.ZKlsPq_disclosure)>.ZKlsPq_clickarea{margin-left:-14px !important}" }
];

const HELPERS = "function clsOf(el) { var cn = el.className; if (cn == null) cn = ''; else if (typeof cn !== 'string') cn = String(cn.baseVal == null ? '' : cn.baseVal); return cn.trim(); }" +
  " function rectOf(el) { var r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), y: Math.round(r.top) }; }";

// rows: for every visible treeitem (any level) report the row box, its own box, and each child's box+fill
const STATE_JS = "(function () {" + HELPERS +
  " var roots = [].slice.call(document.querySelectorAll('[role=tree]')).filter(function (n) { return n.querySelector('[role=treeitem][aria-level]'); }); var root = roots[roots.length - 1]; if (!root) return JSON.stringify({ rows: [] });" +
  " var rows = [].slice.call(root.querySelectorAll('[role=treeitem][aria-level]')).filter(function (r) { return r.offsetParent !== null; });" +
  " return JSON.stringify({ rows: rows.slice(0, 8).map(function (r) {" +
  "  var cs = getComputedStyle(r), node = r.parentElement;" +
  "  var kids = [].slice.call(r.children).map(function (c) {" +
  "    var k = getComputedStyle(c); return { cls: clsOf(c), rect: rectOf(c), pad: k.padding, mar: k.margin, pos: k.position, bg: k.backgroundColor, w: k.width };" +
  "  });" +
  "  return { level: r.getAttribute('aria-level'), aria: (r.getAttribute('aria-label') || '').slice(0, 12)," +
  "   row: { rect: rectOf(r), pad: cs.padding, pos: cs.position }," +
  "   node: node ? { cls: clsOf(node), rect: rectOf(node), mar: getComputedStyle(node).margin } : null," +
  "   grand: node && node.parentElement ? { cls: clsOf(node.parentElement), rect: rectOf(node.parentElement), pad: getComputedStyle(node.parentElement).padding, mar: getComputedStyle(node.parentElement).margin } : null," +
  "   kids: kids, sub: (function () { var ca = r.querySelector('[class*=clickarea]'); if (!ca) return []; return [].slice.call(ca.children).slice(0, 3).map(function (c) { var q = rectOf(c); return clsOf(c).replace(/ZKlsPq_/g, '') + '=' + q.l + '..' + q.r; }); })() };" +
  " }) }); })()";

const SET_CSS_JS = (css) => "(function () { var s = document.getElementById('probe-trial'); if (!s) { s = document.createElement('style'); s.id = 'probe-trial'; document.head.appendChild(s); } s.textContent = " + JSON.stringify(css) + "; return 'ok'; })()";
const CLEAR_CSS_JS = "(function () { var s = document.getElementById('probe-trial'); if (s) s.remove(); return 'cleared'; })()";
const CLICK_JS = "(function () { var b = document.querySelector('button[class*=ZKlsPq_disclosure]'); if (!b) return 'no-button'; b.click(); return 'clicked:' + (b.getAttribute('aria-label') || 'x'); })()";
const EXPAND_ALL_JS = "(function () { var c = document.querySelector('[data-dcm-expand-more]'); if (!c) return 'no-card'; if ((c.innerText || '').indexOf('展开') >= 0) { c.click(); return 'expanded'; } return 'already'; })()";

async function main() {
  let token = "", port = PORT;
  if (/^\d+$/.test(PORT)) {
    const cfg = JSON.parse(fs.readFileSync(path.join(process.env.USERPROFILE, ".dsh", "launch-token.json"), "utf8"));
    port = cfg.port; token = cfg.token;
  } else { console.error("usage: set DSH_ATTACH"); process.exit(2); }
  const CHROME = BROWSERS[0];
  const prof = path.join(os.tmpdir(), "dsh-rowtrial-" + CDP + "-" + process.pid);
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
  if (!ws) { console.error("FAIL: attach"); killChrome(); process.exit(2); }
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
  const mouse = (x, y) => send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x, y: y, button: "none", buttons: 0 });

  for (const index of [1, 2, 3, 4, 5, 6]) {
    await send("Page.navigate", { url: "http://127.0.0.1:" + port + "/?token=" + token });
    let ready = false;
    for (let i = 0; i < 40 && !ready; i++) { await sleep(500); ready = (await evalJs("document.querySelectorAll('[class*=sessionRow]').length")) > index; }
    await sleep(1500);
    const label = await evalJs("(function () { var rows = [].slice.call(document.querySelectorAll('[class*=sessionRow]')); var n = rows[" + index + "]; if (!n) return null; var t = (n.innerText || '').split(String.fromCharCode(10))[0].slice(0, 24); n.click(); return t; })()");
    if (label === null) continue;
    await sleep(6000);
    await evalJs("(function () { if ([].slice.call(document.querySelectorAll('[role=tree]')).filter(function (n) { return n.querySelector('[role=treeitem][aria-level]'); }).length) return 'open'; var b = [].slice.call(document.querySelectorAll('button[aria-label]')).filter(function (n) { return (n.getAttribute('aria-label') || '').indexOf('个子智能体') >= 0; })[0]; if (b) b.click(); return 'clicked'; })()");
    await sleep(1500);
    if (!JSON.parse(await evalJs(STATE_JS)).rows.length) { console.log("session[" + index + "] " + JSON.stringify(label) + " -> no panel"); continue; }
    console.log("### panel on session[" + index + "] " + JSON.stringify(label));
    await mouse(5, 780);
    console.log("expand-all: " + (await evalJs(EXPAND_ALL_JS)));
    await sleep(800);
    // nesting: try to open a parent row so aria-level>=2 rows exist
    console.log("disclosure-click: " + (await evalJs(CLICK_JS)));
    await sleep(1200);
    const levels = JSON.parse(await evalJs(STATE_JS)).rows.map((r) => r.level);
    console.log("visible levels = " + JSON.stringify(levels));

    for (const cand of CANDIDATES) {
      await evalJs(SET_CSS_JS(cand.css));
      await sleep(400);
      const st = JSON.parse(await evalJs(STATE_JS));
      console.log("--- candidate " + cand.name);
      for (const r of st.rows) {
        const k = r.kids.map((x) => x.cls.replace(/ZKlsPq_/g, "") + "=" + x.rect.l + ".." + x.rect.r + " w" + x.rect.w + (x.bg && x.bg.indexOf("0, 0, 0, 0") < 0 ? "[" + x.bg + "]" : ""));
        console.log("   L" + r.level + " row=" + r.row.rect.l + ".." + r.row.rect.r + " pad=" + r.row.pad + " node=" + (r.node ? r.node.rect.l + ".." + r.node.rect.r + " m=" + r.node.mar : "-")
          + " grand=" + (r.grand ? r.grand.cls.replace(/ZKlsPq_/g, "") + " " + r.grand.rect.l + ".." + r.grand.rect.r + " pad=" + r.grand.pad + " m=" + r.grand.mar : "-"));
        console.log("        " + k.join(" | "));
        console.log("        sub: " + r.sub.join(" | "));
      }
      // hover fill of the first row
      if (st.rows[0]) {
        const rr = st.rows[0].row.rect;
        await mouse(rr.l + 40, rr.y + 24);
        await sleep(450);
        const h = JSON.parse(await evalJs(STATE_JS));
        if (h.rows[0]) {
          const fill = h.rows[0].kids.filter((x) => x.bg && x.bg.indexOf("0, 0, 0, 0") < 0);
          console.log("   hover-fill: " + (fill.length ? fill.map((x) => x.cls.replace(/ZKlsPq_/g, "") + "=" + x.rect.l + ".." + x.rect.r + " " + x.bg).join(" | ") : "none"));
        }
        await mouse(5, 780);
        await sleep(250);
      }
    }
    await evalJs(CLEAR_CSS_JS);
    killChrome();
    await sleep(700);
    process.exit(0);
  }
  console.log("no panel found");
  killChrome();
  await sleep(700);
  process.exit(2);
}
main().catch((e) => { console.error("trial crashed: " + (e && e.stack ? e.stack : e)); process.exit(2); });
