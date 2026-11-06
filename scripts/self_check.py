# ponytail: self-check for Columbina client bundle
from pathlib import Path
import re
import sys

client = Path(__file__).resolve().parents[1] / "lib" / "client.js"
text = client.read_text(encoding="utf-8")
checks = [
    ('id: "dsh-colombia-skin"', "module id"),
    ("columbina-moon", "moon skin"),
    ("columbina-damselette", "damselette skin"),
    ("columbina-frost", "frost skin"),
    ("哥伦比娅皮肤", "zh title"),
    ("PRESET_WALLPAPERS", "presets object"),
    ("data:image/jpeg;base64,", "embedded wallpaper"),
]
failed = [label for needle, label in checks if needle not in text]
if failed:
    print("FAIL:", ", ".join(failed))
    sys.exit(1)
m = re.search(r'official: "(data:image[^"]+)"', text)
if not m or len(m.group(1)) < 1000:
    print("FAIL: official preset too short")
    sys.exit(1)
print("ok: Columbina client self-check passed")
