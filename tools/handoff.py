"""Create an editable, host-neutral ASTRA source transfer from known project files."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
output = root / "release" / "ASTRA - Source.zip"
output.parent.mkdir(exist_ok=True)
files = set()

def collect(folder, extensions):
    for path in (root / folder).rglob("*"):
        rel = path.relative_to(root)
        if any(part in {"node_modules", ".cache", "__pycache__", "archive",
                        "host-stage", "review", "takes"} for part in rel.parts):
            continue
        if path.is_file() and not path.is_symlink() and path.suffix.lower() in extensions:
            files.add(rel.as_posix())

files.update(["START_HERE.md", "README.md", ".gitignore", "index.html", "package.json",
              "opengame.json", "render.yaml", "vercel.json",
              "package-lock.json", "vite.config.js", "tools/fflate-LICENSE.txt",
              "tools/narration/package.json", "tools/narration/package-lock.json",
              "qa/review/main-intro.jpg", "qa/review/motion.md", "qa/review/experience.md",
              "qa/review/technical.md", "qa/review/visual.md"])
for folder in ["src", "api", "server", "tests", "qa", "tools"]:
    collect(folder, {".js", ".mjs", ".css", ".html", ".py", ".md"})
collect("public", {".glb", ".webp", ".jpg", ".svg", ".png", ".mesh", ".bin", ".ogg", ".webmanifest", ".md", ".txt"})
collect("art", {".jpg", ".json", ".png", ".md"})
collect("tools/field-recordings", {".mp3", ".opus", ".json"})
collect("tools/narration/tdm", {".wav"})
files.update(name for name in ["qa/viewmodel/.gitignore", "tools/score/.gitignore"]
             if (root / name).is_file())
for name in files:
    if not (root / name).is_file() or not (root / name).resolve().is_relative_to(root):
        raise ValueError(name)
with ZipFile(output, "w", compression=ZIP_DEFLATED, compresslevel=4) as archive:
    for name in sorted(files):
        archive.write(root / name, "ASTRA/" + name)
with ZipFile(output) as archive:
    broken = archive.testzip()
    if broken:
        raise ValueError(broken)
digest = sha256(output.read_bytes()).hexdigest()
output.with_suffix(".zip.sha256").write_text(f"{digest}  {output.name}\n", encoding="ascii")
print(f"{output.name} | {len(files)} files | {output.stat().st_size:,} bytes | SHA-256 {digest}")
