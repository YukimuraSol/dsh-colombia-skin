#!/usr/bin/env node
/**
 * skin_state_probe — the regression check for "which skin is actually in effect".
 *
 * The skin paints through two layers that used to remember their own answer — the
 * theme runtime's token set (--dsw-alias-*) and the wallpaper wash (override source
 * "dsh-colombia-skin:wallpaper", re-shaded from the skin's own base color). A click
 * updated one of them, a reload replayed the other, so:
 *   - "默认" left the previous wash behind,
 *   - a reload restored the base color but not label/border/scrollbar,
 *   - the settings card said "默认" while a skin was in effect.
 * Both layers now derive from one id, and this probe fails if they ever disagree again.
 *
 * Attach-only (it drives an instance that is already running):
 *   node tools/skin_state_probe.cjs --port 4000
 *   node tools/skin_state_probe.cjs --port 4000 --token <token>
 * Token resolution: --token, else $DSH_TOKEN, else the last "token=" of
 * <pack root>/web-start.log ($DSH_HOME, default the 4000 testbed pack).
 * Exit 0 = all checks pass, 1 = a check failed, 2 = could not attach.
 */
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createHash } = require("node:crypto");

const argv = process.argv.slice(2);
const argOf = (name, dflt) => { const i = argv.indexOf("--" + name); return i >= 0 ? argv[i + 1] : dflt; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PORT = Number(argOf("port", process.env.DSH_ATTACH || 4000));
const CDP_PORT = PORT + 6100;
const CHROME = process.env.DSH_CHROME || [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe"
].find((p) => fs.existsSync(p));

// Expected skins, straight out of lib/client.js (SKINS) and of the built-in dark palette.
const SKINS = {
  "columbina-moon": {
    label: "#eef4ff",
    line: "rgba(186, 214, 255, 0.14)",
    scroll: "#243154",
    base: "rgba(11, 16, 32, 0.22)",
    sidebar: "rgba(11, 16, 32, 0.3)"
  },
  "columbina-damselette": {
    label: "#f8eef6",
    line: "rgba(232, 196, 220, 0.12)",
    scroll: "#362842",
    base: "rgba(20, 14, 26, 0.22)",
    sidebar: "rgba(20, 14, 26, 0.3)"
  },
  "columbina-frost": {
    label: "#e8f8fc",
    line: "rgba(160, 230, 240, 0.12)",
    scroll: "#183644",
    base: "rgba(7, 20, 28, 0.22)",
    sidebar: "rgba(7, 20, 28, 0.3)"
  }
};
const BUILTIN = {
  label: "#f9fafb",
  line: "#ffffff0f",
  scroll: "#3c3c3d",
  base: "rgba(21, 21, 23, 0.22)",
  sidebar: "rgba(21, 21, 23, 0.3)"
};
const CARD_LABEL = {
  "columbina-moon": "月之少女",
  "columbina-damselette": "少女·执行官",
  "columbina-frost": "霜月之夜",
  system: "默认"
};

// Pack root per instance port. Do NOT fall back to $DSH_HOME: this agent shell's
// DSH_HOME points at the 3080 pack, and picking up 3080's token would send the probe
// at 4000 with the wrong token (401 page, every check red for the wrong reason).
const PACK_BY_PORT = {
  4000: "D:\\DSH Pack Launcher\\dsh-packs\\dsh-fallback-4000",
  3080: "D:\\DSH Pack Launcher\\dsh-packs\\dsh-origin-3080"
};

function resolveToken() {
  const explicit = argOf("token", process.env.DSH_TOKEN);
  if (explicit) return explicit;
  const packRoot = argOf("pack", PACK_BY_PORT[PORT]);
  if (!packRoot) throw new Error("no pack root for port " + PORT + " — pass --pack or --token");
  const log = path.join(packRoot, "web-start.log");
  const text = fs.readFileSync(log, "utf8");
  const hits = Array.from(text.matchAll(/[?&]token=([A-Za-z0-9_-]+)/g));
  if (hits.length === 0) throw new Error("no token in " + log);
  return hits[hits.length - 1][1];
}

const STATE_JS = [
  "(() => {",
  "  const b = document.body;",
  "  const cs = getComputedStyle(b);",
  "  const pick = (n) => cs.getPropertyValue(n).trim();",
  "  const frame = document.querySelector('[class*=frame]');",
  "  const side = document.querySelector('[class*=sidebarCol]');",
  "  const inlineNames = Array.from(b.style).filter((n) => n.indexOf('--dsw') === 0);",
  "  return JSON.stringify({",
  "    stored: localStorage.getItem('dsh-colombia-skin:skin'),",
  "    attr: b.getAttribute('data-dsh-columbina'),",
  "    dark: b.hasAttribute('data-ds-dark-theme'),",
  "    colorScheme: document.documentElement.style.colorScheme,",
  "    inlineCount: inlineNames.length,",
  "    label: pick('--dsw-alias-label-primary'),",
  "    line: pick('--dsw-alias-border-l1'),",
  "    scroll: pick('--dsw-alias-scrollbar-bg-l1'),",
  "    base: pick('--dsw-alias-bg-base'),",
  "    sidebar: pick('--dsw-specific-sidebar-fill'),",
  "    frameBg: frame ? getComputedStyle(frame).backgroundColor : null,",
  "    cards: Array.from(document.querySelectorAll('button[aria-pressed]'))",
  "      .map((el) => ({ label: (el.innerText || '').trim(), pressed: el.getAttribute('aria-pressed') }))",
  "      .filter((c) => ['默认', '月之少女', '少女·执行官', '霜月之夜'].indexOf(c.label) >= 0)",
  "  });",
  "})()"
].join("\n");

const OPEN_SETTINGS_JS = [
  "(() => {",
  "  const trig = document.querySelector('[aria-label=账号菜单]');",
  "  if (trig) trig.click();",
  "  return 'menu';",
  "})()"
].join("\n");

const CLICK_SETTINGS_JS = [
  "(() => {",
  "  const el = Array.from(document.querySelectorAll('[role=menuitem],button'))",
  "    .find((x) => ((x.innerText || '').trim()).indexOf('设置') === 0);",
  "  if (!el) return 'missing';",
  "  el.click();",
  "  return 'ok';",
  "})()"
].join("\n");

const clickCardJs = (label) => [
  "(() => {",
  "  const want = " + JSON.stringify(label) + ";",
  "  const b = Array.from(document.querySelectorAll('button[aria-pressed]'))",
  "    .find((x) => (x.innerText || '').trim() === want);",
  "  if (!b) return 'missing:' + want;",
  "  b.click();",
  "  return 'ok';",
  "})()"
].join("\n");

(async () => {
  if (!CHROME) { console.error("skin_state_probe: chrome not found"); process.exit(2); }
  let token;
  try { token = resolveToken(); } catch (err) { console.error("skin_state_probe: " + err.message); process.exit(2); }
  const url = "http://127.0.0.1:" + PORT + "/?token=" + token;
  const prof = path.join(os.tmpdir(), "dsh-skinprobe-" + CDP_PORT + "-" + process.pid);
  try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 }); } catch {}
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--noerrdialogs", "--disable-session-crashed-bubble", "--hide-scrollbars", "--mute-audio",
    "--window-size=1440,950", "--remote-debugging-port=" + CDP_PORT, "--user-data-dir=" + prof, "about:blank"],
    { stdio: "ignore", windowsHide: true });
  let ws = null;
  for (let i = 0; i < 120 && !ws; i += 1) {
    await sleep(200);
    try {
      const list = await (await fetch("http://127.0.0.1:" + CDP_PORT + "/json/list")).json();
      const page = list.find((t) => t.type === "page");
      if (page) ws = new WebSocket(page.webSocketDebuggerUrl);
    } catch {}
  }
  if (!ws) { console.error("skin_state_probe: no CDP endpoint (is " + PORT + " running?)"); try { chrome.kill(); } catch {} process.exit(2); }
  await new Promise((res, rej) => { ws.addEventListener("open", res, { once: true }); ws.addEventListener("error", rej, { once: true }); });
  let seq = 0;
  const pending = new Map();
  const handlers = new Map();
  ws.addEventListener("message", (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id !== undefined) { const p = pending.get(m.id); if (!p) return; pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
    else for (const h of handlers.get(m.method) || []) h(m.params);
  });
  const send = (method, params) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params: params || {} })); });
  const once = (method, ms) => new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error("timeout " + method)), ms || 30000);
    const list = handlers.get(method) || [];
    const h = (p) => { clearTimeout(t); list.splice(list.indexOf(h), 1); res(p); };
    if (!handlers.has(method)) handlers.set(method, []);
    handlers.get(method).push(h);
  });
  const evalJs = async (expr) => {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true, userGesture: true });
    if (r && r.exceptionDetails) throw new Error("page exception: " + JSON.stringify(r.exceptionDetails).slice(0, 300));
    return r.result.value;
  };

  const failures = [];
  const results = [];
  const check = (name, ok, detail) => {
    results.push({ name, ok, detail });
    if (!ok) failures.push(name);
    console.log((ok ? "PASS  " : "FAIL  ") + name + "  " + detail);
  };

  // 0. body and node_modules must be ONE file, not two copies that drift
  // (2026-11-13: this plugin shipped two real copies, so a fix landed in one of
  // them and the page kept running the other). Through the junction both paths
  // name the same file, so the sha must match AND the inodes must be equal.
  {
    const packRoot = argOf("pack", PACK_BY_PORT[PORT]);
    const bodyClient = packRoot && path.join(packRoot, "profiles", "web", ".dsh-launcher-plugin-bodies", "dsh-colombia-skin", "lib", "client.js");
    const nmClient = packRoot && path.join(packRoot, "profiles", "web", "node_modules", "dsh-colombia-skin", "lib", "client.js");
    const readBuf = (file) => (file && fs.existsSync(file) ? fs.readFileSync(file) : null);
    const shaOf = (buf) => (buf === null ? "missing" : createHash("sha256").update(buf).digest("hex").slice(0, 16));
    const inoOf = (file) => { try { return fs.statSync(file).ino; } catch { return "missing"; } };
    const nmDir = nmClient ? path.dirname(path.dirname(nmClient)) : null;
    const linkType = nmDir && fs.existsSync(nmDir) ? (fs.lstatSync(nmDir).isSymbolicLink() ? "junction" : "copy") : "missing";
    const bodyBuf = readBuf(bodyClient);
    const nmBuf = readBuf(nmClient);
    check("body_and_node_modules_same_client_js",
      bodyBuf !== null && nmBuf !== null && shaOf(bodyBuf) === shaOf(nmBuf) && inoOf(bodyClient) === inoOf(nmClient),
      "sha=" + shaOf(bodyBuf) + "/" + shaOf(nmBuf) + " ino=" + inoOf(bodyClient) + "/" + inoOf(nmClient) + " link=" + linkType);
  }
  const state = async () => JSON.parse(await evalJs(STATE_JS));
  const waitApp = async () => {
    for (let i = 0; i < 120; i += 1) { await sleep(300); if (await evalJs("!!document.querySelector('[contenteditable]')")) break; }
    await sleep(2500);
  };
  const openSettings = async () => {
    await evalJs(OPEN_SETTINGS_JS);
    await sleep(900);
    const r = await evalJs(CLICK_SETTINGS_JS);
    await sleep(1600);
    return r;
  };
  const pickCard = async (label) => {
    const r = await evalJs(clickCardJs(label));
    await sleep(1600);
    if (r !== "ok") throw new Error("skin card not found: " + label + " (" + r + ")");
    return state();
  };
  const matches = (s, want) =>
    s.label === want.label && s.line === want.line && s.scroll === want.scroll && s.base === want.base && s.sidebar === want.sidebar;

  try {
    for (const m of ["Page.enable", "Runtime.enable"]) await send(m);
    const loaded = once("Page.loadEventFired").catch(() => null);
    await send("Page.navigate", { url });
    await loaded;
    await waitApp();

    // 1. cold boot (nothing chosen yet) must already carry the WHOLE token set.
    const cold = await state();
    check("cold_boot_token_set", matches(cold, SKINS["columbina-moon"]) && cold.inlineCount >= 20,
      "label=" + cold.label + " line=" + cold.line + " scroll=" + cold.scroll + " base=" + cold.base +
      " sidebar=" + cold.sidebar + " inline=" + cold.inlineCount);

    // 2. settings selection == effective skin, with nothing clicked.
    const settingsOk = await openSettings();
    const coldSettings = await state();
    const coldPressed = (coldSettings.cards || []).filter((c) => c.pressed === "true").map((c) => c.label);
    check("selection_matches_effective_cold", settingsOk === "ok" && coldPressed.length === 1 && coldPressed[0] === CARD_LABEL["columbina-moon"],
      "pressed=" + JSON.stringify(coldPressed));

    // 3. every skin moves all five roles at once.
    const moon = await pickCard(CARD_LABEL["columbina-moon"]);
    const dam = await pickCard(CARD_LABEL["columbina-damselette"]);
    const frost = await pickCard(CARD_LABEL["columbina-frost"]);
    check("three_skins_all_roles", matches(moon, SKINS["columbina-moon"]) && matches(dam, SKINS["columbina-damselette"]) && matches(frost, SKINS["columbina-frost"]),
      "moon base=" + moon.base + " dam base=" + dam.base + " frost base=" + frost.base);
    const distinct = new Set([moon.label + "|" + moon.line + "|" + moon.scroll + "|" + moon.base + "|" + moon.sidebar,
      dam.label + "|" + dam.line + "|" + dam.scroll + "|" + dam.base + "|" + dam.sidebar,
      frost.label + "|" + frost.line + "|" + frost.scroll + "|" + frost.base + "|" + frost.sidebar]).size === 3;
    check("three_skins_distinct", distinct, "token sets pairwise different");

    // 4. "默认" clears BOTH halves: no columbina attribute, no skin tokens, built-in wash.
    const def = await pickCard(CARD_LABEL.system);
    check("default_clears_tokens_and_wash",
      def.attr === null && def.stored === "system" && matches(def, BUILTIN),
      "attr=" + def.attr + " stored=" + def.stored + " label=" + def.label + " line=" + def.line +
      " scroll=" + def.scroll + " base=" + def.base + " sidebar=" + def.sidebar);

    // 5. reload with a saved skin replays the WHOLE token set, not just the base color.
    await pickCard(CARD_LABEL["columbina-damselette"]);
    const l2 = once("Page.loadEventFired").catch(() => null);
    await send("Page.reload", { ignoreCache: true });
    await l2;
    await waitApp();
    const after = await state();
    check("hydrate_replays_whole_token_set",
      after.stored === "columbina-damselette" && after.attr === "columbina-damselette" && matches(after, SKINS["columbina-damselette"]),
      "label=" + after.label + " line=" + after.line + " scroll=" + after.scroll + " base=" + after.base +
      " sidebar=" + after.sidebar + " inline=" + after.inlineCount);

    // 6. and the settings card agrees with what is in effect after that reload.
    await openSettings();
    const reloadSettings = await state();
    const reloadPressed = (reloadSettings.cards || []).filter((c) => c.pressed === "true").map((c) => c.label);
    check("selection_matches_effective_after_reload", reloadPressed.length === 1 && reloadPressed[0] === CARD_LABEL["columbina-damselette"],
      "pressed=" + JSON.stringify(reloadPressed));

    // 7. the light-scheme pin must survive: a light OS must not put a white sheet under dark text.
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
    await sleep(1800);
    const light = await state();
    // A light OS must not flip the canvas: the frame has to stay a dark wash (mean RGB
    // well below mid-grey), not the built-in light sheet.
    const rgb = /rgba?\((\d+), (\d+), (\d+)/.exec(light.frameBg || "");
    const mean = rgb ? (Number(rgb[1]) + Number(rgb[2]) + Number(rgb[3])) / 3 : 255;
    const frameDark = mean < 60;
    check("dark_pinned_under_light_scheme",
      light.dark === true && light.colorScheme === "dark" && light.label === SKINS["columbina-damselette"].label && frameDark,
      "dark=" + light.dark + " colorScheme=" + light.colorScheme + " label=" + light.label + " frame=" + light.frameBg);
  } catch (err) {
    check("probe_completed", false, String(err && err.message ? err.message : err).slice(0, 300));
  } finally {
    try { await send("Browser.close"); } catch {}
    try { ws.close(); } catch {}
    try { chrome.kill(); } catch {}
    await sleep(500);
    try { fs.rmSync(prof, { recursive: true, force: true }); } catch {}
  }

  console.log("");
  console.log("skins_ok=" + results.filter((r) => r.ok).length + "/" + results.length + " port=" + PORT);
  process.exit(failures.length === 0 ? 0 : 1);
})().catch((err) => { console.error("skin_state_probe: " + (err && err.message ? err.message : err)); process.exit(2); });
