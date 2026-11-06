// Regression check: boot the web profile with the skin and assert the browser
// console stays clean. Catches re-entrant publishes (e.g. shadeTokens calling
// overrideTokens, which republishes theme/change) and any other skin-side throw.
//
// usage: node tools/check_console_clean.cjs [port]
// needs: Chrome at the default path, dsh resolvable via npx cache, port free.
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const PORT = Number(process.argv[2] || 3088);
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

(async () => {
  const t0 = Date.now();
  let url = null;
  let dsh = null;
  if (ATTACH) {
    const tok = JSON.parse(fs.readFileSync(path.join(os.homedir(), ".dsh", "launch-token.json"), "utf8"));
    url = `http://127.0.0.1:${tok.port || ATTACH}/?token=${tok.token}`;
    console.error(`attach mode: driving the running instance on ${tok.port || ATTACH}`);
  } else {
    for (const [file, what] of [[CHROME, "chrome"], [DSH_BIN, "dsh bin"]]) {
      if (!fs.existsSync(file)) {
        console.error(`missing ${what}: ${file} (set DSH_BIN to override)`);
        process.exit(2);
      }
    }
    const log = path.join(os.tmpdir(), "dsh-check-console.log");
    dsh = spawn(process.execPath, [DSH_BIN, "web", "--no-open", "--port", String(PORT)], {
      cwd: os.homedir(),
      stdio: ["ignore", fs.openSync(log, "w"), fs.openSync(log + ".err", "w")],
    });
    while (Date.now() - t0 < 90000) {
      await sleep(200);
      const m = fs.readFileSync(log, "utf8").match(new RegExp(`http://127\\.0\\.0\\.1:${PORT}/\\?token=\\S+`));
      if (m) { url = m[0].trim(); break; }
    }
    if (!url) { console.error("dsh never printed a token URL"); dsh.kill(); process.exit(1); }
  }

  const prof = path.join(os.tmpdir(), "dsh-check-console-prof");
  fs.rmSync(prof, { recursive: true, force: true });
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--remote-debugging-port=" + CDP, "--user-data-dir=" + prof, "about:blank"], { stdio: "ignore" });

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
  const errors = [];
  const pageErrors = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg.result); pending.delete(msg.id); return; }
    const p = msg.params || {};
    if (msg.method === "Runtime.consoleAPICalled" && p.type === "error") {
      errors.push((p.args || []).map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 200));
    }
    if (msg.method === "Runtime.exceptionThrown") {
      pageErrors.push((p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || "").slice(0, 200));
    }
  };
  await new Promise((r) => (ws.onopen = r));
  for (const d of ["Page.enable", "Runtime.enable", "Log.enable"]) await send(d);
  await send("Page.navigate", { url });

  const evalJs = async (expr) => (await send("Runtime.evaluate", { expression: expr, returnByValue: true }))?.result?.value;
  let shellAt = null;
  for (let i = 0; i < 150; i++) {
    await sleep(200);
    if ((await evalJs("document.body ? document.body.innerText.length : 0")) > 20) { shellAt = (Date.now() - t0) / 1000; break; }
  }
  // let the skin settle through a theme switch, the path that used to recurse
  await evalJs(`(() => {
    const btn = [...document.querySelectorAll('button,[role="button"]')].find(b => /设置|Settings/.test(b.innerText || ""));
    if (btn) btn.click();
    return true;
  })()`);
  await sleep(6000);

  chrome.kill();
  if (dsh) dsh.kill();
  await sleep(1500);
  try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch {}

  console.log(`shell_at_s=${shellAt ? shellAt.toFixed(1) : "never"}`);
  console.log(`console_errors=${errors.length} uncaught=${pageErrors.length}`);
  for (const e of [...errors, ...pageErrors].slice(0, 8)) console.log("  " + e);
  const clean = shellAt !== null && errors.length === 0 && pageErrors.length === 0;
  console.log(clean ? "PASS: skin boots with a clean console" : "FAIL: errors above");
  process.exit(clean ? 0 : 1);
})();
