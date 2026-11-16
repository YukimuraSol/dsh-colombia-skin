# dsh-colombia-skin — 原神「哥伦比娅」主题

DeepSeek Harness 二次元角色皮肤：哥伦比娅（Columbina / 月之少女）。

## 皮肤

| id | 中文 | 氛围 |
|----|------|------|
| `columbina-moon` | 月之少女 | 银蓝月光 / 水 |
| `columbina-damselette` | 少女·执行官 | 柔粉紫 |
| `columbina-frost` | 霜月之夜 | 冷青绿 |

## 比「只换壁纸」多了什么

对照社区富皮肤（如鲸鱼娘 maid-atelier）：壁纸保留，并叠加界面小元素——

- 消息气泡玻璃边框 + 月光/少女色光晕（用户偏粉，助手偏蓝）
- 输入框席位描边与柔光
- 三角月光饰
- 侧栏底部原创 SVG Q 版月之少女（非米哈游立绘，避免把官方图当 Q 版乱裁）

立绘壁纸来源见 [CANDIDATES.md](CANDIDATES.md)。

## 怎么看效果

1. 打开 http://127.0.0.1:3080 并 **Ctrl+F5** 强刷  
2. 点进一条会话（才能看到气泡外壳）  
3. 左下角应有浮动 Q 版；气泡应有发光描边  

改饰件后：`python scripts/inject_chrome.py` → **Ctrl+F5**（饰件是客户端半侧，不用重启 `dsh web`）。  
换壁纸：覆盖 `assets/slot-*.jpg` → `python scripts/embed_wallpapers.py` → 重启。

自检（默认自己另起一个实例；不想另起就加 `DSH_ATTACH`）：

```powershell
# 自己另起实例（端口别占用你自己的 3080 / 4000）
node tools/check_console_clean.cjs 3088     # 皮肤加载后浏览器控制台无报错
node tools/hover_flicker_probe.cjs 3089     # 悬停 composer 按钮时 tooltip 不被拽进文档流
node tools/chip_state_probe.cjs 3091        # 真 chip 的「aria 措辞 → 可见文案」契约（须配 DSH_ATTACH）
                                            # DSH 改了 aria 措辞就报红，不让皮肤静默退化
node tools/panel_state_probe.cjs 9093      # 子代理面板：折叠行 + 「展开更多」卡片（卡片归 dsh-cursor-modes，
                                            # 探针只验名字与几何对齐）
                                            # 点开=全部行+「收起」、无在跑=原样无卡片（须配 DSH_ATTACH）
                                            # 另含：行/卡片左边缘 = 面板内容盒 + 8 连点自激风暴
node tools/panel_stress_probe.cjs 9101     # 卡死回归：有在跑 20 次真鼠标点卡片 + 无在跑 20 次开关面板
                                            # 每次 CDP 往返 < 300ms、同步趟数有界、页面仍响应才 PASS
node tools/chrome_token_probe.cjs 3090      # 浮层半透明 / 吸顶标题遮罩 / 标签提亮 / 触发器亮度 / 文案改写
                                            # + dock 三处吃的那层玻璃（0.1.7 = --dsw-specific-menu，
                                            #   断言半透明+backdrop 含 blur+没有一条变成不透明实心板）
                                            # + 悬停浮层玻璃 / 设置三令牌 / 折叠行 / 外观描边 / 改动卡

# attach 到已经在跑的实例（读 launch-token.json 拿 token+端口；argv 只用来错开 CDP 端口，
# 所以三条可以并行）：验的是**你正在用的那份皮肤**，不会被 CLI 解析到别的 profile 副本。
$env:DSH_ATTACH='3080'
node tools/check_console_clean.cjs 3088
node tools/hover_flicker_probe.cjs 3089
node tools/chrome_token_probe.cjs 3090
```

> **0.1.7 下的失效探针（别当回归看）**：`hover_flicker_probe` 依赖「悬停 composer 按钮会挂出
> tooltip」——0.1.7 实测该 tooltip 根本不挂载（attach 3080 真实按钮 hover 50 次采样、
> `tooltip_nodes_max=0`，命中的是按钮自己的卡片 `div.uV2eYG_card`；同时 `STABLE: hover does not
> flip / max_shift=0px`，即本探针真正要保护的行为没有回归）。**该探针在 0.1.7 已失去意义，需要按新
> DOM 重写才能恢复**；本次不重写，它的 FAIL 不代表皮肤有问题。

