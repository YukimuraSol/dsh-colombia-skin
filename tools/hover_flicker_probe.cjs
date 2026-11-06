// Hover-flicker probe for the dsh-colombia-skin composer controls.
//
// Symptom under test: hovering the composer's 指令 / 添加附件 / 上下文已用 buttons
// makes UI "severely flicker".
//
// How it measures: park the mouse on the button's center and sample, every 60ms for
// ~3s, (a) what element is under the cursor and (b) how many tooltip-ish nodes exist.
// A stable hover keeps (a) constant; a tooltip/cursor feedback loop flips (a) between
// the button and the tooltip and mounts/unmounts the tooltip repeatedly.
//
// usage: node tools/hover_flicker_probe.cjs [port] [--no-backdrop] [--button=N]
//   --no-backdrop  inject CSS that drops the skin's backdrop-filter (causation test)
//   --button=N     0=指令 1=添加附件 2=上下文已用
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const args = process.argv.slice(2);
const PORT = Number(args.find((a) => /^\d+$/.test(a)) || 3089);
const NO_BACKDROP = args.includes("--no-backdrop");
const LEGACY_BUBBLE = args.includes("--legacy-bubble");
const BUTTON = Number((args.find((a) => a.startsWith("--button=")) || "--button=0").split("=")[1]);
const CDP = PORT + 6000;
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DSH_BIN = process.env.DSH_BIN ||
  "D:\\OpenCode\\cache\\npm\\_npx\\1e7f6d9597241db0\\node_modules\\@deepseek-ai\\dsh\\lib\\bin.js";
// DSH_ATTACH=<port>: drive the instance already listening on that port instead of spawning our own.
// A spawned instance resolves the skin from whatever profile the CLI picks up — on this machine that
// is the frozen copy under D:\dsh-fallback\plugins, not this repo — so assertions would test the wrong
// skin. Attach to the live instance with DSH_ATTACH=<instance port>; argv[2] then only picks the
// CDP port (argv[2] + 6000) and the chrome profile dir, so several attach probes can run at once.
const ATTACH = Number(process.env.DSH_ATTACH || 0);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const NO_BACKDROP_CSS = `
body[data-dsh-columbina] [class*="uV2eYG_card"],
body[data-dsh-columbina] [class*="uV2eYG_card"]::before,
body[data-dsh-columbina] .uV2eYG_add,
body[data-dsh-columbina] .uV2eYG_add:hover:not(:disabled) {
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}`;

// The pre-fix rule, replayed at runtime: [class*="bubble"] also matched the tooltip
// flyout, forcing it to position:relative (in flow) and injecting a flow item into the
// composer row on every hover show/hide — i.e. layout thrash under a stationary cursor.
const LEGACY_BUBBLE_CSS = `
body[data-dsh-columbina] [class*="bubble"] {
  position: relative;
  overflow: visible !important;
  box-sizing: border-box !important;
  padding: 10px 14px !important;
  border: 1px solid rgba(186, 214, 255, 0.5) !important;
  border-radius: 14px !important;
  box-shadow: 0 0 0 1px rgba(158, 197, 255, 0.1) inset, 0 6px 20px rgba(8, 16, 40, 0.28) !important;
  background: rgba(14, 22, 42, 0.78) !important;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}`;

const PROBE = `(() => {
  const buttons = [...document.querySelectorAll("button.uV2eYG_add, button.JObwrW_trigger")];
  const el = buttons[${BUTTON}];
  if (!el) return { error: "button not found", found: buttons.length };
  const r = el.getBoundingClientRect();
  return {
    label: el.getAttribute("aria-label"),
    cls: el.className,
    x: Math.round(r.left + r.width / 2),
    y: Math.round(r.top + r.height / 2),
    cardBackdrop: (() => {
      const card = el.closest('[class*="uV2eYG_card"]');
      return card ? getComputedStyle(card).backdropFilter : "no-card";
    })(),
    selfBackdrop: getComputedStyle(el).backdropFilter
  };
})()`;

