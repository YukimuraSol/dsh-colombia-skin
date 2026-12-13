# ponytail: inject Columbina chrome CSS into client.js (wallpaper kept; no desktop pet)
"""Patch lib/client.js with bubble/composer chrome, plan panel skin, corner marks."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CLIENT = ROOT / "lib" / "client.js"

CHROME_CSS = r"""
/* Page frost is the wallpaper token wash (shadeTokens). Do not override
   --dsw-alias-bg-* or sidebar-fill here — that strips the glass off the canvas.
   Only code fences, the composer input, and the presented file card are a thinner frost. */
body[data-dsh-columbina] {
  --columbina-line: rgba(186, 214, 255, 0.5);
  --columbina-pink: rgba(232, 180, 212, 0.5);
  --columbina-glass: rgba(14, 22, 42, 0.78);
  --columbina-glass-strong: rgba(12, 20, 40, 0.88);
  --columbina-code: rgba(11, 16, 32, 0.08);
  --columbina-input: rgba(11, 16, 32, 0.24);
  /* Floating menus and popovers (background jobs, subagent cards, the "/" palette,
     model picker, schedule, …) all paint with --dsw-specific-menu, which the theme
     defines as --dsw-alias-bg-layer-3 — a solid skin color, so they stayed opaque.
     !important beats the theme's inline token value; only this token is overridden,
     never bg-layer-3 itself (that would flatten every card).
     Values below are measured on 0.1.7: the popover paints its fill + blur on the
     SURFACE's ::before (the element itself stays transparent, and DSH already supplies
     the blur — blur(40px) saturate(1.5) on .l8Yn8G_menu::before), so the alpha here is
     the only thing that decides whether the art shows through. 0.86 read as a solid
     slab next to the skin's other glass (composer 0.24, sidebar 0.30, bubble glass
     0.78); 0.62 keeps popover text legible while the wallpaper stays visible. */
  --columbina-menu: rgba(14, 22, 42, 0.62);
  /* Sticky menu group headers paint the same token to occlude rows scrolling under
     them, so they get the near-opaque variant. */
  --columbina-menu-solid: rgba(14, 22, 42, 0.97);
  /* Selected / hovered cells (settings nav, row and button hovers) — same alpha as the
     catalog's --dsw-alias-interactive-bg-active / -hover, in the skin hue. */
  --columbina-select: rgba(158, 197, 255, 0.24);
  --columbina-select-hover: rgba(158, 197, 255, 0.14);
  /* One notch thinner than the input glass, for big surfaces that already sit on a stack of
     translucent ancestors (chat stream 0.22 + app frame 0.22, or settings modal 0.42 inside
     the 0.30 sidebar): at 0.24 those reads as a solid tint and the wallpaper's shapes stop
     showing. 62% of --columbina-input ≈ 0.149 alpha, same hue as the active skin — measured
     on attach 3080: the plan card face goes from 54% covered to ~46%, wallpaper visible. */
  --columbina-card: rgba(11, 16, 32, 0.15);
  /* Trace rows (思考 / 工具调用 / tool names / one-line summaries), timestamps and
     other non-body text sit straight on the wallpaper, where the secondary and
     tertiary label roles read muddy over the art. Each skin lifts its own hue one
     notch; body copy (label-primary) is left alone. */
  --columbina-label-secondary: #bccce4;
  --columbina-label-tertiary: #94a9cc;
  /* Composer dock strips stacked above the input — queued/steer messages
     (ui-conversation ._7yHdaG_panel), the todo panel (.lXshSW_root) and the goal bar
     (ui-goal .nLMEza_bar) — paint --dsw-specific-tip, another solid token the skin
     never covered. Give them the composer card's glass so the stack reads as one. */
  --dsw-specific-tip: var(--columbina-input) !important;
  --dsw-specific-menu: var(--columbina-menu) !important;
  --dsw-alias-label-secondary: var(--columbina-label-secondary) !important;
  --dsw-alias-label-tertiary: var(--columbina-label-tertiary) !important;
  --dsw-specific-input-major: rgba(11, 16, 32, 0.24) !important;
  --dsw-alias-markdown-code-block: rgba(11, 16, 32, 0.08) !important;
  --dsw-alias-markdown-code-block-banner: rgba(11, 16, 32, 0.08) !important;
  --dsw-alias-markdown-inline-code: rgba(11, 16, 32, 0.20) !important;
  /* These three roles are already in the skin catalog (SKINS below), but the catalog
     values never reach the page: the native theme re-declares them on
     body[data-ds-dark-theme], and a declaration on the element itself shadows anything
     inherited from the theme layer. Measured on the live page: computed
     --dsw-alias-interactive-bg-hover = #ffffff14, --dsw-specific-sidebar-nav-item-active
     = #43454a, -hover = #2c2c2e, and the body style attribute carries only the four
     wallpaper tokens — i.e. the trio is native, not skin. Re-declare them on body from
     the stylesheet, where !important outranks the native rule.
     Why it matters: #ffffff14 is the white wash every row and button hover paints, and
     over the pink art it reads as a salmon band (e.g. under a file path in the changes
     card); #43454a is the bright neutral on the selected settings nav cell.
     --dsw-alias-bg-module-platform (#353638) is not in the catalog at all: it fills the
     settings selects (完全权限 / 中文 / 标准 / 详细 / PTC 模式), the font stepper, the
     selected 外观 cube, segmented tabs and tags. Give it the skin control glass.
     Tokens only — never --dsw-alias-bg-layer-* (that flattens the canvas frost). */
  --dsw-alias-bg-module-platform: var(--columbina-input) !important;
  --dsw-alias-interactive-bg-hover: var(--columbina-select-hover) !important;
  --dsw-specific-sidebar-nav-item-active: var(--columbina-select) !important;
  --dsw-specific-sidebar-nav-item-hover: var(--columbina-select-hover) !important;
  /* 编辑区头部两个控件的背衬不在这里给令牌：V0 的 --columbina-surface（0.94）已被
     实测否掉，改成无底 + 细边 + 浅字，见下方那条规则。 */
}
/* --columbina-card 的三套色相版（≈0.149）：Chromium 111+ / 现代 CEF 走这条，老引擎跳过
   @supports 里的声明，留在上面那条固定 rgba 上 —— 观感一样是半透明深色玻璃。
   为什么不用"先 rgba、后 color-mix"的同属性兜底：自定义属性不认的那种写法在老引擎里照样
   生效，var() 替换出来的 color-mix 会让用它的 background 在**计算期**失效（IACVT）；那时
   后面的声明已经赢下层级，整条 background 会退回 transparent —— 反而比不做兜底更糟。
   所以兜底只能落在令牌这一层，并且要靠 @supports 把 color-mix 关在支持它的引擎里。 */