> `ponytail:` 另起实例的 skin 解析取决于 CLI 选中的 profile，在这台机器上会落到
> `D:\dsh-fallback\plugins\dsh-colombia-skin` 那份冻结副本（老规则在、新规则不在），
> 断言会"无缘无故"读回原生值。要验真源就用 `DSH_ATTACH`。锚点：attach 模式下
> `chrome_token_probe` 的 `surface token: navActive → rgba(158, 197, 255, 0.24)`；
> 另起实例里同一个断言会读到原生 `#43454a`。

## 文案微调：子智能体计数
> **已搬走（2026-10-30，皮肤 0.2.2）**：这一整块渲染后改写现在归 `dsh-cursor-modes` 0.2.6
> 的客户端（`lib/client.js` 的 `subagent-copy` region），皮肤不再做任何 chip 文案改写——
> 桌面版只装 cursor-modes、不装皮肤也能有这套措辞。下面留的是原设计的记录，不再描述皮肤的行为。


会话头的 `N 个子智能体，正在运行` 来自 DSH 自带的 `dsh-client-ui-subagent`，键是语言命名空间
`subagent` 的 `count.running.one` / `count.running.other`（`dsh-client-ui-workspace` 的
`status.subagentsRunning` 是同一句话，本来就是「N 个子智能体运行中」）。**插件覆盖不了它**：语言注册表
是单所有者，`locale.register(ns, locale, dict)` 遇到已存在的 (ns, locale) 会直接抛错
（`dsh-client-locale` `lib/client.js` 的 register 里那句 `already has locale`）。

所以改成渲染后改写文本（`scripts/inject_chrome.py` 的 `mountCopyTweaks`）：MutationObserver 盯新增
节点、文本变化，**并且盯 chip 按钮的 `aria-label` 属性**（`attributes: true,
attributeFilter: ["aria-label"]`）——0.1.7 的「正在运行」只写在这条 aria 上（见下）。两条规则：
- 运行态（chip 的 aria = `N 个子智能体，正在运行`）→ 可见文案 `N 个子智能体正在运行`
- 空闲态（aria = `N 个子智能体`，或页面上没有 chip）→ `累计 N 个子智能体`

两处的 **N 都取自 chip 自己的 `aria-label`**（运行态那句的数字是「在跑数」，空闲态那句是总数——DSH
本身就是这么写的），**不是**可见文本里的数字：真跑起来时可见 span 上仍挂着总数，用它就会把「在跑数」
写错（这正是用户实测的那个 bug）。数字一律**阿拉伯数字**，没有「一个子智能体…」汉字数字特例。
拿不到 chip（页面上没有 `button[aria-label]`、或那条 aria 不符合上面的措辞，例如侧栏或别人的按钮）时
退化为纯按措辞改写：`^(\d+) 个子智能体(，正在运行|正在运行)$` → 运行句、`^(\d+) 个子智能体$` →
`累计 N 个子智能体`、已经是 `累计 N 个子智能体` 的原样放行，绝不抛错。

匹配的是**措辞 + 那条 aria**，不是哈希类名。两种输出都能被同一套正则重新解析成同一个数字并原样输出，
且只在 `next !== node.nodeValue` 时才写回，所以 MutationObserver 不会自激。
`ponytail:` 运行态的判据来自 DSH 的 aria 措辞；DSH 哪天再改词，它会**静默退化**成只显示
「累计 N 个子智能体」（不报错、不乱改）——唯一的报警器是 `tools/chip_state_probe.cjs`（拿真实 chip
比对 aria → 可见文案，措辞一变就红）。

