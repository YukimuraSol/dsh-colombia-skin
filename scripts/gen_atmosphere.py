# ponytail: abstract moon/hydro washes — NOT character art (user supplies official later)
"""Generate soft anime-atmosphere JPEG presets (gradients only)."""
from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def gradient(size: tuple[int, int], top: tuple[int, int, int], bottom: tuple[int, int, int]) -> Image.Image:
    w, h = size
    im = Image.new("RGB", size)
    px = im.load()
    for y in range(h):
        t = y / max(1, h - 1)
        c = tuple(int(lerp(top[i], bottom[i], t)) for i in range(3))
        for x in range(w):
            px[x, y] = c
    return im


def soft_orbs(im: Image.Image, color: tuple[int, int, int], count: int, radius: int) -> Image.Image:
    overlay = Image.new("RGBA", im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    w, h = im.size
    for i in range(count):
        x = int((0.15 + 0.7 * ((i * 37) % 100) / 100) * w)
        y = int((0.1 + 0.6 * ((i * 53) % 100) / 100) * h)
        r = int(radius * (0.5 + (i % 5) * 0.15))
        a = 40 + (i % 4) * 12
        d.ellipse((x - r, y - r, x + r, y + r), fill=(*color, a))
    overlay = overlay.filter(ImageFilter.GaussianBlur(radius // 2))
    base = im.convert("RGBA")
    return Image.alpha_composite(base, overlay).convert("RGB")


def moon_disc(im: Image.Image, cx_ratio: float, cy_ratio: float, r: int, color: tuple[int, int, int]) -> Image.Image:
    overlay = Image.new("RGBA", im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    w, h = im.size
    cx, cy = int(cx_ratio * w), int(cy_ratio * h)
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(*color, 90))
    d.ellipse((cx - int(r * 0.7), cy - int(r * 0.7), cx + int(r * 0.55), cy + int(r * 0.55)), fill=(11, 16, 32, 70))
    overlay = overlay.filter(ImageFilter.GaussianBlur(18))
    return Image.alpha_composite(im.convert("RGBA"), overlay).convert("RGB")


def save(im: Image.Image, name: str, quality: int = 78) -> Path:
    ASSETS.mkdir(parents=True, exist_ok=True)
    path = ASSETS / name
    im = im.resize((1280, 720), Image.Resampling.LANCZOS)
    im.save(path, format="JPEG", quality=quality, optimize=True)
    print("wrote", path.name, path.stat().st_size)
    return path


def main() -> None:
    size = (1600, 900)
    # moon hero — indigo night + silver moon
    moon = gradient(size, (8, 12, 28), (18, 28, 55))
    moon = soft_orbs(moon, (180, 210, 255), 8, 220)
    moon = moon_disc(moon, 0.72, 0.28, 140, (230, 240, 255))
    save(moon, "slot-official.jpg")

    # damselette soft — dusk purple-pink wash
    soft = gradient(size, (22, 14, 28), (48, 28, 52))
    soft = soft_orbs(soft, (240, 190, 220), 10, 200)
    soft = soft_orbs(soft, (180, 160, 230), 5, 160)
    save(soft, "slot-cafe.jpg")  # preset key still "cafe" in client

    # frostmoon cool — teal night water
    frost = gradient(size, (4, 18, 26), (12, 40, 52))
    frost = soft_orbs(frost, (120, 210, 230), 9, 210)
    frost = moon_disc(frost, 0.3, 0.35, 100, (200, 240, 250))
    save(frost, "slot-coast.jpg")

    print("ok: abstract Columbina atmosphere presets")


if __name__ == "__main__":
    main()