@supports (color: color-mix(in srgb, red, transparent)) {
  body[data-dsh-columbina] {
    --columbina-card: color-mix(in srgb, var(--columbina-input) 62%, transparent);
  }
}
body[data-dsh-columbina="columbina-damselette"] {
  --columbina-code: rgba(20, 14, 26, 0.08);
  --columbina-input: rgba(20, 14, 26, 0.24);
  --columbina-menu: rgba(30, 22, 38, 0.62);
  --columbina-menu-solid: rgba(30, 22, 38, 0.97);
  --columbina-select: rgba(200, 154, 208, 0.22);
  --columbina-select-hover: rgba(232, 180, 212, 0.14);
  --columbina-label-secondary: #dcc5d8;
  --columbina-label-tertiary: #b8a2b9;
  --dsw-specific-input-major: rgba(20, 14, 26, 0.24) !important;
  --dsw-alias-markdown-code-block: rgba(20, 14, 26, 0.08) !important;
  --dsw-alias-markdown-code-block-banner: rgba(20, 14, 26, 0.08) !important;
  --dsw-alias-markdown-inline-code: rgba(20, 14, 26, 0.20) !important;
}
body[data-dsh-columbina="columbina-frost"] {
  --columbina-code: rgba(7, 20, 28, 0.08);
  --columbina-input: rgba(7, 20, 28, 0.24);
  --columbina-menu: rgba(9, 25, 33, 0.62);
  --columbina-menu-solid: rgba(9, 25, 33, 0.97);
  --columbina-select: rgba(122, 212, 232, 0.24);
  --columbina-select-hover: rgba(122, 212, 232, 0.14);
  --columbina-label-secondary: #b6dae4;
  --columbina-label-tertiary: #8fbac7;
  --dsw-specific-input-major: rgba(7, 20, 28, 0.24) !important;
  --dsw-alias-markdown-code-block: rgba(7, 20, 28, 0.08) !important;
  --dsw-alias-markdown-code-block-banner: rgba(7, 20, 28, 0.08) !important;
  --dsw-alias-markdown-inline-code: rgba(7, 20, 28, 0.20) !important;
}
/* 编辑区头部的两个控件（文件路径输入框 / 预览-编辑切换）。
   同一处、同一条判据（字压在壁纸亮部上，逐字形采样）的三次取向实测：
   · V0（2026-11-21 上午）背衬 0.94 近不透明，文字仍是组件原生深色 → 深底 + 深字读不出来，
     用户侧读成「一整条实心带把控件遮住」，否决。
   · V3 全透明 + 浅色字 → 带子确实没了，但字压在壁纸亮部（背后均值 RGB 122,146,165）
     上逐字形只有 2.34:1（1359）/ 2.36:1（1700），远低于 AA 的 4.5:1，也否决。
   · 定稿 0.42 中等强度暗底 + 浅色字：暗底只压掉一半壁纸（画仍透得出来），
     字与合成后的底约 5~7:1；0.94 那种「整块板」的观感不再出现。
   选择器只认组件自己命名的稳定子串，不写 nArs4W_ 这种随构建轮换的 hash 前缀；
   [data-dockkit-pane] 是右侧面板根节点的布尔属性（attach 实测全库一处），
   不会外溢到别的面板。 */
body[data-dsh-columbina] [data-dockkit-pane] [class*="editorPathInput"],
body[data-dsh-columbina] [data-dockkit-pane] [class*="editorModeToggle"] {
  background: rgba(11, 16, 32, 0.42) !important;
  border-color: rgba(186, 214, 255, 0.28) !important;
  border-radius: 6px !important;
}
/* 文字落到浅色：输入框取 DSH 的主体文字令牌，切换按钮取皮肤自己的次级文字，
   选中态再抬一档，保证压在壁纸亮部也读得出。 */
