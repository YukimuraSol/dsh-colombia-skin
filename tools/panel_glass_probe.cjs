// panel_glass_probe.cjs — READ-ONLY measurement of the subagent-dropdown glass: which node
// or pseudo-element actually paints the fill, whether backdrop-filter is live, and how the
// skin's 展开更多 card compares with the rows it must align to.
// usage:  $env:DSH_ATTACH='3080'; node tools/panel_glass_probe.cjs [cdpPort]
// Never writes to the page except opening the panel and flipping one row's data-state (restored).
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const PORT = process.env.DSH_ATTACH || "";
const CDP = Number(process.argv[2] || 9096);
const BROWSERS = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].filter((p) => fs.existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const HELPERS = "function clsOf(el) { var cn = el.className; if (cn == null) cn = ''; else if (typeof cn !== 'string') cn = String(cn.baseVal == null ? '' : cn.baseVal); return cn.trim().slice(0, 70); }" +
  " function rectOf(el) { var r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) }; }" +
  " function pseudo(el, which) { try { var c = getComputedStyle(el, which); if (!c) return null; var ct = c.content; if (!ct || ct === 'none' || ct === 'normal') return null;" +
  "  var bf = c.backdropFilter || c.webkitBackdropFilter || 'none';" +
  "  return { content: String(ct).slice(0, 20), bg: c.backgroundColor, bf: bf, opacity: c.opacity, pos: c.position, z: c.zIndex, radius: c.borderRadius, inset: c.top + ' ' + c.right + ' ' + c.bottom + ' ' + c.left };" +
  " } catch (e) { return { err: String(e) }; } }" +
  " function isClear(bg) { return !bg || bg === 'transparent' || bg.indexOf('rgba(0, 0, 0, 0)') === 0; }" +
  " function describe(el) { try { if (!el || el.nodeType !== 1) return null; var c = getComputedStyle(el); var bf = c.backdropFilter || c.webkitBackdropFilter || 'none';" +
  "  return { tag: el.tagName, cls: clsOf(el), bg: c.backgroundColor, bf: bf, opacity: c.opacity, pos: c.position, z: c.zIndex, radius: c.borderRadius, padding: c.padding," +
  "   boxShadow: String(c.boxShadow).slice(0, 80), rect: rectOf(el), before: pseudo(el, '::before'), after: pseudo(el, '::after') };" +
  " } catch (e) { return { err: String(e) }; } }" +
  " function painters(container, limit) { var out = [], all = container.querySelectorAll('*'); for (var i = 0; i < all.length && out.length < limit; i++) { var el = all[i], c = getComputedStyle(el);" +
  "  var bf = c.backdropFilter || c.webkitBackdropFilter || 'none'; var b1 = pseudo(el, '::before'), b2 = pseudo(el, '::after');" +
  "  var pP = (b1 && !isClear(b1.bg)) || (b2 && !isClear(b2.bg)) || (b1 && b1.bf && b1.bf !== 'none') || (b2 && b2.bf && b2.bf !== 'none');" +
  "  if (!isClear(c.backgroundColor) || bf !== 'none' || pP) out.push({ cls: clsOf(el), bg: c.backgroundColor, bf: bf, before: b1, after: b2 }); } return out; }";

const OPEN_JS = "(function () { if ([].slice.call(document.querySelectorAll('[role=tree]')).filter(function (n) { return n.querySelector('[role=treeitem][aria-level]'); }).length) return 'already-open'; var b = [].slice.call(document.querySelectorAll('button[aria-label]')).filter(function (n) { return (n.getAttribute('aria-label') || '').indexOf('个子智能体') >= 0; })[0]; if (!b) return 'no-trigger'; b.click(); return 'clicked'; })()";

const FIND_JS = "(function () { var roots = [].slice.call(document.querySelectorAll('[role=tree]')).filter(function (n) { return n.querySelector('[role=treeitem][aria-level]'); }); var root = roots[roots.length - 1]; if (!root) return JSON.stringify({ root: false });" +
  " var rows = [].slice.call(root.querySelectorAll('[role=treeitem][aria-level]')); var dot = rows.length ? rows[0].querySelector('[data-state]') : null;" +
  " return JSON.stringify({ root: true, rows: rows.length, level: rows.length ? rows[0].getAttribute('aria-level') : null, state: dot ? dot.getAttribute('data-state') : null, running: !!root.querySelector('[data-state=ongoing]') }); })()";

const GLASS_JS = "(function () {" + HELPERS +
  " var roots = [].slice.call(document.querySelectorAll('[role=tree]')).filter(function (n) { return n.querySelector('[role=treeitem][aria-level]'); }); var root = roots[roots.length - 1];" +
  " var menu = root.closest('[class*=ZKlsPq_menu]') || root.parentElement;" +
  " var chain = [], el = root, i = 0; while (el && i++ < 5) { chain.push(describe(el)); el = el.parentElement; }" +
  " var b = getComputedStyle(document.body);" +
  " return JSON.stringify({ chain: chain, menuPainters: painters(menu, 12)," +
  "  tokens: { dswMenu: b.getPropertyValue('--dsw-specific-menu').trim(), columbinaMenu: b.getPropertyValue('--columbina-menu').trim(), columbinaMenuSolid: b.getPropertyValue('--columbina-menu-solid').trim(), columbinaGlass: b.getPropertyValue('--columbina-glass').trim(), input: b.getPropertyValue('--dsw-specific-input-major').trim(), selectHover: b.getPropertyValue('--columbina-select-hover').trim() }," +
  "  htmlBg: describe(document.documentElement), bodyEl: describe(document.body), bodyBefore: pseudo(document.body, '::before'), bodyAfter: pseudo(document.body, '::after')," +
  "  sidebar: describe(document.querySelector('[data-pane=sidebar], [class*=sidebarCol]'))," +
  "  composer: describe(document.querySelector('[class*=uV2eYG_card]'))," +
  "  jobsTrigger: describe(document.querySelector('[class*=QsffPG_trigger]')) }); })()";

const CARD_JS = "(function () {" + HELPERS +
  " var card = document.querySelector('[data-dcs-expand-more]'); if (!card) return JSON.stringify({ card: false });" +
  " var c = getComputedStyle(card), host = card.parentElement, hc = getComputedStyle(host);" +
  " var root = [].slice.call(document.querySelectorAll('[role=tree]')).filter(function (n) { return n.querySelector('[role=treeitem][aria-level]'); }).pop();" +
  " var rows = [].slice.call(root.querySelectorAll('[role=treeitem][aria-level]')); var min = Math.min.apply(null, rows.map(function (r) { return parseInt(r.getAttribute('aria-level'), 10); }));" +
  " var top = rows.filter(function (r) { return parseInt(r.getAttribute('aria-level'), 10) === min; });" +
  " var vis = top.filter(function (r) { return r.offsetParent !== null; }); var rowBox = vis.length ? (vis[0].parentElement || vis[0]) : null;" +
  " var rc = rowBox ? getComputedStyle(rowBox) : null;" +
  " return JSON.stringify({ card: true, text: (card.innerText || '').trim()," +
  "  style: { bg: c.backgroundColor, op: c.opacity, radius: c.borderRadius, padding: c.padding, margin: c.margin, height: c.height, minHeight: c.minHeight, width: c.width, boxSizing: c.boxSizing, display: c.display, border: c.border }," +
  "  rect: rectOf(card), host: { cls: clsOf(host), rect: rectOf(host), display: hc.display, gap: hc.gap, padding: hc.padding, bg: hc.backgroundColor }," +
  "  row: rowBox ? { cls: clsOf(rowBox), rect: rectOf(rowBox), padding: rc.padding, radius: rc.borderRadius, height: rc.height, margin: rc.margin, bg: rc.backgroundColor } : null," +
  "  inner: rowBox && rowBox.firstElementChild ? { cls: clsOf(rowBox.firstElementChild), rect: rectOf(rowBox.firstElementChild) } : null }); })()";

const ROW_JS = "(function () {" + HELPERS +
  " var root = [].slice.call(document.querySelectorAll('[role=tree]')).filter(function (n) { return n.querySelector('[role=treeitem][aria-level]'); }).pop(); if (!root) return JSON.stringify({ row: false });" +
  " var rows = [].slice.call(root.querySelectorAll('[role=treeitem][aria-level]')); var min = Math.min.apply(null, rows.map(function (r) { return parseInt(r.getAttribute('aria-level'), 10); }));" +
  " var top = rows.filter(function (r) { return parseInt(r.getAttribute('aria-level'), 10) === min; }); var vis = top.filter(function (r) { return r.offsetParent !== null; });" +
  " if (!vis.length) return JSON.stringify({ row: false }); var row = vis[0], node = row.parentElement;" +
  " var btn = row.querySelector('button'); var span = row.querySelector('span');" +
  " var c = getComputedStyle(row), nc = getComputedStyle(node), menu = row.closest('[class*=ZKlsPq_menu]'), body = row.closest('[class*=ZKlsPq_menuBody]');" +
  " var mc = menu ? getComputedStyle(menu) : null, bc = body ? getComputedStyle(body) : null;" +
  " return JSON.stringify({ cls: clsOf(row), nodeCls: clsOf(node)," +
  "  row: { rect: rectOf(row), bg: c.backgroundColor, radius: c.borderRadius, padding: c.padding, margin: c.margin, display: c.display }," +
  "  node: { rect: rectOf(node), bg: nc.backgroundColor, radius: nc.borderRadius, padding: nc.padding, margin: nc.margin, display: nc.display }," +
  "  menu: menu ? { rect: rectOf(menu), padding: mc.padding, width: mc.width } : null," +
  "  body: body ? { rect: rectOf(body), padding: bc.padding, display: bc.display, width: bc.width } : null," +
  "  disclosure: btn ? { rect: rectOf(btn), cls: clsOf(btn) } : null, firstSpan: span ? { rect: rectOf(span), cls: clsOf(span) } : null }); })()";

const ROWPAINT_JS = "(function () {" + HELPERS +
  " var root = [].slice.call(document.querySelectorAll('[role=tree]')).filter(function (n) { return n.querySelector('[role=treeitem][aria-level]'); }).pop(); if (!root) return JSON.stringify({ row: false });" +
  " var rows = [].slice.call(root.querySelectorAll('[role=treeitem][aria-level]')); var min = Math.min.apply(null, rows.map(function (r) { return parseInt(r.getAttribute('aria-level'), 10); }));" +
  " var vis = rows.filter(function (r) { return parseInt(r.getAttribute('aria-level'), 10) === min && r.offsetParent !== null; }); if (!vis.length) return JSON.stringify({ row: false });" +
  " var row = vis[0], node = row.parentElement, btn = row.querySelector('button');" +
  " var ca = row.querySelector('[class*=clickarea]');" +
  " return JSON.stringify({ painters: painters(row, 8), clickarea: ca ? describe(ca) : null," +
  "  row: describe(row), node: describe(node), button: btn ? describe(btn) : null," +
  "  hoveredCount: row.querySelectorAll(':hover').length }); })()";

const ROWINV_JS = "(function () {" + HELPERS +
  " var roots = [].slice.call(document.querySelectorAll('[role=tree]')).filter(function (n) { return n.querySelector('[role=treeitem][aria-level]'); }); var root = roots[roots.length - 1]; if (!root) return JSON.stringify([]);" +
  " var all = [].slice.call(root.querySelectorAll('[role=treeitem][aria-level]'));" +
  " return JSON.stringify(all.slice(0, 14).map(function (r) {" +
  "  var ca = r.querySelector('[class*=clickarea]'); var dis = r.querySelector('button[class*=disclosure]'); var leaf = r.querySelector('[class*=disclosureSpace]');" +
  "  var slot = r.querySelector('[class*=ActivitySlot]'); var par = r.parentElement; var gp = par ? par.parentElement : null;" +
  "  var kids = [].slice.call(r.children).map(function (c) { var q = c.getBoundingClientRect(); return clsOf(c) + ':' + Math.round(q.left) + '..' + Math.round(q.right) + ' w' + Math.round(q.width); });" +
  "  return { level: r.getAttribute('aria-level'), visible: r.offsetParent !== null, aria: (r.getAttribute('aria-label') || '').slice(0, 14)," +
  "   row: { rect: rectOf(r), padding: getComputedStyle(r).padding, margin: getComputedStyle(r).margin, display: getComputedStyle(r).display }," +
  "   node: par ? { cls: clsOf(par), rect: rectOf(par), margin: getComputedStyle(par).margin, padding: getComputedStyle(par).padding } : null," +
  "   grand: gp && clsOf(gp).indexOf('children') >= 0 ? { cls: clsOf(gp), rect: rectOf(gp), padding: getComputedStyle(gp).padding, margin: getComputedStyle(gp).margin } : (gp ? { cls: clsOf(gp), rect: rectOf(gp), padding: getComputedStyle(gp).padding, margin: getComputedStyle(gp).margin } : null)," +
  "   clickarea: ca ? { rect: rectOf(ca), padding: getComputedStyle(ca).padding, margin: getComputedStyle(ca).margin, flex: getComputedStyle(ca).flex } : null," +
  "   disclosure: dis ? { tag: dis.tagName, rect: rectOf(dis), padding: getComputedStyle(dis).padding, margin: getComputedStyle(dis).margin, width: getComputedStyle(dis).width, svg: (function () { var s = dis.querySelector('svg'); return s ? rectOf(s) : null; })() } : null," +
  "   leafSpace: leaf ? { rect: rectOf(leaf), width: getComputedStyle(leaf).width, margin: getComputedStyle(leaf).margin } : null," +
  "   activitySlot: slot ? { cls: clsOf(slot), rect: rectOf(slot), width: getComputedStyle(slot).width, margin: getComputedStyle(slot).margin } : null," +
  "   kids: kids };" +
  " })); })()";

const SYNTH_JS = "(function (v) { var root = [].slice.call(document.querySelectorAll('[role=tree]')).filter(function (n) { return n.querySelector('[role=treeitem][aria-level]'); }).pop(); if (!root) return 'no-root';" +
  " var rows = [].slice.call(root.querySelectorAll('[role=treeitem][aria-level]')); var min = Math.min.apply(null, rows.map(function (r) { return parseInt(r.getAttribute('aria-level'), 10); }));" +
  " var row = rows.filter(function (r) { return parseInt(r.getAttribute('aria-level'), 10) === min; })[0]; var dot = row.querySelector('[data-state]'); var old = dot.getAttribute('data-state');" +
  " dot.setAttribute('data-state', v); return old; })";

async function main() {
  let token = "", port = PORT;
  if (/^\d+$/.test(PORT)) {
    const cfg = JSON.parse(fs.readFileSync(path.join(process.env.USERPROFILE, ".dsh", "launch-token.json"), "utf8"));
    port = cfg.port; token = cfg.token;
  } else { console.error("usage: set DSH_ATTACH to the live port"); process.exit(2); }
  const CHROME = BROWSERS[0];
  const prof = path.join(os.tmpdir(), "dsh-glassprobe-" + CDP + "-" + process.pid);
  try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 }); } catch {}
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1440,900",
    "--remote-debugging-port=" + CDP, "--user-data-dir=" + prof, "about:blank"], { stdio: "ignore", windowsHide: true });
  let ws = null;
  for (let i = 0; i < 100 && !ws; i++) {
    await sleep(200);
    try { const list = await (await fetch("http://127.0.0.1:" + CDP + "/json/list")).json(); const page = list.find((x) => x.type === "page"); if (page) ws = new WebSocket(page.webSocketDebuggerUrl); } catch {}
  }
  if (!ws) { console.error("FAIL: could not attach to headless chrome"); chrome.kill(); process.exit(2); }
  // (killChrome is defined below; the early-failure path above only needs the direct kill)
  let id = 0; const pending = new Map();
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); });
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); } };
  await new Promise((r) => (ws.onopen = r));
  for (const d of ["Page.enable", "Runtime.enable"]) await send(d);
  const evalJs = async (expr) => {
    const r = await Promise.race([send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }),
      sleep(20000).then(() => "TIMEOUT")]);
    if (r === "TIMEOUT") return "TIMEOUT";
    if (r && r.exceptionDetails) return "EXC " + JSON.stringify(r.exceptionDetails).slice(0, 300);
    return r && r.result ? r.result.value : undefined;
  };
  const mouse = (type, x, y) => send("Input.dispatchMouseEvent", { type: type, x: x, y: y, button: "none", buttons: 0 });
  const T0 = Date.now();
  const log = (...a) => console.log("[" + (Date.now() - T0) + "ms] " + a.join(" "));
  const killChrome = () => { try { spawn("taskkill", ["/PID", String(chrome.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true }); } catch (e) {} try { chrome.kill(); } catch (e) {} };
  log("attached to port " + CDP);

  let done = false;
  for (const index of [1, 2, 3, 4, 5, 6]) {
    log("session[" + index + "] navigate");
    await send("Page.navigate", { url: "http://127.0.0.1:" + port + "/?token=" + token });
    let ready = false;
    for (let i = 0; i < 40 && !ready; i++) { await sleep(500); ready = (await evalJs("document.querySelectorAll('[class*=sessionRow]').length")) > index; }
    log("session[" + index + "] rows ready=" + ready);
    await sleep(1500);
    const label = await evalJs("(function () { var rows = [].slice.call(document.querySelectorAll('[class*=sessionRow]')); var n = rows[" + index + "]; if (!n) return null; var t = (n.innerText || '').split(String.fromCharCode(10))[0].slice(0, 30); n.click(); return t; })()");
    if (label === null) continue;
    await sleep(6000);
    const opened = await evalJs(OPEN_JS);
    await sleep(1500);
    log("session[" + index + "] click=" + JSON.stringify(label) + " trigger=" + opened);
    const findRaw = await evalJs(FIND_JS);
    if (typeof findRaw !== "string" || findRaw.indexOf("EXC") === 0) { console.log("session[" + index + "] eval problem: " + findRaw); continue; }
    const find = JSON.parse(findRaw);
    if (!find.root) { console.log("session[" + index + "] " + JSON.stringify(label) + " trigger=" + opened + " -> no subagent panel"); continue; }
    console.log("=== session[" + index + "] " + JSON.stringify(label) + " trigger=" + opened + " rows=" + find.rows + " state=" + find.state + " running=" + find.running + " ===");
    const glass = JSON.parse(await evalJs(GLASS_JS));
    console.log("TOKENS " + JSON.stringify(glass.tokens));
    glass.chain.forEach((d, i) => console.log("  anc[" + i + "] " + JSON.stringify(d)));
    console.log("MENU-PAINTERS " + JSON.stringify(glass.menuPainters));
    console.log("HTML " + JSON.stringify(glass.htmlBg));
    console.log("BODY-BEFORE " + JSON.stringify(glass.bodyBefore) + " BODY-AFTER " + JSON.stringify(glass.bodyAfter));
    console.log("SIDEBAR " + JSON.stringify(glass.sidebar));
    console.log("COMPOSER " + JSON.stringify(glass.composer));
    console.log("JOBS-TRIGGER " + JSON.stringify(glass.jobsTrigger));

    // --- the 展开更多 card, and the real hover state (CDP mouse move, no click) ---
    let cardRaw = await evalJs(CARD_JS);
    const synthExpr = SYNTH_JS + "('ongoing')";
    let synthOld = null;
    if (JSON.parse(cardRaw).card === false && find.running === false) {
      synthOld = await evalJs(synthExpr);
      await sleep(1000);
      cardRaw = await evalJs(CARD_JS);
    }
    const card = JSON.parse(cardRaw);
    console.log("CARD " + JSON.stringify(card));
    if (card.card) {
      await mouse("mouseMoved", card.rect.x + 5, card.rect.y + card.rect.h / 2);
      await sleep(500);
      const hov = JSON.parse(await evalJs(CARD_JS));
      console.log("CARD-HOVER " + JSON.stringify({ style: hov.style, rect: hov.rect }));
      await mouse("mouseMoved", 10, 780);
      await sleep(300);
    }
    // which box paints a row's hover fill, and how wide is that box?
    const rowInfo = JSON.parse(await evalJs(ROW_JS));
    console.log("ROW " + JSON.stringify(rowInfo));
    if (rowInfo.row) {
      const rc = rowInfo.row.rect;
      // hover the row label area (away from the card and from the right-hand disclosure button)
      await mouse("mouseMoved", rc.x + 150, rc.y + Math.round(rc.h / 2));
      await sleep(500);
      console.log("ROW-HOVER-LABEL " + JSON.stringify(JSON.parse(await evalJs(ROW_JS))));
      console.log("ROW-HOVER-PAINTERS " + JSON.stringify(await evalJs(ROWPAINT_JS)));
      // and the right-hand disclosure button
      await mouse("mouseMoved", rc.x + rc.w - 24, rc.y + Math.round(rc.h / 2));
      await sleep(500);
      console.log("ROW-HOVER-BUTTON-BG " + JSON.stringify(await evalJs(ROWPAINT_JS)));
      await mouse("mouseMoved", 5, 780);
      await sleep(300);
    }
    // full row-part inventory (top level), then the same after expanding a parent so nested step is measurable
    console.log("ROWINV " + (await evalJs(ROWINV_JS)));
    const expandable = await evalJs("(function () { var b = document.querySelector('[class*=ZKlsPq_disclosure]:not([class*=Space])'); if (!b) return 'none'; b.click(); return 'clicked'; })()");
    await sleep(1200);
    console.log("ROWINV-AFTER-EXPAND (" + expandable + ") " + (await evalJs(ROWINV_JS)));
    if (expandable === "clicked") {
      await evalJs("(function () { var b = document.querySelector('[class*=ZKlsPq_disclosure]:not([class*=Space])'); if (b) b.click(); })()");
      await sleep(800);
    }
    if (synthOld) { await evalJs(SYNTH_JS + "(" + JSON.stringify(synthOld) + ")"); await sleep(600); }
    done = true;
    break;
  }
  if (!done) console.log("no subagent panel found in sessions 1..6");
  killChrome();
  await sleep(800);
  process.exit(0);
}
main().catch((e) => { console.error("probe crashed: " + (e && e.stack ? e.stack : e)); process.exit(2); });