> **chip 什么时候显示「正在运行」**（读数规则在 DSH 侧，不在皮肤）：
> `dsh-client-ui-subagent` 的 `SubagentHeaderLineage`：`const runningCount = directChildren.filter((e) => e.activity === "running").length`，
> 然后 `t(runningCount > 0 ? runningCountKey : totalCountKey, { count: runningCount > 0 ? runningCount : directCount })`
> ——**有子智能体在跑才显示「N 个子智能体，正在运行」（数字=在跑数）；一个都没在跑就回落总数
> 「N 个子智能体」（数字=已知子智能体总数）**。所以只会有空闲/已完成的子智能体时，DSH 给的是
> 「4 个子智能体」，皮肤再把它改写成「累计 4 个子智能体」（空闲/运行两种措辞因此都不会是原生那句）；
> `activity` 由
> `(statuses.get(id)?.running ?? summaries[id]?.running) === true ? "running" : "inactive"` 推出。
> 皮肤只做「渲染后改写」：那句「正在运行」出现时换措辞，不参与取数。
>
> **0.1.7 实测补记（运行态可见文案并不变）**：0.1.7 里运行态只在 `activitySlot` 里渲染一个**转圈 spinner**
> （`svg._spinner_…[data-state=ongoing]`），可见计数 span **恒为** `t(totalCountKey, …)`，而 `N 个子智能体，正在运行`
> **只写进 `aria-label`**。所以上面那条运行态正则只改文本节点，对 0.1.7 的可见 chip **永远匹配不到**——它对应的是
> 0.1.5/更早的可见文案（0.1.5 可见 span 用的是 running key，0.1.7 改成 total key）。实测 dump 与截图见
> `accept_out/run-chip-clip-0.png` 与报告第四轮；侧栏那行 `N 个子智能体运行中` 由 `dsh-client-ui-workspace`
> 渲染，仍然可见。
>
> **0.1.7 真机最终结论（2026-09-25 第六轮）**：用户实测反馈两条——(1) 数字别用汉字「一」；(2) 运行句
> 前面那个数必须是「在跑数」而不是总数。修完后 3080 真机（真有子智能体在跑）证据：
> `aria="1 个子智能体，正在运行"` ⇒ 可见 `1 个子智能体正在运行`（阿拉伯 1、无「累计」、同一 chip 内
> `spinner=true`），截图 `accept_out/live5-running-chip.png`；跑完以后同一位置 ⇒ `累计 N 个子智能体`，
> 截图 `accept_out/live5-idle-chip.png`（同时真机另抓三处空闲 chip：繁星降落的奇迹2 `累计 6`、
> 全能杂事2 `累计 5`、dsh-创造模式 `累计 16`，与各自 aria 的总数逐字对上）。

> 维护提示：**0.1.7 把「子代理」统一改成了「子智能体」**，旧正则 `^…个子代理，正在运行$` 因此在
> 0.1.7 上静默失效（会话头又变回「15 个子智能体，正在运行」的原生文案）。正则与输出词已跟着改成
> 「子智能体」。**未运行态 `N 个子智能体`（`count.total`）刻意不动**，也没有改成「取运行数」。
> 顺手核过 `dsh-client-ui-jobs`：0.1.7 仍是 `{count} 个后台任务运行中` / `{count} 个后台任务`，
> **没有同类漂移**，所以 jobs 不参与改写。

## 饰件 CSS 覆盖了哪些令牌

- **浮层底色**：弹出面板（后台任务、子代理卡、`/` 命令面板、模型选择、定时、Cordis…）统一用
  `--dsw-specific-menu` 当底色，默认值就是 `--dsw-alias-bg-layer-3`——一个**实心**颜色，皮肤原本
  没覆盖，所以这些面板一直是原生暗色。现在按皮肤覆盖成半透明（`--columbina-menu`，`!important`
  压过主题写进 body 的内联令牌值）。只用 `_menu` 同族的令牌，不动 `bg-layer-3` 本身，否则所有卡片
  都会被压平。吸顶分组标题（`*_groupTitle`）用同色近不透明变体（`--columbina-menu-solid`），
  否则滚动的行会从它下面透出来。
- **非正文文字**：轨迹行（思考 / 工具调用 / 工具名 / 一行摘要）、时间戳等直接压在壁纸上，
  次级/三级标签色（`--dsw-alias-label-secondary` / `-tertiary`）在亮色立绘上发闷，各皮肤按自身色相
  提亮一档（`--columbina-label-*`）。正文（`label-primary`）、`label-caption` 不动。
