"""Build a portable static-server ZIP from the public site (no project tooling)."""
from pathlib import Path
from zipfile import ZipFile, ZIP_STORED, ZIP_DEFLATED
from tempfile import TemporaryDirectory

root = Path(__file__).resolve().parents[1]
target = root.parent / "Kirin-Summer.zip"
files = [*root.glob("*.html"), *root.glob("*.css"), root / "script.js"]
for folder in ("life", "posts", "images", "js", "gallery", "neighborhood"):
    files += [p for p in (root / folder).rglob("*") if p.is_file() and not p.is_symlink()
              and p.suffix.lower() in {".js", ".html", ".css", ".webp", ".mp4", ".png", ".jpg",
                                      ".svg", ".woff2", ".ttf", ".txt", ".json"}]
with TemporaryDirectory(dir=target.parent) as tmp:
    path = Path(tmp) / target.name
    with ZipFile(path, "w") as out:
        for item in sorted(files):
            compress = ZIP_STORED if item.suffix.lower() in {".webp",".jpg",".mp4",".png",".woff2"} else ZIP_DEFLATED
            out.write(item, item.relative_to(root).as_posix(), compress_type=compress)
    with ZipFile(path) as out:
        if out.testzip() or "index.html" not in out.namelist():
            raise SystemExit("请检查打包文件。")
    path.replace(target)
print(f"{len(files)} 个文件，{target.stat().st_size/1048576:.1f} MB。{target}")
