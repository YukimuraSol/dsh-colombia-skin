# ponytail: install verified Columbina arts into wallpaper slots (compress for embed)
from __future__ import annotations

import json
import shutil
from pathlib import Path

from PIL import Image, ImageEnhance, ImageOps

ROOT = Path(__file__).resolve().parents[1]
CAND = ROOT / "assets" / "candidates"
ASSETS = ROOT / "assets"


def fit_wallpaper(src: Path, dest: Path, size=(1600, 900), quality=78, cool: float | None = None) -> dict:
    im = Image.open(src).convert("RGBA")
    # cover-crop to 16:9
    target_ratio = size[0] / size[1]
    w, h = im.size
    ratio = w / h
    if ratio > target_ratio:
        new_w = int(h * target_ratio)
        left = (w - new_w) // 2
        im = im.crop((left, 0, left + new_w, h))
    else:
        new_h = int(w / target_ratio)
        top = max(0, (h - new_h) // 5)  # bias up for character faces
        im = im.crop((0, top, w, top + new_h))
    im = im.resize(size, Image.Resampling.LANCZOS).convert("RGB")
    if cool is not None:
        r, g, b = im.split()
        b = b.point(lambda x: min(255, int(x * cool)))
        r = r.point(lambda x: int(x * 0.92))
        im = Image.merge("RGB", (r, g, b))
        im = ImageEnhance.Color(im).enhance(1.05)
    im.save(dest, format="JPEG", quality=quality, optimize=True)
    return {"dest": dest.name, "src": src.name, "bytes": dest.stat().st_size, "size": list(size)}


def main() -> None:
    # official gacha splash (wiki full)
    splash = CAND / "cand_09.png"
    poster = CAND / "cand_04.jpg"
    splash_alt = CAND / "cand_12.png"
    assert splash.exists() and poster.exists()

    meta = {
        "official": fit_wallpaper(splash, ASSETS / "slot-official.jpg", quality=80),
        "cafe": fit_wallpaper(poster, ASSETS / "slot-cafe.jpg", quality=78),  # soft glow / damselette poster
        "coast": fit_wallpaper(splash_alt if splash_alt.exists() else splash, ASSETS / "slot-coast.jpg", quality=78, cool=1.12),
        "notes": {
            "official": "biligame wiki 抽卡立绘 full PNG → 16:9",
            "cafe": "米游社高清竖版海报（含 GENSHIN IMPACT / miHoYo）→ 16:9 居中偏上裁切",
            "coast": "同立绘偏冷色处理作霜月槽",
            "discarded": ["cand_03.png=千织非哥伦比娅", "cand_01/07/08=图标或无关"],
            "sources": [
                "https://wiki.biligame.com/ys/文件:哥伦比娅抽卡立绘.png",
                "https://www.miyoushe.com/ys/article/71358627",
            ],
            "copyright": "米哈游/HoYoverse 官方素材，仅本机个人皮肤用；勿再分发安装包",
        },
    }
    (CAND / "slot_mapping.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(meta, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