- **composer 上方的 dock 条**：排队/插话消息（`dsh-client-ui-conversation` 的 `._7yHdaG_panel`）、
  待办面板（`.lXshSW_root`）、goal 条（`dsh-client-ui-goal` 的 `.nLMEza_bar`）画的是
  `--dsw-specific-tip`，同样没被覆盖——现在用输入框那份玻璃（`--columbina-input`），叠在卡片上像一体。
  > **0.1.7 该令牌已成死令牌**：全包体 grep 只有 `dsh-client-ui-theme`（令牌定义处）提到它，没有任何
  > 组件引用；排队/插话面板 `._7yHdaG_panel` 与 goal 条 `.nLMEza_bar` 现在画的是
  > `var(--dsw-specific-menu)`（+ `var(--dsw-menu-backdrop-filter)`），于是它们吃的是皮肤那份**菜单玻璃**
  > （`rgba(14,22,42,0.86)`）而不是这条更薄的输入框玻璃（`rgba(11,16,32,0.24)`）。
  > **可见性判定：不动**。attach 3080 扫遍 5 个会话（新会话 / 古法编程2 / 全能杂事2 / dsh-创造模式 /
  > 繁星降落的奇迹2），`lXshSW_* / _7yHdaG_* / nLMEza_*` 的**实渲染节点数为 0**——现网看不到这三个
  > 面板，没有任何可复现的观感回归。判据是「用户肉眼会不会看出来」，不是「令牌存不存在」；等哪天真
  > 出现这个面板再按当年的意图补覆盖。
  > `ponytail:` 随之而来：`chrome_token_probe` 的 `dock_strips_glass` 是**合成节点**断言，前提（这三个类
  > 画 `--dsw-specific-tip`）在 0.1.7 已不成立 → 它现在恒为 false，属**过期断言**，不是本次回归。
- **会话头元信息触发器**：`N 个子代理，正在运行`（`dsh-client-ui-subagent` 的 `.ZKlsPq_trigger`）
  和 `N 个后台任务`（`dsh-client-ui-jobs` 的 `.QsffPG_trigger`）静止态是 `label-tertiary`、只有悬停
  才升到 `label-secondary`，在壁纸上静止时明显偏暗——现在静止态直接画成悬停那一档。
  `.ZKlsPq_switcherTrigger`（会话名）本来就是 `label-primary`，不动。
- **会话列表悬停浮层**：DSH 的 `HoverCard` 原语（`dsh-client-ui-primitives` 的
  `HoverCard.module.css`，进前端 bundle 后哈希成 `._card_178vx_13`）把
  `--dsw-hovercard-bg: #2C2C2E` 声明在**卡片元素自己**身上（注释写明「figma 值，明暗一致，所以是
  组件级变量而不是主题令牌」）。元素自身的声明压过一切继承值，这就是它一直吃不到
  `--dsw-specific-menu` 那族覆盖的原因——只能在卡片元素上覆盖这个变量。同时用组件写进内联样式的
  `--dsh-hover-preview-fade` 当兜底钩子（哈希轮换后仍然命中同一个节点），并补皮肤描边 + 玻璃模糊。
- **设置页控件与左栏选中态**：原生暗色拿 `--dsw-alias-bg-module-platform`（`#353638`）画
  `完全权限 / 中文 / 标准 / 详细 / PTC 模式` 这些下拉、字号步进器、`外观` 选中卡片、分段页签与标签，
  拿 `--dsw-specific-sidebar-nav-item-active`（`#43454A`）/ `-hover`（`#2C2C2E`）画设置左栏选中项，
  拿 `--dsw-alias-interactive-bg-hover`（`#FFFFFF14` 白罩）画所有行/按钮悬停。
  **皮肤目录里本来就有后三个令牌，但它们到不了页面**：原生主题在 `body[data-ds-dark-theme]` 上
  重新声明了它们，元素自身声明压过继承，实测 body 内联样式只有 4 个壁纸令牌。所以在皮肤样式表里
  用 `!important` 在 body 上重新声明：下拉/步进器/选中卡片改吃控制玻璃（`--columbina-input`），
  选中项与悬停改吃皮肤色相（`--columbina-select` / `-select-hover`）。
  另外两处收尾：设置页折叠行（`会话插件 / 全局插件` 的 `.qSYn7G_groupTitleRow`）被上面那条
  `*_groupTitle` 吸顶遮罩规则连带刷成了近不透明实心板，它并不吸顶，已改回透明；
  `外观` 选中卡片与 `打开配置文件` 的白色中性描边改用 `--columbina-line`。
