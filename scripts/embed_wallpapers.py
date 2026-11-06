# ponytail: compress assets → inject PRESET_WALLPAPERS data URLs into lib/client.js
"""Embed wallpaper JPEGs into client.js PRESET_WALLPAPERS.

Slot mapping (override via CLI args if needed):
  official ← assets/01-*.jpg or 00-flag-wash.jpg (hero / 主视觉)
  cafe     ← assets/02-*.jpg
  coast    ← assets/03-*.jpg or 04-/05-

Usage:
  python scripts/embed_wallpapers.py
"""
from __future__ import annotations

import base64
import io
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
assets = root / "assets"
client = root / "lib" / "client.js"

try:
    from PIL import Image
except ImportError:
    Image = None  # type: ignore


def compress(path: Path, max_side: int = 1920, quality: int = 88) -> bytes:
    """Encode for data-URL embed. Keep official art sharp (was crushed at 1280/q72)."""
    raw = path.read_bytes()
    if Image is None:
        return raw if len(raw) < 2_500_000 else raw[:0]
    img = Image.open(io.BytesIO(raw)).convert("RGB")
    w, h = img.size
    scale = min(1.0, max_side / max(w, h))
    if scale < 1:
        img = img.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=quality, optimize=True, subsampling=0)
    data = buf.getvalue()
    if len(data) > 2_500_000:
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=78, optimize=True, subsampling=0)
        data = buf.getvalue()
    return data


def pick(patterns: list[str]) -> Path | None:
    for pat in patterns:
        hits = sorted(assets.glob(pat))
        for hit in hits:
            if hit.stat().st_size <= 10_000:
                continue
            head = hit.read_bytes()[:4]
            if head[:2] == b"\xff\xd8" or head == b"\x89PNG":
                return hit
    return None


def main() -> int:
    # Prefer desktop master PNG for official if present (source of truth).
    master = root.parent / "columbina-desktop" / "assets" / "wallpaper.png"
    if master.is_file():
        slot = assets / "slot-official.jpg"
        if Image is not None:
            Image.open(master).convert("RGB").save(slot, quality=95, optimize=True, subsampling=0)
            print(f"synced official from {master.name} -> {slot.name} ({slot.stat().st_size} bytes)")

    mapping = {
        "official": pick(["slot-official.jpg", "slot-official.png"]),
        "cafe": pick(["slot-cafe.jpg"]),
        "coast": pick(["slot-coast.jpg"]),
    }
    print("slot mapping:")
    for k, p in mapping.items():
        print(f"  {k}: {p.name if p else '(missing)'}")

    entries: dict[str, str | None] = {}
    for key, path in mapping.items():
        if path is None:
            entries[key] = None
            continue
        # Official: full-res / high quality. Others: slightly smaller.
        if key == "official":
            data = compress(path, max_side=2048, quality=92)
        else:
            data = compress(path, max_side=1600, quality=82)
        if not data:
            print(f"skip {path.name}: too large / no PIL", file=sys.stderr)
            entries[key] = None
            continue
        b64 = base64.b64encode(data).decode("ascii")
        entries[key] = f"data:image/jpeg;base64,{b64}"
        print(f"  embedded {key}: {path.name} -> {len(data)} bytes jpeg")

    text = client.read_text(encoding="utf-8")
    # Replace PRESET_WALLPAPERS object literal
    def fmt(v: str | None) -> str:
        if v is None:
            return "null"
        return json_string(v)

    def json_string(s: str) -> str:
        return '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'

    block = (
        "\t\tconst PRESET_WALLPAPERS = {\n"
        f"\t\t\tofficial: {fmt(entries['official'])},\n"
        f"\t\t\tcafe: {fmt(entries['cafe'])},\n"
        f"\t\t\tcoast: {fmt(entries['coast'])}\n"
        "\t\t};"
    )
    new_text, n = re.subn(
        r"\t\tconst PRESET_WALLPAPERS = \{[\s\S]*?\n\t\t\};",
        block,
        text,
        count=1,
    )
    if n != 1:
        print("PRESET_WALLPAPERS block not found", file=sys.stderr)
        return 1
    client.write_text(new_text, encoding="utf-8")
    print("updated", client)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
