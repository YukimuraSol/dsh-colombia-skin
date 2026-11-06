# ponytail: one-shot transform of dsh-skin client → Columbina (Genshin) anime theme
from pathlib import Path

root = Path(__file__).resolve().parents[1]
src = (root / "_ref" / "client.js").read_text(encoding="utf-8")

repls = [
    ('id: "dsh-skin"', 'id: "dsh-colombia-skin"'),
    ("// dsh-skin —", "// dsh-colombia-skin — Columbina (Genshin)"),
    ("dsh-skin:", "dsh-colombia-skin:"),
    ("dsh-skin/", "dsh-colombia-skin/"),
    ('SETTINGS_NS = "settings.skin"', 'SETTINGS_NS = "settings.colombia-skin"'),
    ('STORAGE_KEY = "dsh-skin:skin"', 'STORAGE_KEY = "dsh-colombia-skin:skin"'),
    ('WALLPAPER_KEY = "dsh-skin:wallpaper"', 'WALLPAPER_KEY = "dsh-colombia-skin:wallpaper"'),
    ('WALLPAPER_OPACITY_KEY = "dsh-skin:wallpaper-opacity"', 'WALLPAPER_OPACITY_KEY = "dsh-colombia-skin:wallpaper-opacity"'),
    ('WALLPAPER_BLUR_KEY = "dsh-skin:wallpaper-blur"', 'WALLPAPER_BLUR_KEY = "dsh-colombia-skin:wallpaper-blur"'),
    ('OVERRIDE_SOURCE = "dsh-skin:wallpaper"', 'OVERRIDE_SOURCE = "dsh-colombia-skin:wallpaper"'),
    ('id: "skin"', 'id: "colombia-skin"'),
    ('id: "skin-wallpaper"', 'id: "colombia-skin-wallpaper"'),
]
for a, b in repls:
    src = src.replace(a, b)

old_start = src.index("\t\tconst SKINS = [")
old_end = src.index("\t\t];", old_start) + len("\t\t];")

