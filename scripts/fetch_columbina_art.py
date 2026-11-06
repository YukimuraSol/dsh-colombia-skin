# ponytail: fetch Columbina official-ish splash candidates (miyoushe + biligame file pages)
from __future__ import annotations

import json
import re
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "candidates"
OUT.mkdir(parents=True, exist_ok=True)

UA = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Referer": "https://www.miyoushe.com/",
}


def get(url: str) -> bytes:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def main() -> None:
    # 1) Miyoushe post with HD splash (community mirror of official art)
    api = "https://bbs-api.miyoushe.com/post/wapi/getPostFull?post_id=71358627"
    raw = get(api)
    (OUT / "miyoushe_71358627.json").write_bytes(raw)
    text = raw.decode("utf-8", "ignore").replace("\\/", "/")
    urls = sorted(set(re.findall(r"https?://[^\s\"'<>\\]+?\.(?:png|jpg|jpeg|webp)", text, re.I)))
    print("miyoushe urls", len(urls))
    for u in urls:
        print(u)

    # 2) biligame file pages commonly used for splash
    file_pages = [
        "https://wiki.biligame.com/ys/File:%E5%93%A5%E4%BC%A6%E6%AF%94%E5%A8%85%E6%8A%BD%E5%8D%A1%E7%AB%8B%E7%BB%98.png",
        "https://wiki.biligame.com/ys/File:角色_哥伦比娅_抽卡立绘.png",
        "https://wiki.biligame.com/ys/%E6%96%87%E4%BB%B6:%E5%93%A5%E4%BC%A6%E6%AF%94%E5%A8%85%E6%8A%BD%E5%8D%A1%E7%AB%8B%E7%BB%98.png",
    ]
    for page in file_pages:
        try:
            html = get(page).decode("utf-8", "ignore")
            name = re.sub(r"\W+", "_", page)[-50:] + ".html"
            (OUT / name).write_text(html[:300000], encoding="utf-8")
            found = re.findall(r"https?://[^\"'\s>]+\.(?:png|jpg|jpeg|webp)", html, re.I)
            found += ["https:" + m if m.startswith("//") else m for m in re.findall(r"//[^\"'\s>]+\.(?:png|jpg|jpeg|webp)", html, re.I)]
            print("page", page, "imgs", len(found))
            for u in found[:15]:
                print(" ", u)
                urls.append(u)
        except Exception as e:
            print("page fail", page, e)

    # 3) download top unique image urls
    seen = set()
    idx = 0
    meta = []
    for u in urls:
        if u in seen:
            continue
        seen.add(u)
        if any(x in u.lower() for x in ("emoji", "avatar", "icon_small", ".gif")):
            continue
        # prefer large / original
        if "emoticon" in u or "/face/" in u:
            continue
        idx += 1
        if idx > 12:
            break
        ext = ".png" if ".png" in u.lower() else ".jpg"
        dest = OUT / f"cand_{idx:02d}{ext}"
        try:
            data = get(u)
            if len(data) < 8000:
                print("skip tiny", u, len(data))
                continue
            dest.write_bytes(data)
            meta.append({"file": dest.name, "url": u, "bytes": len(data)})
            print("saved", dest.name, len(data), u[:100])
        except Exception as e:
            print("dl fail", u[:80], e)

    (OUT / "downloaded.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print("done", len(meta))


if __name__ == "__main__":
    main()