- **本轮文件改动卡片**（`已编辑 N 个文件`，`dsh-client-ui-deliverables` 的 `.hz8-rW_card`）：
  卡壳本身吃的是壁纸玻璃 `--dsw-alias-bg-layer-1`，但 60px 头部与图标块画 `--changes-fill`，
  而 bundle 在 `body[data-ds-dark-theme]` 下把它重定义成 `--dsw-static-neutral-850`——一块实心深灰板。
  该变量同样声明在卡片元素上，所以在卡片上覆盖成芯片玻璃（和旁边的 `.nyYjTG_file` 交付卡一致）；
  文件行悬停走上面那个已经改过色相的 `--dsw-alias-interactive-bg-hover`，路径那条发白的横带随之消失。
  > **同族漏网两处（2026-09-28 补）**：壁纸着色 `shadeTokensInner` 只把
  > `bg-base / layer-1 / layer-2 / sidebar-fill` 换成半透明 rgba，`layer-3` 与静态中性色
  > （`--dsw-static-neutral-*`）**故意不覆盖**——谁直接吃这两族颜色，谁就停在实心板上，
  > 和主题玻璃无关。当时漏了两处，都已按上面改动卡的同款做法收口：
  > - **聊天流里的计划卡片**（`dsh-client-ui-plan` 的 `PlanCards`，即「计划 · Markdown」+「打开」那张）：
  >   卡片自己身上的 `--plan-card-fill` 被 bundle 在 `body[data-ds-dark-theme]` 下重定义成
  >   `--dsw-static-neutral-850`（`#212123`），图标块 `.k74WwW_cardIcon` 画同一个变量。
  >   attach 3080 暗色实测：卡片 `background = rgb(33,33,35)`、`backdrop-filter = none`，
  >   而同一条会话里的 `.hz8-rW_card` 已是 `rgba(11,16,32,0.34) + blur(10px)`。
  >   在卡片上覆盖成玻璃 + 皮肤描边。悬停那档原生也是实心（`--dsw-static-neutral-800`），
  >   而该 hover 是**整块背景替换**（不是叠一层），用 `-select-hover`(0.14) 会让卡片悬停时变透明，
  >   所以取皮肤色相的 `--columbina-select`。
  > - **设置 → 侧边卡片**（`dsh-better-sidebar` 0.21.1 的 `._2vuxea_*` 板块）：分组框画
  >   `--dsw-alias-bg-layer-3`，实测 `rgb(53,54,56)` 实心灰板，嵌在 layer-2 玻璃弹窗里。
  >   分组框换成玻璃 + 皮肤描边；卡片网格本身透明、图标块与开关轨道画 layer-2（早已是玻璃），
  >   一律不动。
  > **第二版（2026-09-28，用户：「只换了个颜色，我要有透明的那种」）**：第一版用的是
  > `--columbina-input`(≈0.24)，和 composer 同档，但这两个面背后还压着别的半透明层
  > （卡片：聊天流 `wSkVaW_root` 0.22 + 应用框 `pI_x6G_frame` 0.22；分组框：设置弹窗
  > `VOzbGW_panel` 0.42 + 侧边栏 0.30），实测整栈覆盖率 `planCard 53.8%` / `panelGroup 83.2%`
  > —— 壁纸的形基本看不见，观感就是「换了个颜色」。于是新增一档更薄的玻璃令牌
  > `--columbina-card: color-mix(in srgb, var(--columbina-input) 62%, transparent)`（≈0.149，
  > 跟着三套皮肤色相走），毛玻璃从 `blur(10px)` 提到 `blur(16px) saturate(1.15)`：
  > 计划卡片 53.8% → ~46%，分组框 83.2% → ~80%（后者由 0.42 的弹窗主导，卡壳自身已是最薄的一档）。
  > 判据仍是 attach 3080 的 computedStyle + 截图（`D:\dsh-fallback\tmp\glass-final.json`）。
  > **color-mix 降级兜底（2026-09-28，评审要求）**：`color-mix` 要 Chromium 111+。兜底**不能**
  > 写成"同属性先 rgba、后 color-mix"：自定义属性里那条 `color-mix` 在老引擎里照样存下来，
  > `var()` 替换后会让用它的 `background` 在**计算期**失效（IACVT），反而退回全透明。
  > 所以兜底落在令牌层：`--columbina-card` 的基础值就是固定 `rgba(11,16,32,0.15)`，三套
  > 色相的 color-mix 版本包在 `@supports (color: color-mix(in srgb, red, transparent))` 里；
  > 两处 surface 规则也各自补了一行 rgba 声明（老引擎走它，现代引擎被下一行覆盖）。
  > 生成器断言钉住"兜底排在 color-mix 之前"这条顺序。
  > **快照说明**：`lib/client.js.bak-plancard-20260928` 与
  > `scripts/inject_chrome.py.bak-plancard-20260928` 是改动前原件；而
  > `README.md.bak-plancard-20260928` 与 `scripts/check-selectors.mjs.bak-selectors-20260928`
  > 是**事后重建版**（改动前字节没落盘），文件头各自注明，别当原件用。