# Columbina: Hydro + frostmoon — silver, soft blue, dove-white, night indigo
SKINS = r'''		const SKINS = [
			{
				id: "columbina-moon",
				colorScheme: "dark",
				tokens: {
					"--dsw-alias-bg-base": "#0b1020",
					"--dsw-alias-bg-layer-1": "#121a32",
					"--dsw-alias-bg-layer-2": "#1a2542",
					"--dsw-alias-bg-layer-3": "#243154",
					"--dsw-alias-bg-overlay": "#263456",
					"--dsw-alias-border-l1": "rgba(186, 214, 255, 0.14)",
					"--dsw-alias-border-l2": "rgba(186, 214, 255, 0.28)",
					"--dsw-alias-label-primary": "#eef4ff",
					"--dsw-alias-label-secondary": "#a8bddc",
					"--dsw-alias-label-tertiary": "#7e95b8",
					"--dsw-alias-brand-primary": "#9ec5ff",
					"--dsw-alias-brand-text": "#0a1224",
					"--dsw-alias-button-primary-hover": "#c2daff",
					"--dsw-alias-button-primary-dimmed": "#1a2542",
					"--dsw-alias-state-business-primary": "#7eb6ff",
					"--dsw-alias-state-business-tertiary": "#1a2542",
					"--dsw-alias-interactive-bg-hover": "rgba(158, 197, 255, 0.14)",
					"--dsw-alias-interactive-bg-active": "rgba(158, 197, 255, 0.24)",
					"--dsw-alias-markdown-code-block": "rgba(11, 16, 32, 0.20)",
					"--dsw-alias-markdown-inline-code": "rgba(14, 22, 42, 0.4)",
					"--dsw-specific-input-major": "rgba(11, 16, 32, 0.24)",
					"--dsw-specific-sidebar-fill": "#0e1528",
					"--dsw-specific-sidebar-nav-item-active": "#1a2542",
					"--dsw-specific-sidebar-nav-item-hover": "#141e36",
					"--dsw-alias-scrollbar-bg-l1": "#243154",
					"--dsw-alias-scrollbar-bg-l2": "#2e3d66",
					"--dsw-alias-scrollbar-hover-l1": "#3a4c7a",
					"--dsw-alias-scrollbar-hover-l2": "#3a4c7a"
				}
			},
			{
				id: "columbina-damselette",
				colorScheme: "dark",
				tokens: {
					"--dsw-alias-bg-base": "#140e1a",
					"--dsw-alias-bg-layer-1": "#1e1626",
					"--dsw-alias-bg-layer-2": "#2a1f34",
					"--dsw-alias-bg-layer-3": "#362842",
					"--dsw-alias-bg-overlay": "#382a44",
					"--dsw-alias-border-l1": "rgba(232, 196, 220, 0.12)",
					"--dsw-alias-border-l2": "rgba(232, 196, 220, 0.24)",
					"--dsw-alias-label-primary": "#f8eef6",
					"--dsw-alias-label-secondary": "#c9aec4",
					"--dsw-alias-label-tertiary": "#a08aa0",
					"--dsw-alias-brand-primary": "#e8b4d4",
					"--dsw-alias-brand-text": "#1a0e18",
					"--dsw-alias-button-primary-hover": "#f0cce2",
					"--dsw-alias-button-primary-dimmed": "#2a1f34",
					"--dsw-alias-state-business-primary": "#c89ad0",
					"--dsw-alias-state-business-tertiary": "#2a1f34",
					"--dsw-alias-interactive-bg-hover": "rgba(232, 180, 212, 0.14)",
					"--dsw-alias-interactive-bg-active": "rgba(200, 154, 208, 0.22)",
					"--dsw-alias-markdown-code-block": "rgba(20, 14, 26, 0.20)",
					"--dsw-alias-markdown-inline-code": "rgba(24, 16, 30, 0.4)",
					"--dsw-specific-input-major": "rgba(20, 14, 26, 0.24)",
					"--dsw-specific-sidebar-fill": "#18101e",
					"--dsw-specific-sidebar-nav-item-active": "#2a1f34",
					"--dsw-specific-sidebar-nav-item-hover": "#221828",
					"--dsw-alias-scrollbar-bg-l1": "#362842",
					"--dsw-alias-scrollbar-bg-l2": "#443250",
					"--dsw-alias-scrollbar-hover-l1": "#543e62",
					"--dsw-alias-scrollbar-hover-l2": "#543e62"
				}
			},
			{
				id: "columbina-frost",
				colorScheme: "dark",
				tokens: {
					"--dsw-alias-bg-base": "#07141c",
					"--dsw-alias-bg-layer-1": "#0c1e28",
					"--dsw-alias-bg-layer-2": "#122a36",
					"--dsw-alias-bg-layer-3": "#183644",
					"--dsw-alias-bg-overlay": "#1a3846",
					"--dsw-alias-border-l1": "rgba(160, 230, 240, 0.12)",
					"--dsw-alias-border-l2": "rgba(160, 230, 240, 0.24)",
					"--dsw-alias-label-primary": "#e8f8fc",
					"--dsw-alias-label-secondary": "#9ec8d4",
					"--dsw-alias-label-tertiary": "#7aa4b0",
					"--dsw-alias-brand-primary": "#7ad4e8",
					"--dsw-alias-brand-text": "#041018",
					"--dsw-alias-button-primary-hover": "#a0e4f2",
					"--dsw-alias-button-primary-dimmed": "#122a36",
					"--dsw-alias-state-business-primary": "#5ec0d8",
					"--dsw-alias-state-business-tertiary": "#122a36",
					"--dsw-alias-interactive-bg-hover": "rgba(122, 212, 232, 0.14)",
					"--dsw-alias-interactive-bg-active": "rgba(122, 212, 232, 0.24)",
					"--dsw-alias-markdown-code-block": "rgba(7, 20, 28, 0.20)",
					"--dsw-alias-markdown-inline-code": "rgba(10, 24, 32, 0.4)",
					"--dsw-specific-input-major": "rgba(7, 20, 28, 0.24)",
					"--dsw-specific-sidebar-fill": "#0a1820",
					"--dsw-specific-sidebar-nav-item-active": "#122a36",
					"--dsw-specific-sidebar-nav-item-hover": "#0e222c",
					"--dsw-alias-scrollbar-bg-l1": "#183644",
					"--dsw-alias-scrollbar-bg-l2": "#224454",
					"--dsw-alias-scrollbar-hover-l1": "#2c5466",
					"--dsw-alias-scrollbar-hover-l2": "#2c5466"
				}
			}
		];'''

src = src[:old_start] + SKINS + src[old_end:]

