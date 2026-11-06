from pathlib import Path
import re

t = Path(__file__).resolve().parents[1].joinpath("lib", "client.js").read_text(encoding="utf-8")
m = re.search(r"const PRESET_WALLPAPERS = \{([\s\S]*?)\n\t\t\};", t)
body = m.group(1) if m else ""
for k in ["official", "cafe", "coast"]:
    has = f'{k}: "data:image' in body
    null = f"{k}: null" in body
    print(k, "embedded" if has else ("null" if null else "missing"))
print("client_mb", round(Path(__file__).resolve().parents[1].joinpath("lib", "client.js").stat().st_size / 1e6, 2))