## 子代理下拉面板：「展开更多」矮卡片的归属与判据

会话头 chip 点开的那张子代理面板由 DSH 的 `dsh-client-ui-subagent` 渲染。**折叠交互和卡片本体属于
`dsh-cursor-modes`**，皮肤只管这张卡片长什么样。

分工（现状）：

| 谁 | 做什么 | 落在哪 |
| --- | --- | --- |
| `dsh-cursor-modes` | 收行（`[data-dcm-collapsed]`）、出卡（`button.dcm-expand-more`）、写卡上的字与箭头、给 `window.__dcmPanelStats()` 出统计、用 `<style data-dcm-panel-css>` 放自己的中性基线样式 | 插件仓库 |
| 皮肤 | 只给一条外观规则 `body .dcm-expand-more` | `lib/client.js` 的 `COLUMBINA_CHROME_CSS` |

皮肤侧那一条规则（判据全在这条规则的形状上）：

- 带 `body` 前缀 —— 压过插件自己的中性基线，两张表谁先落地都赢。
- 几何：`flex:0 0 auto`、宽 100%、高 30px（`min-height` 同值）、圆角 7px、`padding:0 7px 0 9px`、
  `margin:2px 0`；内容 `display:flex` 居中、`gap:6px`、`font-size:12px`。
- 颜色只走令牌：底 `color-mix(in srgb, var(--columbina-select-hover, rgba(158,197,255,.14)) 45%, transparent)`，
  文字 `color:inherit`，箭头 `currentColor`；不新增硬编码色。
- 卡上的文字（「展开更多」/「收起」）与箭头方向由插件写，皮肤不碰 `.dcm-expand-more-text` 的内容。
- 自检：`rg -n 'dcm-' lib/client.js` 只该命中这一条 CSS 规则，皮肤侧不该再有折叠相关的 JS。

探针按这套名字验，不用哈希类名：

- 面板 = 含 `[role="treeitem"][aria-level]` 的 `[role="tree"]`（侧栏也是 `role=tree`，但没有
  `aria-level`，所以排除掉）；顶层行 = `aria-level` 最小的那一层。
- 折叠行 = `[data-dcm-collapsed]`；卡片 = `[data-dcm-expand-more]`；文字 span = `.dcm-expand-more-text`；
  卡片样式表 = `style[data-dcm-panel-css]`；统计对象 = `window.__dcmPanelStats()`。
- 上面这些名字全由插件写，皮肤只读不改。名字对不上，探针报红：
  `tools/panel_state_probe.cjs`、`tools/panel_stress_probe.cjs`、`tools/panel_shot.cjs`、
  `tools/panel_glass_probe.cjs`、`tools/row_left_trial.cjs`。
