# ponytail: scrape candidate image URLs for Columbina from public pages
from __future__ import annotations

import json
import re
import urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "assets" / "candidates"
OUT.mkdir(parents=True, exist_ok=True)

PAGES = [
    "https://wiki.biligame.com/ys/%E5%93%A5%E4%BC%A6%E6%AF%94%E5%A8%85",
    "https://genshin-impact.fandom.com/wiki/Columbina",
    "https://genshin-impact.fandom.com/wiki/Columbina/Gallery",
]

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
IMG_RE = re.compile(r"https?://[^\s\"'<>]+\.(?:png|jpg|jpeg|webp)", re.I)
SRC_RE = re.compile(r"(?:src|data-src|href)=[\"']([^\"']+)[\"']", re.I)
KEYS = (
    "哥伦",
    "columb",
    "damselette",
    "kuutar",
    "splash",
    "gacha",
    "card",
    "wish",
    "portrait",
    "立绘",
    "角色",
    "moon",
)


def fetch(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=45) as r:
        return r.read().decode("utf-8", "ignore")


def normalize(u: str, base: str) -> str | None:
    if u.startswith("//"):
        u = "https:" + u
    elif u.startswith("/"):
        # fandom / biligame absolute-ish
        from urllib.parse import urljoin

        u = urljoin(base, u)
    if not u.startswith("http"):
        return None
    # prefer full size over thumb
    u = re.sub(r"/scale-to-width-down/\d+", "", u)
    u = re.sub(r"/revision/latest/scale-to-width-down/\d+", "/revision/latest", u)
    return u.split("?")[0] if "static.wikia" in u else u


def score(u: str) -> int:
    low = u.lower()
    s = 0
    for k in KEYS:
        if k.lower() in low:
            s += 3
    if "hoyoverse" in low or "mihoyo" in low:
        s += 10
    if "official" in low or "splash" in low or "gacha" in low:
        s += 5
    if "thumb" in low or "icon" in low or "emoji" in low:
        s -= 4
    if low.endswith(".svg"):
        s -= 10
    return s


def main() -> None:
    found: dict[str, dict] = {}
    for page in PAGES:
        try:
            html = fetch(page)
            Path(OUT / (re.sub(r"\W+", "_", page)[-40:] + ".html")).write_text(html[:200000], encoding="utf-8")
        except Exception as e:
            print("FAIL page", page, e)
            continue
        urls = set(IMG_RE.findall(html))
        for raw in SRC_RE.findall(html):
            if any(ext in raw.lower() for ext in (".png", ".jpg", ".jpeg", ".webp")):
                urls.add(raw)
            # fandom often has .png/revision
            if "static.wikia" in raw or "biligame" in raw or "upload" in raw:
                urls.add(raw)
        for raw in urls:
            u = normalize(raw, page)
            if not u:
                continue
            sc = score(u)
            if sc <= 0 and not any(k in u.lower() for k in ("columb", "哥伦", "damselette")):
                continue
            prev = found.get(u)
            if prev is None or sc > prev["score"]:
                found[u] = {"url": u, "score": sc, "from": page}

    ranked = sorted(found.values(), key=lambda x: -x["score"])
    (OUT / "urls.json").write_text(json.dumps(ranked[:80], ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"candidates={len(ranked)}")
    for row in ranked[:25]:
        print(f"{row['score']:3d}  {row['url'][:160]}")


if __name__ == "__main__":
    main()
