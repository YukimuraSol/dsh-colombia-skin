// 皮肤类名巡检：把 lib/client.js 里引用的哈希类名拿去当前产物里对，
// 任何"引用了但已不存在"的名字都打印出来。升级 harness 或升级第三方插件之后跑一次即可。
//   node scripts/check-selectors.mjs [根目录...]
//
// 2026-09-28：语料从"只有 @deepseek-ai"扩到"harness + 第三方插件"。皮肤从这天起也压
// dsh-better-sidebar 的 ._2vuxea_* 类名，只在 harness 语料里找必然误报失效。两条实现上的坑：
//   * profile 的 node_modules 全是 junction，readdirSync 的 Dirent 对 junction 报的不是目录
//     （旧版因此读到空语料、静默退回 D:/dsh-fallback/install）；现在跟 junction 走，并用
//     realpath 去重，避免同一份包被读两遍。
//   * 旧版"第一个非空根就 break"，多根等于只读第一根；现在把所有存在的根累加，报告里列出。
import fs from 'node:fs'
import path from 'node:path'

const CANDIDATE_ROOTS = [
  // 第三方插件的哈希类名（dsh-better-sidebar / linxin666 / dshmarket …）也在这里
  'C:/Users/ASUS/.dsh/profiles/web/node_modules',
  // harness 产物（与 3080 实际跑的同一版本）
  'D:/dsh-fallback/install/node_modules/@deepseek-ai',
  'C:/Users/ASUS/.dsh/profiles/node_modules/@deepseek-ai'
]
const roots = process.argv.slice(2).length ? process.argv.slice(2) : CANDIDATE_ROOTS
const src = fs.readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
// 2026-10-01: 右面板 dockkit 激活标签改用"无 hash"钩子 —— 原生 _tabActive_* 画
// --dsw-alias-markdown-tag 的不透明中性灰 (#2c2c2e)，压在磨砂面板上是一块永远实心的灰板。
// 选择器写错不会抛任何错、只会静默失效（页面看起来"只是没变"），所以在这里钉住整条规则，
// 外加三套皮肤各自的 --columbina-select（删掉任一套，active 就会退回中性灰基色而没人发现）。
const cssLiteral = src.match(/const COLUMBINA_CHROME_CSS = ("(?:[^"\\]|\\.)*")/)
const chromeCss = cssLiteral ? JSON.parse(cssLiteral[1]) : null
const missingRules = []
if (!chromeCss) missingRules.push('lib/client.js 里找不到 const COLUMBINA_CHROME_CSS = "…" 字面量')
else {
  if (!/\[data-dockkit-tab\]\[aria-selected="true"\]\s*\{[^}]*background:\s*var\(--columbina-select\)\s*!important/.test(chromeCss)) {
    missingRules.push('dockkit 激活标签规则 [data-dockkit-tab][aria-selected="true"] -> var(--columbina-select) !important')
  }
  for (const [skin, value] of [['月之少女', 'rgba(158, 197, 255, 0.24)'], ['damselette', 'rgba(200, 154, 208, 0.22)'], ['frost', 'rgba(122, 212, 232, 0.24)']]) {
    if (!chromeCss.includes('--columbina-select: ' + value)) missingRules.push('--columbina-select (' + skin + ' = ' + value + ')')
  }
}
if (missingRules.length) {
  for (const m of missingRules) console.error('  缺失: ' + m)
  console.error('check-selectors: FAIL（皮肤规则缺失，active 标签会退回中性灰）')
  process.exit(1)
}
console.log('check-selectors: dockkit 激活标签钩子 + 三套皮肤 --columbina-select OK')

const names = [...new Set((src.match(/\.[A-Za-z0-9_]{4,}_[A-Za-z0-9_-]+/g) || []).map((s) => s.slice(1)))]
  .filter((n) => /^[A-Za-z0-9_]*_[a-zA-Z]/.test(n) && !/^[A-Z0-9_]+$/.test(n))

let index = ''
const used = []
const seen = new Set()
const walk = (dir, depth) => {
  let real = dir
  try { real = fs.realpathSync(dir) } catch { /* 读不到的软链就算访问过 */ }
  if (seen.has(real)) return
  seen.add(real)
  let ents = []
  try { ents = fs.readdirSync(dir, { withFileTypes: true }) } catch { return }
  for (const e of ents) {
    const p = path.join(dir, e.name)
    let isDir = e.isDirectory()
    if (!isDir && e.isSymbolicLink()) { try { isDir = fs.statSync(p).isDirectory() } catch { isDir = false } }
    if (isDir) {
      // 只进"包"这一层：.bin/.pnpm 和包内 node_modules 不进，否则会把整棵依赖树读进来
      if (e.name === '.bin' || e.name === '.pnpm') continue
      if (depth > 0 && e.name === 'node_modules') continue
      walk(p, depth + 1)
    } else if (/\.(js|css|mjs)$/.test(e.name)) {
      try { if (fs.statSync(p).size <= 8 * 1048576) index += fs.readFileSync(p, 'utf8') } catch { }
    }
  }
}
for (const root of roots) {
  if (!fs.existsSync(root)) continue
  used.push(root)
  walk(root, 0)
}
if (!index) { console.error('check-selectors: 没找到可用的产物目录'); process.exit(2) }
const dead = names.filter((n) => !index.includes(n))
console.log('check-selectors: 语料 ' + used.join(' + ') + ' (' + (index.length / 1048576).toFixed(0) + ' MB), 类名 ' + names.length + ' 个, 失效 ' + dead.length + ' 个')
for (const d of dead) console.log('  失效: ' + d)
if (dead.length) { console.error('check-selectors: FAIL'); process.exit(1) }
console.log('check-selectors: OK')