zh_start = src.index("\t\tconst zh = {")
zh_end = src.index("\t\t};", zh_start) + len("\t\t};")
ZH = r'''		const zh = {
			"skin.title": "哥伦比娅皮肤",
			"skin.default": "默认",
			"skin.columbina-moon": "月之少女",
			"skin.columbina-damselette": "少女·执行官",
			"skin.columbina-frost": "霜月之夜",
			"background.title": "背景图片",
			"background.choose": "选择图片（官方立绘放这里）",
			"background.remove": "移除图片",
			"background.opacity": "透明度",
			"background.blur": "模糊",
			"background.hint": "氛围预设为抽象月夜底；官方立绘请用「选择图片」或覆盖 assets/slot-official.jpg 后重新 embed",
			"background.presets": "氛围预设",
			"background.preset.official": "月夜主视觉",
			"background.preset.cafe": "少女柔光",
			"background.preset.coast": "霜月冷色"
		};'''
src = src[:zh_start] + ZH + src[zh_end:]

en_start = src.index("\t\tconst en = {")
en_end = src.index("\t\t};", en_start) + len("\t\t};")
EN = r'''		const en = {
			"skin.title": "Columbina skins",
			"skin.default": "Default",
			"skin.columbina-moon": "Moon Maiden",
			"skin.columbina-damselette": "Damselette",
			"skin.columbina-frost": "Frostmoon Night",
			"background.title": "Wallpaper",
			"background.choose": "Choose image (official art)",
			"background.remove": "Remove",
			"background.opacity": "Opacity",
			"background.blur": "Blur",
			"background.hint": "Presets are abstract moon washes; put official art via Choose image or slot-official.jpg + embed",
			"background.presets": "Mood presets",
			"background.preset.official": "Moon hero",
			"background.preset.cafe": "Soft glow",
			"background.preset.coast": "Frost cool"
		};'''
src = src[:en_start] + EN + src[en_end:]

inject_at = src.index("\t\t//#endregion\n\n\t\t//#region dsh-colombia-skin: persistence")
preset_block = r'''
		/** Built-in wallpaper presets (data URLs filled by scripts/embed_wallpapers.py). */
		const PRESET_WALLPAPERS = {
			official: null,
			cafe: null,
			coast: null
		};
'''
src = src[:inject_at] + preset_block + "\n" + src[inject_at:]

needle = '''\t\t\t\t\t(0, react_jsx_runtime.jsx)("div", {
\t\t\t\t\t\tstyle: styles.title,
\t\t\t\t\t\tchildren: t("background.title")
\t\t\t\t\t}),
\t\t\t\t\t(0, react_jsx_runtime.jsxs)("div", {
\t\t\t\t\t\tstyle: styles.actionRow,'''

replacement = '''\t\t\t\t\t(0, react_jsx_runtime.jsx)("div", {
\t\t\t\t\t\tstyle: styles.title,
\t\t\t\t\t\tchildren: t("background.title")
\t\t\t\t\t}),
\t\t\t\t\t(0, react_jsx_runtime.jsx)("div", {
\t\t\t\t\t\tstyle: styles.hint,
\t\t\t\t\t\tchildren: t("background.presets")
\t\t\t\t\t}),
\t\t\t\t\t(0, react_jsx_runtime.jsx)("div", {
\t\t\t\t\t\tstyle: styles.actionRow,
\t\t\t\t\t\tchildren: [
\t\t\t\t\t\t\t["official", "background.preset.official"],
\t\t\t\t\t\t\t["cafe", "background.preset.cafe"],
\t\t\t\t\t\t\t["coast", "background.preset.coast"]
\t\t\t\t\t\t].map(([key, labelKey]) => (0, react_jsx_runtime.jsx)("button", {
\t\t\t\t\t\t\ttype: "button",
\t\t\t\t\t\t\tstyle: styles.button,
\t\t\t\t\t\t\tdisabled: !PRESET_WALLPAPERS[key],
\t\t\t\t\t\t\tonClick: () => {
\t\t\t\t\t\t\t\tconst url = PRESET_WALLPAPERS[key];
\t\t\t\t\t\t\t\tif (url) setWallpaper(url);
\t\t\t\t\t\t\t},
\t\t\t\t\t\t\tchildren: t(labelKey)
\t\t\t\t\t\t}, key))
\t\t\t\t\t}),
\t\t\t\t\t(0, react_jsx_runtime.jsxs)("div", {
\t\t\t\t\t\tstyle: styles.actionRow,'''

if needle not in src:
    raise SystemExit("WallpaperRow patch needle not found")
src = src.replace(needle, replacement, 1)

out = root / "lib" / "client.js"
out.write_text(src, encoding="utf-8")
assert "columbina-moon" in src
assert "PRESET_WALLPAPERS" in src
# syntax sanity: no stray ] after map
assert "}, key))\n\t\t\t\t\t\t]\n\t\t\t\t\t})" not in src
print("wrote", out, "bytes", out.stat().st_size)
