from pathlib import Path
import re

cand = Path(r"d:/cursor编程文件/工作区1相关/工作区1/具体项目/dsh-colombia-skin/assets/candidates")
wiki = Path(r"C:/Users/ASUS/.cursor/projects/d-cursor-1-1/agent-tools/09c69c93-e1a1-4623-ab39-f7bed3e6e32d.txt")
print("wiki exists", wiki.exists(), wiki.stat().st_size if wiki.exists() else 0)
if wiki.exists():
    t = wiki.read_text(encoding="utf-8", errors="ignore")
    for line in t.splitlines():
        if any(k in line for k in ("http", "立绘", "png", "jpg", "File:", "文件:")):
            if len(line) < 300:
                print(line)

for p in cand.glob("*.html"):
    t = p.read_text(encoding="utf-8", errors="ignore")
    print("FILE", p.name, "len", len(t))
    pats = [
        r"https?://[^\s\"']+\.(?:png|jpg|jpeg|webp)",
        r"//[^\s\"']+\.(?:png|jpg|jpeg|webp)",
        r"/images/[^\s\"']+\.(?:png|jpg|jpeg|webp)",
        r"data-src=\"([^\"]+)\"",
    ]
    for pat in pats:
        ms = re.findall(pat, t, re.I)
        print(" pat", pat[:40], "n", len(ms))
        for m in ms[:20]:
            print("  ", (m if isinstance(m, str) else m)[:200])
