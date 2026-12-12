"""Run after updating ../kirin-live. Sync the public album only, without publishing."""
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent / "kirin-live/dist"
LIFE = ROOT / "life"
SITE_STYLE = "chapters.css"


def public_files():
    # Same allowlist as the offline edition. Never copy the whole media directory.
    files = {"index.html", "media/gallery-data.json", "vendor/Instrument-Serif-LICENSE.txt",
             "vendor/Journal-SC-LICENSE.txt"}
    html = (SOURCE / "index.html").read_text(encoding="utf-8")
    files.update(re.findall(r'\b(?:src|href|poster|data-src|data-motion)="\./([\w./-]+)"', html))
    for css in [name for name in files if re.fullmatch(r"[\w-]+\.css", name)]:
        text = (SOURCE / css).read_text(encoding="utf-8")
        files.update(re.findall(r'url\(["\x27]?\./([\w./-]+)', text))
    for photo in json.loads((SOURCE / "media/gallery-data.json").read_text(encoding="utf-8")):
        files.add("media/" + photo["image"])
        if photo.get("motion"):
            files.add("media/" + photo["motion"])
    return files


def content(name):
    src = SOURCE / name
    if not re.fullmatch(r"(?:media/[\w-]+\.(?:webp|mp4)|media/gallery-data\.json|"
                        r"vendor/[\w.-]+\.(?:woff2|js|txt)|[\w-]+\.(?:html|js|css|svg))", name):
        raise SystemExit(f"站点资源清单中有不支持的文件 {name}")
    if src.resolve() != src or (LIFE / name).resolve() != LIFE / name:
        raise SystemExit(f"跳过符号链接 {name}")
    if name == "lake.js":
        return src.read_bytes().rstrip() + b"\n"
    if name not in {"index.html", "cover.js"}:
        return src.read_bytes()
    text = src.read_text(encoding="utf-8")
    edits = {
        "index.html": [
            ('<link rel="stylesheet" href="./viewer.css">',
             '<link rel="stylesheet" href="./viewer.css">\n'
             f'  <link rel="stylesheet" href="./{SITE_STYLE}">'),
            ('<a href="#top" aria-current="page">首页</a>', '<a href="../index.html">主页</a>'),
            ('aria-label="Kirin 首页"', 'aria-label="回到影像志封面" aria-current="location"'),
        ],
        "cover.js": [
            ('hero.querySelectorAll(".site-nav a")', 'hero.querySelectorAll(".brand, .site-nav a")'),
            ('setAttribute("aria-current", "page")', 'setAttribute("aria-current", "location")'),
        ],
    }
    for old, new in edits[name]:
        if text.count(old) != 1:
            raise SystemExit(f"请核对 {name} 的资源引用和导航，原结构已改变。")
        text = text.replace(old, new)
    return text.encode()


def main():
    files = public_files()
    if SITE_STYLE in files or not (LIFE / SITE_STYLE).is_file():
        raise SystemExit(f"请检查网站专用的 life/{SITE_STYLE} 文件是否存在或与本地样式重名。")
    pending = {}
    for name in sorted(files, key=lambda n: (n == "index.html", n)):
        data, dest = content(name), LIFE / name
        if not dest.exists() or dest.read_bytes() != data:
            pending[dest] = data
    existing = [p.relative_to(ROOT) for p in pending if p.exists()]
    if existing and subprocess.check_output(
        ["git", "status", "--porcelain", "--ignored", "--", *existing], cwd=ROOT
    ):
        raise SystemExit("影集目录中有未提交的改动，请检查后再同步。")
    for path, data in pending.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    print(f"已核对 {len(files)} 个公开文件，更新 {len(pending)} 个。")
    expected = files | {SITE_STYLE}
    for path in LIFE.rglob("*"):
        if path.is_file() and path.relative_to(LIFE).as_posix() not in expected:
            print(f"已保留清单外的文件，请在发布前核对 {path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