body[data-dsh-columbina] [data-dockkit-pane] [class*="editorPathInput"] {
  color: var(--dsw-alias-label-primary, #eef4ff) !important;
}
body[data-dsh-columbina] [data-dockkit-pane] [class*="editorModeButton"] {
  color: var(--columbina-label-secondary, #bccce4) !important;
}
body[data-dsh-columbina] [data-dockkit-pane] [class*="editorModeActive"] {
  color: var(--dsw-alias-label-primary, #eef4ff) !important;
}
/* The palette, model picker and settings list mark sections with position:sticky
   headers painted in the menu color; translucent would let the scrolling rows show
   through, so those keep the near-opaque variant of the same tint. */
body[data-dsh-columbina] [class*="_groupTitle"] {
  background-color: var(--columbina-menu-solid) !important;
}
/* The blanket rule above also catches the settings plugin-inventory group headers
   (dsh-client-ui-settings-plugin-inventory  / _groupTitle, i.e.
   会话插件 / 全局插件). Nothing scrolls under those inside the settings panel, so the
   near-opaque occlusion variant only paints a solid slab on the panel frost. */
body[data-dsh-columbina] [data-plugin-panel] [class*="_groupTitle"] {
  background-color: transparent !important;
}
/* 插件管理页 (dsh-client-ui-plugin-manager) —— 用户报的两个问题：
   A. 上面那条通配 `[class*="_groupTitle"]` 也命中了插件页的分组标题（.X_2TxG_groupTitle，
      「官方」/「已安装」）。attach 实测：computed background-color = rgba(14,22,42,0.97)
      —— 一块近不透明的实心板。但那两行分组标题 **不是吸顶的**（attach 实测整个
      [data-plugin-panel] 子树里 position:sticky 的元素数 = 0，面板自己是 overflow:auto），
      没有任何东西从下面滚过去需要遮挡，实心板纯属误伤。
   B. 整个插件页从未被皮肤覆盖：attach 实测 [data-plugin-panel] 的
      background = rgba(0,0,0,0) / backdrop-filter = none，面板直接压在壁纸上，字看不清。
   锚点用 data-plugin-panel（组件自己设的布尔属性），**不用 X_2TxG 这种会随构建轮换的 hash**
   —— 这正是上面那条补救的缺陷：它只救了设置页。
   注意：data-plugin-panel 全库只有一处（ui-plugin-manager 的 PluginManagerPage），
   所以这条规则不会外溢到别的面板。
   填色改用 frame 自己的令牌 --dsw-alias-bg-base（2026-10-15 改；此前取 --columbina-glass 0.78）。
   理由：.pI_x6G_frame 的 background 就是 var(--dsw-alias-bg-base)（dsh-client-ui-layout/lib/client.js:73），
   而 centerCol 没有任何自己的背景规则、透出 frame 的令牌值 —— 面板用同一个令牌才是真正
   「和中间栏同一层」，而不是碰巧当前解析值相同；写死 0.22 会随皮肤/主题失配。
   ⚠️ 代价（用户已知悉并选择）：0.22 比原来的 0.78 薄 → 面板内文字对比度下降。
   旧的实测对比度（按截图像素、最坏像素即壁纸最亮处，保留供后人参考）：
     0.42 -> 标题 4.19 / 描述 2.99 / 计数 1.18
     0.58 -> 标题 6.26 / 描述 3.97 / 计数 1.77
     0.78 -> 标题 10.59 / 描述 5.66 / 计数 2.99   <- 旧选择：正文过 AA(4.5)
   0.42 时描述文字 2.99 仍读不清（用户原话「字都看不清」），旧代码因此取 0.78。
   计数 (label-caption, 灰) 三种档位都到不了 4.5 —— 那是 DSH 自己的 caption 角色色，
   皮肤不改 label-caption（全皮肤一致），这里如实记录为已知不足。 */
body[data-dsh-columbina] [data-plugin-panel] [class*="_groupTitle"],
body[data-dsh-columbina] [data-plugin-panel] [class*="_groupTitleRow"] {
  background-color: transparent !important;
}
body[data-dsh-columbina] [data-plugin-panel] {
  background: var(--dsw-alias-bg-base) !important; /* ★ 与 .pI_x6G_frame 共用同一个令牌 */
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}
/* 面板内的卡片。原生 .X_2TxG_card 自己不填色（computed transparent），悬停才画
   --dsw-alias-interactive-bg-hover。给它薄一档的 --columbina-card，悬停保持皮肤已改色相的
   那档（与计划卡 / 设置分组框同一族）。卡片图标块与卡片网格本身原生透明，不动。
   用 data-plugin-package / data-plugin-item 这两个组件属性当钩子，同样避开 hash。 */
body[data-dsh-columbina] [data-plugin-panel] [data-plugin-package],
body[data-dsh-columbina] [data-plugin-panel] [data-plugin-item] {
  background: var(--columbina-card) !important;
}
body[data-dsh-columbina] [data-plugin-panel] [data-plugin-package]:hover,
body[data-dsh-columbina] [data-plugin-panel] [data-plugin-item]:hover {
  background: var(--columbina-select-hover) !important;
}
/* 插件自己的配置卡片：dsh-boot-animation 的 .dshba-card（插件面板里「启动动画」展开后那张）。
   它按 DSH 自带 PluginCard 的规格画 --dsw-alias-bg-layer-3，暗色下 = --dsw-static-neutral-bluish-850
   (#353638)。attach 实测：整个 [data-plugin-panel] 子树里**只有这一个**元素画了非透明底色
   （bg = rgb(53,54,56)、backdrop = none），压在磨砂面板上就是一块实心灰板。
   皮肤文档明说不改 layer-3 本身（会把画布玻璃压平），所以按上面 _y_rQq_group 的同一做法
   在这张卡上换成薄一档的 --columbina-card + blur(16px) saturate(1.15)（它背后是 0.78 的面板玻璃）。
   dshba- 是插件手写的稳定前缀（不是构建 hash），.dshba-head 自己透明、不动。 */
body[data-dsh-columbina] [data-plugin-panel] [class*="dshba-card"] {
  background: rgba(11, 16, 32, 0.15) !important; /* color-mix 降级兜底，见 --columbina-card */
  background: var(--columbina-card) !important;
  backdrop-filter: blur(16px) saturate(1.15);
  -webkit-backdrop-filter: blur(16px) saturate(1.15);
}
/* 插件详情页的「插件列表」面包屑按钮（dsh-client-ui-plugin-manager 的 .X_2TxG_crumb）。
   用户报：「这个控件（字）应该常亮，不要只有悬停的时候才亮，不然看不见」。
   原生规则：默认 color: var(--dsw-alias-label-tertiary)（皮肤下解析 = #94a9cc，暗一档），
   :hover 才换成 var(--dsw-alias-label-primary)（#f9fafb）。
   attach 4000 实测（headless CDP，非悬停）：computed color = rgb(148,169,204)，正好等于
   --dsw-alias-label-tertiary 的解析值；鼠标移上去才变 rgb(249,250,251)。
   → 把默认态直接提到 primary（皮肤不动 label-primary，全皮肤一致），原生 :hover 规则保持原样，
     于是「常亮」，且悬停不再有颜色跳变（反馈只剩 focus-visible 的描边）。
   锚点用 [data-plugin-panel]（组件自己设的布尔属性，不是会随构建轮换的 X_2TxG hash）：
   全库有 4 个包用到 _crumb —— conversation 的会话面包屑 / directory-picker-browse 的路径
   面包屑 / input-trigger 的菜单钻取面包屑 / plugin-manager 的这个返回按钮；前三者都在各自的
   panel 之外，实测插件面板子树里的 _crumb 元素**只有这一个**。
   ⚠️ 所以不要写裸的 [class*="_crumb"]：那会把会话页 / 目录选择器 / 菜单钻取一起点亮。 */
body[data-dsh-columbina] [data-plugin-panel] [class*="_crumb"] {
  color: var(--dsw-alias-label-primary) !important;
}
/* Session-list hover preview — DSH's HoverCard primitive (dsh-client-ui-primitives
   HoverCard.module.css), hashed into the web frontend bundle as .HoverCard. Its CSS
   hardcodes --dsw-hovercard-bg: #2C2C2E ON THE CARD ("figma value, light/dark identical,
   so a component-level variable, not a theme token"), and an element's own declaration
   beats anything inherited from body — exactly why the --dsw-specific-menu family never
   reached it. Override the variable on the card itself; the inline
   --dsh-hover-preview-fade hook is the build-independent way to hit the same node when
   the hash rotates (it is set by the component, not the build). */
body[data-dsh-columbina] [style*="--dsh-hover-preview-fade"] {
  --dsw-hovercard-bg: var(--columbina-menu) !important;
  --dsw-alias-hovercard-bg: var(--columbina-menu) !important;
  border: 1px solid var(--columbina-line) !important;
  backdrop-filter: blur(12px) saturate(1.05);
  -webkit-backdrop-filter: blur(12px) saturate(1.05);
}
/* Settings 外观 cube: the selected state keeps the native neutral border
   (--dsw-static-neutral-bluish-400, a light grey). Line it with the skin.
   Outline buttons (打开配置文件 …) carry the native white-16% border: same family. */
body[data-dsh-columbina] ._8HJdBW_selected,
body[data-dsh-columbina] .D8qCfW_outline {
  border-color: var(--columbina-line) !important;
}
/* Only real message bubbles — NEVER whole stream roots (that clips content).
   DSH's tooltip flyout is classed _bubble_* too: leave it out. Forcing position:relative
   on it drops a fixed flyout into the composer's flow, so every hover re-lays the row
   out under the cursor (show → cursor unhovers → hide → show … = severe flicker). */
body[data-dsh-columbina] [class*="bubble"]:not([role="tooltip"]) {
  position: relative;
  overflow: visible !important;
  box-sizing: border-box !important;
  padding: 10px 14px !important;
  border: 1px solid var(--columbina-line) !important;
  border-radius: 14px !important;
  box-shadow:
    0 0 0 1px rgba(158, 197, 255, 0.1) inset,
    0 6px 20px rgba(8, 16, 40, 0.28) !important;
  background: var(--columbina-glass) !important;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}
/* User bubble only. Darkness is the [class*="bubble"] glass (0.78); don't fade that rule. */
body[data-dsh-columbina] [class*="userRow"] [class*="bubble"] {
  border-color: var(--columbina-pink) !important;
  background: rgba(14, 22, 42, 0.32) !important;
  background-color: rgba(14, 22, 42, 0.32) !important;
}
body[data-dsh-columbina] [class*="Sxvs8a_body"] {
  overflow: visible !important;
  padding: 4px 2px !important;
}
/* Outer seat stays transparent — native uV2eYG_card is the only input shell */
body[data-dsh-columbina] [data-composer-seat],
body[data-dsh-columbina] [class*="composerSeat"] {
  border: none !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  background: transparent !important;
  overflow: visible !important;
}
body[data-dsh-columbina] [class*="uV2eYG_card"] {
  border: 1px solid var(--columbina-line) !important;
  border-radius: 22px !important;
  background: var(--columbina-input) !important;
  box-shadow: 0 8px 24px rgba(8, 16, 40, 0.35) !important;
}
/* Subagent-dropdown rows: remove the 20px blank that sat left of every row.
   ponytail: this hardcodes DSH's row box geometry (dsh-client-ui-subagent CSS module
   .l8Yn8G_row / .l8Yn8G_clickarea / .l8Yn8G_disclosure*). It reads the boxes live and the
   panel_state_probe row_left checks turn red if DSH re-words them; the nesting indent is
   NOT touched (it lives on .l8Yn8G_children{margin-left:18px;padding-left:4px}), so
   aria-level>=2 still steps in.
   Measured on 0.1.7: the row's left offset was node margin-left -2px (DSH indents only
   the TOP level: .l8Yn8G_menu > * / .l8Yn8G_menuBody > .l8Yn8G_node) + row padding-left 9px +
   the 14px disclosure slot (empty .l8Yn8G_disclosureSpace on a leaf row) + the 6px flex
   gap - the click area's own margin-left -7px = 20px, which put the hover fill at 457
   while the card (and the panel's content box) start at 437.
   Now: fill = row box = 437..767 on leaf AND expandable rows; the disclosure keeps its
   14px slot but it is pulled back into the fill's left padding (16px = 14px chevron + 2px
   clearance), so the status dot, title, tok/duration and the right-hand chevron keep their
   existing positions. gap:0 is safe: a row has exactly these two flex children. */
body[data-dsh-columbina] .l8Yn8G_menu > .l8Yn8G_node,
body[data-dsh-columbina] .l8Yn8G_menuBody > .l8Yn8G_node {
  margin-left: 0 !important;
}
body[data-dsh-columbina] .l8Yn8G_row {
  padding-left: 0 !important;
  gap: 0 !important;
}
body[data-dsh-columbina] .l8Yn8G_row > .l8Yn8G_disclosureSpace {
  width: 0 !important;
  margin: 0 !important;
}
body[data-dsh-columbina] .l8Yn8G_clickarea {
  margin-left: 0 !important;
  padding-left: 16px !important;
}
/* only a row that really has a chevron pays for its 14px slot */
body[data-dsh-columbina] .l8Yn8G_row:has(> button.l8Yn8G_disclosure) > .l8Yn8G_clickarea {
  margin-left: -14px !important;
}
/* Session-header meta triggers — "N 个子智能体，正在运行" (dsh-client-ui-subagent
   .l8Yn8G_switcherTrigger, body[data-dsh-columbina] .l8Yn8G_ancestorSwitcherTrigger) and "N 个后台任务" (dsh-client-ui-jobs ) — idle at
   label-tertiary and only reach label-secondary on hover, so at rest they read much
   darker than their own hover state on the art. Paint the idle state at the hover
   role so both match. (.l8Yn8G_switcherTrigger is already label-primary: left alone.) */
body[data-dsh-columbina] .l8Yn8G_switcherTrigger, body[data-dsh-columbina] .l8Yn8G_ancestorSwitcherTrigger {
  color: var(--columbina-label-secondary) !important;
}
/* Frost sits on ::before, never on the card itself. backdrop-filter turns an element
   into the containing block for fixed descendants, and DSH renders its tooltip flyout
   inside this card with viewport coordinates: with the filter on the card the tooltip
   lands ~400px away from the button it belongs to. */
body[data-dsh-columbina] [class*="uV2eYG_card"]::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  pointer-events: none;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}
/* 本轮文件改动 card. Hash from dsh-client-ui-deliverables (nyYjTG_*).
   Same frost as uV2eYG_card — do not invent a second alpha.
   Exact class: [class*="nyYjTG_file"] also hits fileBody/fileIcon/fileName.
   Split is the solid 打开/chevron chip. Icon chip shares the card fill;
   clear it or it stays a dark square on the frost. */
body[data-dsh-columbina] .nyYjTG_file,
body[data-dsh-columbina] .nyYjTG_file:hover,
body[data-dsh-columbina] .nyYjTG_fileIcon {
  background: var(--columbina-input) !important;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}
body[data-dsh-columbina] .nyYjTG_fileIcon {
  background: transparent !important;
  background-color: transparent !important;
}
/* 本轮文件改动 card (dsh-client-ui-deliverables .hz8-rW_card — "已编辑 N 个文件"): the shell
   already reads the frosted --dsw-alias-bg-layer-1, but its 60px header and the tile paint
   --changes-fill, which the bundle re-declares under body[data-ds-dark-theme] as
   --dsw-static-neutral-850: a solid dark-grey slab (the 实心暗色卡). That variable is
   element-local on the card, so override it there and the header/tile/hover text pick up
   the skin chip glass, exactly like .nyYjTG_file next door. The row hover rides
   --dsw-alias-interactive-bg-hover, which the token block above already re-hued. */
body[data-dsh-columbina] .hz8-rW_card {
  --changes-fill: var(--columbina-input) !important;
  --changes-hover: var(--columbina-select-hover) !important;
  border-color: var(--columbina-line) !important;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}
/* 计划卡片 (dsh-client-ui-plan 的 PlanCards —— 聊天流里「计划 · Markdown」+「打开」那张):
   和上面的改动卡同一个坑。bundle 在 body[data-ds-dark-theme] 下把卡片自己身上的
   --plan-card-fill 重写成 --dsw-static-neutral-850 (#212123)，而图标块 .k74WwW_cardIcon
   画的是同一个变量 —— 壁纸着色 (shadeTokensInner) 只覆盖 bg-base / layer-1 / layer-2 /
   sidebar-fill，静态中性色不在名单里，于是整张卡连图标块是一块实心深灰板。
   attach 3080 暗色实测：卡片 background = rgb(33,33,35)、backdrop-filter = none，而同一
   条会话里的 .hz8-rW_card 已经是 rgba(11,16,32,0.34) + blur(10px)。变量声明在卡片元素
   自己身上，所以在卡片上覆盖成玻璃 + 皮肤描边。用量了参照物之后定的那档：卡片背后已经压着
   聊天流 0.22 + 应用框 0.22（attach 实测卡片自身 0.24 时整栈覆盖 54%，壁纸的形基本看不见），
   所以填色取薄一档的 --columbina-card（≈0.149），毛玻璃用 blur(16px) saturate(1.15) ——
   同族但比 composer 的 blur(10px) 更"磨砂"，壁纸透过来仍能看出形状。
   悬停那档原生也是实心 (--dsw-static-neutral-800)，而这条 hover 是整块背景替换（不是叠一层），
   所以给皮肤色相里同一档实心感的 --columbina-select（0.24 蓝），悬停时卡片会收紧一档。 */
body[data-dsh-columbina] .k74WwW_card {
  --plan-card-fill: rgba(11, 16, 32, 0.15) !important; /* color-mix 降级兜底，见 --columbina-card */
  --plan-card-fill: var(--columbina-card) !important;
  --plan-card-hover: var(--columbina-select) !important;
  border-color: var(--columbina-line) !important;
  backdrop-filter: blur(16px) saturate(1.15);
  -webkit-backdrop-filter: blur(16px) saturate(1.15);
}
/* 计划卡右侧的「打开」芯片：和 composer 的 + / 回到最新那族一样，是压在已经玻璃化的
   卡片上的实心芯片（原生 --dsw-alias-button-floating-fill = #2c2c2e），换成同款芯片玻璃
   （同一族规则见下面的 "Solid chips sitting on already-frosted chrome"）。 */
body[data-dsh-columbina] .k74WwW_cardOpen {
  background: var(--columbina-input) !important;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}
/* 设置 → 侧边卡片 (dsh-better-sidebar 0.21.1 的 ._2vuxea_* 板块): 插件本身全用
   --dsw-alias-* 令牌，唯独分组框画 --dsw-alias-bg-layer-3。壁纸着色只把 bg-base /
   layer-1 / layer-2 / sidebar-fill 换成半透明 rgba，layer-3 故意不动（皮肤文档：动它会把
   画布玻璃压平），所以设置弹窗（layer-2 玻璃）里的分组框一直是一块实心 #353638。
   attach 3080 暗色实测：._y_rQq_group background = rgb(53,54,56)、border 12% 白、
   backdrop = none。分组框自己换成薄一档的 --columbina-card + blur(16px) saturate(1.15)
   + 皮肤描边（它背后是 0.42 的设置弹窗叠 0.30 侧边栏，0.24 那档会读成实心色块）；
   卡片网格本身是透明的（悬停吃已改色相的 --dsw-alias-interactive-bg-hover），图标块与
   开关轨道画 layer-2 早已是玻璃 —— 都不动。 */
body[data-dsh-columbina] ._y_rQq_group {
  background: rgba(11, 16, 32, 0.15) !important; /* color-mix 降级兜底 */
  background: var(--columbina-card) !important;
  border-color: var(--columbina-line) !important;
  backdrop-filter: blur(16px) saturate(1.15);
  -webkit-backdrop-filter: blur(16px) saturate(1.15);
}
/* 同一板块里还画 layer-3 的控件（一屏或一次点击可见）：分组框里的「自动检测」下拉
   (_2vuxea_selectAnchor)、齿轮「功能设置」弹窗的行 (_2vuxea_popupRow)、CSS 文本框
   (_2vuxea_cssTextArea) 与「打开方式」输入框 (_2vuxea_openWithEditorInput /
   _openWithEditorTemplate)。同一个变量、同一个坑，按设置页控件那族的做法只换底色
   （--dsw-alias-bg-module-platform 那条规则同样只换底色，中性描边留着）。开关的 ON 滑块
   也画 layer-3，但那是压在品牌色轨道上的不透明底色，本来就该实心 —— 不动。 */
body[data-dsh-columbina] ._y_rQq_groupSelect,
body[data-dsh-columbina] ._y_rQq_navSelect,
body[data-dsh-columbina] ._y_rQq_popupRow,
body[data-dsh-columbina] ._y_rQq_cssTextArea,
body[data-dsh-columbina] ._y_rQq_openWithEditorInput,
body[data-dsh-columbina] ._y_rQq_openWithEditorTemplate {
  background: var(--columbina-input) !important;
}
/* Solid chips sitting on already-frosted chrome. Exact hashes from
   sidebar hHd-Xa_newSession, InputBar uV2eYG_add, ChatView EvIC1a_toBottom.
   Collapsed new-session is already transparent — leave it. */
body[data-dsh-columbina] .hHd-Xa_root:not(.hHd-Xa_collapsed) .hHd-Xa_newSession,
body[data-dsh-columbina] .hHd-Xa_root:not(.hHd-Xa_collapsed) .hHd-Xa_newSession:hover,
body[data-dsh-columbina] .uV2eYG_add,
body[data-dsh-columbina] .uV2eYG_add:hover:not(:disabled),
body[data-dsh-columbina] .EvIC1a_toBottom,
body[data-dsh-columbina] .EvIC1a_toBottom:hover {
  background: var(--columbina-input) !important;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}
/* 原生 dockkit 标签栏（dsh-web-frontend 的 _tabActive_6nhg2_346 / _1s7ij_346）：
   激活标签画 --dsw-alias-markdown-tag，暗色 = --dsw-static-neutral-bluish-850
   (#2c2c2e) 的不透明中性灰 —— 压在磨砂面板上就是一块永远实心的灰板。皮肤只改了
   它的 hover（--dsw-alias-interactive-bg-hover，见上面的 --columbina-select-hover），
   这条换成皮肤「选中」那一档，色相/透明度与 hover 成对。用 data-dockkit-tab +
   aria-selected 当钩子，躲开会随构建轮换的 class hash。 */
body[data-dsh-columbina] [data-dockkit-tab][aria-selected="true"] {
  background: var(--columbina-select) !important;
}
/* Code fences: thinner than .20 navy, which still read as a dark slab on the wallpaper. */
body[data-dsh-columbina] .md-code-block,
body[data-dsh-columbina] .md-code-block pre,
body[data-dsh-columbina] pre[class*="_plain_"],
body[data-dsh-columbina] [data-code-block-banner],
body[data-dsh-columbina] [class*="_banner_"][data-code-block-banner],
body[data-dsh-columbina] [data-code-block-content] {
  background: var(--columbina-code) !important;
  background-color: var(--columbina-code) !important;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}
/* Resting frost is a 36px slab under the banner (banner height from the live DOM).
   The banner stays sticky on the chat scroll. Do not grid-lock it or set
   overflow:hidden on the card — both trap sticky so it no longer follows scroll.
   Sticky already ends with the card, so the bar does not leave the card. */
body[data-dsh-columbina] .md-code-block {
  position: relative !important;
}
/* MUST exclude [data-mermaid-processed] (dsh-better-sidebar's mermaid swap marks the
   block and forces display:contents on it). A display:contents element has no box, so
   an absolutely positioned ::after generates anyway and resolves top/left/right against
   the nearest positioned ancestor — _tabHostBody_ (position:relative, top y=38). The
   36px full-width frosted slab then lands on the editor header and its backdrop-filter
   blurs the path input + icons into one dark band. No box, no escape: skip those blocks
   here, and keep the frost on every plain fence. */
body[data-dsh-columbina] .md-code-block:not([data-mermaid-processed])::after {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 36px;
  z-index: 1;
  pointer-events: none;
  background: var(--columbina-code) !important;
  background-color: var(--columbina-code) !important;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}
body[data-dsh-columbina] .md-code-block [class*="_bannerWrap_"] {
  position: sticky;
  top: 0;
  z-index: 6;
  background: transparent !important;
  background-color: transparent !important;
}
body[data-dsh-columbina] .md-code-block [data-code-block-banner] {
  position: relative;
  z-index: 2;
  border-radius: 12px 12px 0 0;
}
/* Empty composer hint is not ::placeholder. Caption gray sits on the frost and vanishes.
   Visible copy is .uV2eYG_placeholder; lexical ghost is p:last-child:after. */
body[data-dsh-columbina] .uV2eYG_placeholder[data-composer-placeholder],
body[data-dsh-columbina] .uV2eYG_input[data-composer-input] p:last-child:after {
  color: var(--dsw-alias-label-secondary) !important;
}
/* Todo / 任务 panel — same moon glass as composer (default grey clashes with wallpaper) */
body[data-dsh-columbina] [data-testid="todo-panel"] {
  border: 1px solid var(--columbina-line) !important;
  border-radius: 18px !important;
  background: var(--columbina-glass) !important;
  color: var(--dsw-alias-label-primary) !important;
  box-shadow: 0 8px 24px rgba(8, 16, 40, 0.35) !important;
  backdrop-filter: blur(10px) saturate(1.05);
  -webkit-backdrop-filter: blur(10px) saturate(1.05);
}
body[data-dsh-columbina] [data-testid="todo-panel"] [class*="header"],
body[data-dsh-columbina] [data-testid="todo-panel"] [class*="header"] :is(span, button),
body[data-dsh-columbina] [data-testid="todo-panel"] button {
  color: var(--dsw-alias-label-primary) !important;
  text-shadow: none;
}
body[data-dsh-columbina] [data-testid="todo-panel"] [class*="item"],
body[data-dsh-columbina] [data-testid="todo-panel"] li,
body[data-dsh-columbina] [data-testid="todo-panel"] [class*="row"] {
  background: transparent !important;
}
body[data-dsh-columbina] :is([data-pane="sidebar"], [class*="sidebarCol"]) {
  box-shadow: inset -1px 0 0 rgba(186,214,255,.18);
}
/*
 * Plan review ONLY — class hash from @deepseek-ai/dsh-client-ui-user-questions
 * PlanReviewPanel. Never use text-content / data-attr fallbacks (they paint
 * ancestor chat roots and leak the plan tone across the whole page).
 */
body[data-dsh-columbina] [class*="LVzXQa_card"] {
  border: 1px solid var(--columbina-line) !important;
  background: var(--columbina-glass-strong) !important;
  box-shadow:
    0 0 0 1px rgba(158, 197, 255, 0.08) inset,
    0 12px 36px rgba(6, 12, 32, 0.45) !important;
  color: var(--dsw-alias-label-primary) !important;
  backdrop-filter: blur(14px) saturate(1.05);
  -webkit-backdrop-filter: blur(14px) saturate(1.05);
}
body[data-dsh-columbina] [class*="LVzXQa_strip"] {
  background: rgba(158, 197, 255, 0.12) !important;
  color: var(--dsw-alias-label-primary) !important;
  border-bottom: 1px solid rgba(186, 214, 255, 0.18);
}
body[data-dsh-columbina] [class*="LVzXQa_dot"] {
  background: var(--dsw-alias-brand-primary) !important;
  box-shadow: 0 0 8px rgba(158, 197, 255, 0.45);
}
body[data-dsh-columbina] [class*="LVzXQa_body"] {
  color: var(--dsw-alias-label-primary) !important;
}
body[data-dsh-columbina] [class*="LVzXQa_discuss"] {
  color: var(--dsw-alias-label-secondary) !important;
}
body[data-dsh-columbina] [class*="LVzXQa_discuss"]:hover:not(:disabled) {
  color: var(--dsw-alias-label-primary) !important;
}
body[data-dsh-columbina] [class*="LVzXQa_footer"] button {
  border-radius: 999px !important;
}
body[data-dsh-columbina] [class*="LVzXQa_actions"] button:not([class*="primary"]):not([data-variant="primary"]) {
  border-color: rgba(186, 214, 255, 0.35) !important;
  background: rgba(14, 22, 42, 0.55) !important;
  color: var(--dsw-alias-label-primary) !important;
}
/* Tiny L-corner marks — stay out of clickable chrome */
body[data-dsh-columbina] [data-columbina-chrome="corner"] {
  position: fixed;
  width: 28px;
  height: 28px;
  pointer-events: none;
  z-index: 5;
  opacity: .55;
  background: none !important;
  filter: none !important;
}
body[data-dsh-columbina] [data-columbina-chrome="corner"][data-pos="tr"] {
  top: 10px; right: 10px;
  border-top: 2px solid rgba(186,214,255,.7);
  border-right: 2px solid rgba(186,214,255,.7);
  border-radius: 0 6px 0 0;
}
body[data-dsh-columbina] [data-columbina-chrome="corner"][data-pos="br"] {
  bottom: 14px; right: 10px;
  border-bottom: 2px solid rgba(186,214,255,.55);
  border-right: 2px solid rgba(186,214,255,.55);
  border-radius: 0 0 6px 0;
}
body[data-dsh-columbina] [data-columbina-chrome="corner"][data-pos="tl"] {
  top: 10px; left: 58px;
  border-top: 2px solid rgba(186,214,255,.45);
  border-left: 2px solid rgba(186,214,255,.45);
  border-radius: 6px 0 0 0;
}
/* Hide legacy mascot if an old page still has the node */
body[data-dsh-columbina] [data-columbina-chrome="mascot"] { display: none !important; }
/* The subagent dropdown's 「展开更多」card belongs to dsh-cursor-modes now (fold + markup); only its
   LOOK lives here. Same colours, same 30px band, same geometry as before — and a `body` preface so
   the skin outranks the plugin's neutral baseline whatever order the two sheets land in.
   Measurements: row click area 437..767 (menu padding 3px), .l8Yn8G_row 48px tall / radius 7px /
   padding 6px 7px 6px 9px; the card is a sibling of the rows inside menuBody, 30px tall, 7px radius. */
body .dcm-expand-more{display:flex;flex:0 0 auto;box-sizing:border-box;align-items:center;justify-content:center;gap:6px;width:100%;height:30px;min-height:30px;margin:2px 0;padding:0 7px 0 9px;border:0;border-radius:7px;background:color-mix(in srgb,var(--columbina-select-hover,rgba(158,197,255,.14)) 45%,transparent);color:inherit;font:inherit;font-size:12px;line-height:1;opacity:1;cursor:pointer;-webkit-appearance:none;appearance:none;}
body .dcm-expand-more:hover,body .dcm-expand-more:focus-visible{background:var(--columbina-select-hover,rgba(158,197,255,.14));opacity:1;outline:none;}
body .dcm-expand-more svg{flex:0 0 auto;opacity:.9;}
""".strip()

MARKER_START = "\t\t//#region dsh-colombia-skin: chrome ornaments"
MARKER_END = "\t\t//#endregion dsh-colombia-skin: chrome ornaments"


def js_string(s: str) -> str:
    import json

    return json.dumps(s, ensure_ascii=False)


CHROME_JS = f"""
{MARKER_START}
\t\tconst COLUMBINA_CHROME_CSS = {js_string(CHROME_CSS)};
\t\tlet chromeCssEl = null;
\t\tlet chromeNodes = [];

\t\tfunction ensureChromeCss() {{
\t\t\tif (chromeCssEl && document.contains(chromeCssEl)) return;
\t\t\tchromeCssEl = document.createElement("style");
\t\t\tchromeCssEl.setAttribute("data-dsh-colombia-skin", "chrome-css");
\t\t\tchromeCssEl.textContent = COLUMBINA_CHROME_CSS;
\t\t\tdocument.head.appendChild(chromeCssEl);
\t\t}}

\t\tfunction clearChromeNodes() {{
\t\t\tfor (const n of chromeNodes) n.remove();
\t\t\tchromeNodes = [];
\t\t\tdocument.querySelectorAll('[data-columbina-chrome="mascot"]').forEach((n) => n.remove());
\t\t\t// strip any leaked plan tags from older builds
\t\t\tdocument.querySelectorAll("[data-columbina-plan]").forEach((n) => n.removeAttribute("data-columbina-plan"));
\t\t}}

\t\tfunction mountChromeOrnaments() {{
\t\t\tclearChromeNodes();
\t\t\t// ponytail: no corner L-marks — looked like CEF crash chrome at top-right
\t\t}}

\t\tfunction syncColumbinaChrome(preference) {{
\t\t\t// Light scheme keeps its native palette: navy frost under dark labels is unreadable.
\t\t\tif (!document.body.hasAttribute("data-ds-dark-theme")) {{
\t\t\t\tdocument.body.removeAttribute("data-dsh-columbina");
\t\t\t\tclearChromeNodes();
\t\t\t\tchromeCssEl?.remove();
\t\t\t\tchromeCssEl = null;
\t\t\t\treturn;
\t\t\t}}
\t\t\tdocument.body.setAttribute("data-dsh-columbina", chromePalette(preference));
\t\t\tensureChromeCss();
\t\t\tmountChromeOrnaments();
\t\t}}

\t\t/** Palette the chrome paints with: active columbina theme, else the saved skin. */
\t\tfunction chromePalette(preference) {{
\t\t\tif (typeof preference === "string" && preference.startsWith("columbina-")) return preference;
\t\t\tconst saved = readSavedSkin();
\t\t\treturn typeof saved === "string" && saved.startsWith("columbina-") ? saved : BOOT_SKIN;
\t\t}}


{MARKER_END}
"""


def main() -> None:
    text = CLIENT.read_text(encoding="utf-8")
    if MARKER_START not in text or MARKER_END not in text:
        raise SystemExit("chrome region markers missing — run from a built client.js")
    start = text.index(MARKER_START)
    end = text.index(MARKER_END) + len(MARKER_END)
    text = text[:start] + CHROME_JS.strip("\n") + text[end:]

    # Drop legacy wash/vignette overlays if an older client still has them
    text = text.replace(
        "body::before{content:'';position:fixed;inset:0;z-index:0;pointer-events:none;background:linear-gradient(180deg,rgba(11,16,32,.18),rgba(11,16,32,.32));}",
        "",
    )
    text = text.replace(
        "body::before{content:'';position:fixed;inset:0;z-index:0;pointer-events:none;background:linear-gradient(180deg,rgba(11,16,32,.16),rgba(11,16,32,.28));}",
        "",
    )
    text = text.replace(
        "body::before{content:'';position:fixed;inset:0;z-index:0;pointer-events:none;background:linear-gradient(180deg,rgba(11,16,32,.35),rgba(11,16,32,.55));}",
        "",
    )

    CLIENT.write_text(text, encoding="utf-8")
    assert "LVzXQa_card" in text
    assert "tagPlanReviewCards" not in text
    assert 'data-columbina-plan="card"' not in text or "removeAttribute" in text
    # CSS must NOT style by data-columbina-plan (leak vector)
    css_start = text.index("const COLUMBINA_CHROME_CSS = ")
    # Exact CSS only: a byte window silently stopped covering the rules near the end of the
    # sheet once the sheet grew past 20 kB (md-code-block::after then "went missing").
    css_chunk, _css_end = json.JSONDecoder().raw_decode(text, text.index('"', css_start))
    assert "[data-columbina-plan=" not in css_chunk
    assert "nyYjTG_file" in css_chunk
    assert "nyYjTG_fileIcon" in css_chunk
    # 色带修复：这条 ::after 必须排除 mermaid 换过的那类块（见 CHROME_CSS 里的注释）
    assert "md-code-block:not([data-mermaid-processed])::after" in css_chunk
    assert "position: sticky" in css_chunk
    # the 4-issue pass: hover preview card, settings controls, changes card, copy wording
    assert "--dsw-hovercard-bg" in css_chunk
    assert "hz8-rW_card" in css_chunk
    assert '[data-plugin-panel] [class*="_groupTitle"]' in css_chunk
    # opaque-slab pass: transcript plan card (ui-plan) + 设置→侧边卡片 group (better-sidebar)
    assert "k74WwW_card" in css_chunk
    assert "k74WwW_cardOpen" in css_chunk
    assert "--columbina-card: rgba(11, 16, 32, 0.15)" in css_chunk
    assert "--columbina-card: color-mix(in srgb, var(--columbina-input) 62%, transparent)" in css_chunk
    assert "@supports (color: color-mix(in srgb, red, transparent))" in css_chunk
    # 兜底必须排在 color-mix 之前（老引擎只认兜底那条）
    assert css_chunk.index("--columbina-card: rgba(11, 16, 32, 0.15)") < css_chunk.index(
        "--columbina-card: color-mix("
    )
    assert "blur(16px) saturate(1.15)" in css_chunk
    assert "--plan-card-fill" in css_chunk
    assert "_y_rQq_group" in css_chunk
    assert "_y_rQq_groupSelect" in css_chunk
    # dockkit 激活标签：原生画 --dsw-alias-markdown-tag 的不透明中性灰，皮肤换成带 alpha
    # 的「选中」档。选择器写错不会抛错、只会静默失效，所以在这里钉住整条规则。
    assert '[data-dockkit-tab][aria-selected="true"] {' in css_chunk
    assert '  background: var(--columbina-select) !important;' in css_chunk
    # 编辑区头部控件背衬（2026-11-21 色带修复）：选择器写错只会静默失效，钉住整条规则
    assert '[class*="editorPathInput"]' in css_chunk
    assert '[class*="editorModeToggle"]' in css_chunk
    assert "  background: rgba(11, 16, 32, 0.42) !important;" in css_chunk
    assert "border-color: rgba(186, 214, 255, 0.28) !important;" in css_chunk
    assert '[class*="editorModeButton"]' in css_chunk
    assert "--dsw-alias-label-primary, #eef4ff" in css_chunk
    assert "个子智能体" in text
    assert "COLUMBINA_Q_SVG" not in text
    print("ok: plan styles scoped to LVzXQa_* only, bytes", CLIENT.stat().st_size)


if __name__ == "__main__":
    main()