(async () => {
  let url = null;
  let dsh = null;
  if (ATTACH) {
    const tok = JSON.parse(fs.readFileSync(path.join(os.homedir(), ".dsh", "launch-token.json"), "utf8"));
    url = `http://127.0.0.1:${tok.port || ATTACH}/?token=${tok.token}`;
    console.error(`attach mode: driving the running instance on ${tok.port || ATTACH}`);
  } else {
    for (const [file, what] of [[CHROME, "chrome"], [DSH_BIN, "dsh bin"]]) {
      if (!fs.existsSync(file)) { console.error(`missing ${what}: ${file}`); process.exit(2); }
    }
    const t0 = Date.now();
    const log = path.join(os.tmpdir(), `dsh-hover-${PORT}.log`);
    dsh = spawn(process.execPath, [DSH_BIN, "web", "--no-open", "--port", String(PORT)], {
      cwd: os.homedir(),
      windowsHide: true,
      stdio: ["ignore", fs.openSync(log, "w"), fs.openSync(log + ".err", "w")]
    });
    while (Date.now() - t0 < 90000) {
      await sleep(200);
      const m = fs.readFileSync(log, "utf8").match(new RegExp(`http://127\\.0\\.0\\.1:${PORT}/\\?token=\\S+`));
      if (m) { url = m[0].trim(); break; }
    }
    if (!url) { console.error("dsh never printed a token URL; see " + log); dsh.kill(); process.exit(1); }
  }

  const prof = path.join(os.tmpdir(), `dsh-hover-prof-${PORT}`);
  fs.rmSync(prof, { recursive: true, force: true });
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--window-size=1280,900", "--remote-debugging-port=" + CDP, "--user-data-dir=" + prof, "about:blank"],
    { stdio: "ignore", windowsHide: true });

  let ws = null;
  for (let i = 0; i < 100 && !ws; i++) {
    await sleep(200);
    try {
      const targets = await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json();
      const page = targets.find((t) => t.type === "page");
      if (page) ws = new WebSocket(page.webSocketDebuggerUrl);
    } catch {}
  }
  if (!ws) { console.error("chrome devtools never came up"); chrome.kill(); if (dsh) dsh.kill(); process.exit(1); }

  let id = 0;
  const pending = new Map();
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg.result ?? msg.error); pending.delete(msg.id); }
  };
  await new Promise((r) => (ws.onopen = r));
  for (const d of ["Page.enable", "Runtime.enable"]) await send(d);
  await send("Page.navigate", { url });

  const evalJs = async (expr) => {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    return r?.result?.value;
  };

  // wait for the composer to exist
  let probe = null;
  for (let i = 0; i < 150; i++) {
    await sleep(200);
    probe = await evalJs(PROBE);
    if (probe && !probe.error) break;
  }
  if (!probe || probe.error) {
    console.error("composer button never appeared:", JSON.stringify(probe));
    chrome.kill(); if (dsh) dsh.kill(); process.exit(1);
  }

  if (NO_BACKDROP) {
    await evalJs(`(() => { const s = document.createElement("style"); s.id = "probe-no-backdrop";
      s.textContent = ${JSON.stringify(NO_BACKDROP_CSS)}; document.head.appendChild(s); return true; })()`);
    await sleep(300);
    probe = await evalJs(PROBE);
  }

  if (LEGACY_BUBBLE) {
    await evalJs(`(() => { const s = document.createElement("style"); s.id = "probe-legacy-bubble";
      s.textContent = ${JSON.stringify(LEGACY_BUBBLE_CSS)}; document.head.appendChild(s); return true; })()`);
    await sleep(200);
  }

  // optional visual reference of the composer card (frost check), taken before hovering
  const shotPath = (args.find((a) => a.startsWith("--shot=")) || "").split("=")[1] || null;
  if (shotPath) {
    const clip = JSON.parse(await evalJs(`(() => {
      const b = [...document.querySelectorAll("button.uV2eYG_add, button.JObwrW_trigger")][${BUTTON}];
      const c = b.closest('[class*="uV2eYG_card"]') || b;
      const r = c.getBoundingClientRect();
      return JSON.stringify({ x: Math.round(r.left) - 8, y: Math.round(r.top) - 8,
        width: Math.round(r.width) + 16, height: Math.round(r.height) + 16 });
    })()`));
    const shot = await send("Page.captureScreenshot", { format: "png", clip: { ...clip, scale: 1 } });
    fs.writeFileSync(shotPath, Buffer.from(shot.data, "base64"));
    console.log(`shot saved: ${shotPath} (card clip ${JSON.stringify(clip)})`);
  }

  // move the mouse in, let the tooltip appear, then measure where it landed
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: probe.x, y: probe.y, button: "none", buttons: 0 });
  await sleep(1200);
  const geom = await evalJs(`(() => {
    const btn = [...document.querySelectorAll("button.uV2eYG_add, button.JObwrW_trigger")][${BUTTON}];
    const tip = document.querySelector('[role="tooltip"]');
    const rect = (n) => { const r = n.getBoundingClientRect(); return { top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height) }; };
    const chain = [];
    if (tip) {
      for (let n = tip; n && n !== document.body; n = n.parentElement) {
        const cs = getComputedStyle(n);
        chain.push(n.tagName.toLowerCase() + "." + String(n.className).slice(0, 34)
          + (cs.position === "fixed" ? " [fixed]" : "")
          + (cs.backdropFilter !== "none" ? " [backdrop:" + cs.backdropFilter + "]" : "")
          + (cs.filter !== "none" ? " [filter:" + cs.filter + "]" : "")
          + (cs.transform !== "none" ? " [transform]" : ""));
      }
    }
    const under = document.elementFromPoint(${probe.x}, ${probe.y});
    return {
      btn: rect(btn),
      tip: tip ? rect(tip) : null,
      tipPosition: tip ? getComputedStyle(tip).position : null,
      tipCoversCursor: tip ? !!tip.contains(under) || under === tip : false,
      chain
    };
  })()`);
  // back to the button for the sampling phase
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: probe.x, y: probe.y, button: "none", buttons: 0 });
  await evalJs(`(() => {
    window.__probe = { hits: [], tips: [], mutations: 0, btnPos: [] };
    const btn = [...document.querySelectorAll("button.uV2eYG_add, button.JObwrW_trigger")][${BUTTON}];
    const tick = () => {
      const el = document.elementFromPoint(${probe.x}, ${probe.y});
      window.__probe.hits.push(el ? (el.tagName.toLowerCase() + "." + String(el.className).slice(0, 40)) : "null");
      window.__probe.tips.push(document.querySelectorAll('[role="tooltip"]').length);
      const r = btn.getBoundingClientRect();
      window.__probe.btnPos.push(Math.round(r.left) + "," + Math.round(r.top));
    };
    window.__probeTimer = setInterval(tick, 60);
    window.__probeObs = new MutationObserver((records) => {
      for (const r of records) window.__probe.mutations += r.addedNodes.length + r.removedNodes.length;
    });
    window.__probeObs.observe(document.body, { childList: true, subtree: true });
    return true;
  })()`);
  await sleep(3000);
  const raw = await evalJs(`(() => { clearInterval(window.__probeTimer); window.__probeObs.disconnect();
    return JSON.stringify(window.__probe); })()`);

  chrome.kill();
  if (dsh) dsh.kill();
  await sleep(1200);
  try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch {}

  const data = JSON.parse(raw);
  const hits = data.hits;
  const flips = hits.reduce((n, h, i) => (i > 0 && h !== hits[i - 1] ? n + 1 : n), 0);
  const tipMax = Math.max(...data.tips);
  console.log(`button=${probe.label} backdrop(card)=${probe.cardBackdrop} backdrop(button)=${probe.selfBackdrop}`);
  console.log(`no_backdrop_override=${NO_BACKDROP}`);
  console.log(`btn rect=${JSON.stringify(geom.btn)}`);
  console.log(`tooltip position=${geom.tipPosition} rect=${JSON.stringify(geom.tip)} covers_cursor=${geom.tipCoversCursor}`);
  const expectedTop = geom.btn.top - (geom.tip ? geom.tip.h : 0);
  if (geom.tip) {
    const gap = Math.abs(geom.tip.top - expectedTop);
    console.log(`tooltip expected top≈${expectedTop}, actual top=${geom.tip.top}, deviation=${gap}px ${gap <= 24 ? "(OK: above the button)" : "(MISPLACED)"}`);
  }
  console.log("tooltip ancestor chain:");
  for (const n of geom.chain) console.log("  " + n);
  console.log(`samples=${hits.length} cursor_hit_flips=${flips} tooltip_nodes_max=${tipMax} body_mutations=${data.mutations}`);
  // The decisive metric: with the button under a stationary cursor, its own geometry
  // must not move. A tooltip pushed into the composer row's flow shifts it every toggle.
  const pos = data.btnPos.map((p) => p.split(",").map(Number));
  const maxShift = Math.max(...pos.map(([x, y]) => Math.abs(x - pos[0][0]) + Math.abs(y - pos[0][1])));
  const shifted = pos.filter(([x, y]) => x !== pos[0][0] || y !== pos[0][1]).length;
  console.log(`hovered_button_shift_samples=${shifted}/${pos.length} max_shift=${maxShift}px`);
  const uniq = [...new Set(hits)];
  console.log("distinct cursor hits:", JSON.stringify(uniq.slice(0, 6)));
  const stable = flips <= 1 && tipMax <= 1;
  console.log(stable ? "STABLE: hover does not flip" : "FLICKER: cursor hit / tooltip churns under a stationary mouse");
  // The tooltip must stay a viewport-anchored flyout: position:fixed and directly above
  // the hovered button. Skinning [class*="bubble"] made it position:relative (in flow →
  // layout thrash under the cursor); a backdrop-filter ancestor re-anchors it to that
  // ancestor (tooltip lands inside the composer instead of above the button).
  const anchored = geom.tip !== null && geom.tipPosition === "fixed" && geom.tip && Math.abs(geom.tip.top - expectedTop) <= 24;
  if (!anchored) console.log("TOOLTIP ANCHORING BROKEN: not a fixed flyout above the button");
  if (maxShift > 1) console.log("LAYOUT THRASH: the hovered button itself moved while the cursor was parked on it");
  const ok = stable && anchored && maxShift <= 1;
  console.log(ok ? "PASS" : "FAIL");
  process.exit(ok ? 0 : 1);
})();