- 折叠的观察器（`document.body` 只看 `childList`、面板根只看 `data-state`、重入守卫 + rAF 合并 + 熔断）
  也在插件侧，本仓库不重复实现。

**行左边缘收齐**（皮肤侧几何，仍然有效）：行原本在面板内容盒左侧留 20px 空白（顶层 `.ZKlsPq_node` 的
`margin-left:-2px` + 行 `padding-left:9px` + 叶子行的空占位 `.ZKlsPq_disclosureSpace` 14px + 行 flex
`gap:6px` − 点击区自身 `margin-left:-7px` = 20px），于是悬停底色与状态点从 457 起、卡片却从 437 起。
皮肤侧把顶层 `.ZKlsPq_menuBody > .ZKlsPq_node` 的负 margin 归零、行 `padding-left`/`gap` 归零、叶子行的
空 disclosure 占位宽度归零，点击区 `padding-left:16px`（14px 箭头槽 + 2px 余量）；**只有真有箭头的行**用
`:has(> button.ZKlsPq_disclosure)` 换成 `margin-left:-14px`，把箭头收回填充区左侧。层级缩进不动
（在 `.ZKlsPq_children{margin-left:18px;padding-left:4px}` 上），所以 `aria-level≥2` 仍然逐级缩进。
实测：行盒 / 悬停底色 / 卡片三者左边缘都是面板内容盒的 437，右边缘都是 767。

> `ponytail:` 皮肤这条外观规则依赖插件的类名与属性名（`dcm-expand-more` / `data-dcm-expand-more`）。
> 插件改名，皮肤就**静默失去外观**（卡片退回插件的中性基线，不报错）；报警器是
> `tools/panel_stress_probe.cjs`（有在跑却找不到卡片 ⇒ `A: no card on the running panel`）与
> `tools/panel_state_probe.cjs`（卡片几何 / 左边缘对齐断言）。`tools/panel_glass_probe.cjs` 只打印
> 卡片外观读数，不判红。
>
> `ponytail:` **行左边缘那组覆盖吃 DSH 的行盒子几何**（`.ZKlsPq_row` 的 `padding-left`/`gap`、
> `.ZKlsPq_disclosureSpace` 的宽度、`.ZKlsPq_clickarea` 的负 margin 与 `padding-left`）。DSH 改行内边距或
> 披露位结构，行与卡片就会重新错开——由 `panel_state_probe` 的 `synth_row_fill_left` /
> `synth_card_left_edge` / `synth_row_card_aligned` 三条断言报红，别靠肉眼。

## 安装

```powershell
npx --yes @deepseek-ai/dsh plugin --profile web add -w "d:\cursor编程文件\工作区1相关\工作区1\具体项目\dsh-colombia-skin"
npx --yes @deepseek-ai/dsh web --port 3080
```

## 升级巡检（2026-09-26 加）

harness 升级会让哈希类名改名、甚至只改大小写，皮肤的饰件 CSS 会静默失效（面板退回原生不透明）。升级后跑一次：

    node scripts/check-selectors.mjs

它把 lib/client.js 里引用的哈希类名拿去当前 harness 产物里对，有失效就 FAIL 并列出来。本次修掉的：

- qSYN7G_groupTitleRow / qSYN7G_groupTitle -> 现在构建里是 qSYn7G_...（大小写变了），设置页折叠行（会话插件/全局插件）因此一直不透明。
- nyYjTG_split -> 该类已从模块里删掉，改用 nyYjTG_fileIcon（同一模块的现存类）。

> 2026-09-28 补：上面两条当时只改在产物 `lib/client.js` 里，生成器 `scripts/inject_chrome.py`
> 还留着旧名字 —— 再跑一次 `inject_chrome.py` 就会把失效选择器写回产物（两条规则静默失效）。
> 现已把生成器同步到产物：生成前后 `lib/client.js` 只有本次新增规则一处差异（diff 校验过）。
> 巡检时请以生成器为准（`inject_chrome.py` + `check-selectors.mjs` 都要绿）。
