"""Package Vite's browser output with an uncompressed index.html at the ZIP root."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZIP_STORED

root = Path(__file__).resolve().parents[1]
dist = (root / 'dist').resolve()
entry = dist / 'index.html'
if not entry.is_file() or not entry.read_bytes().lower().startswith(b'<!doctype html>'):
    raise ValueError('Build dist/index.html before packaging')
files = [entry] + sorted(p for p in dist.rglob('*') if p != entry and p.is_file())
output = root / 'release' / 'ASTRA - OpenGame.zip'
output.parent.mkdir(exist_ok=True)
with ZipFile(output, 'w', compression=ZIP_STORED) as pack:
    for f in files:
        rel = f.relative_to(dist)
        if (not f.resolve().is_relative_to(dist) or f.is_symlink()
                or any(s.startswith('.') or s == 'node_modules' for s in rel.parts)
                or f.suffix.lower() in {'.key', '.pem', '.map', '.zip', '.br', '.gz'}):
            raise ValueError(f'Unexpected release file: {rel}')
        pack.write(f, rel.as_posix())
with ZipFile(output) as pack:
    if pack.testzip() is not None or pack.namelist()[0] != 'index.html':
        raise ValueError('Invalid browser package')
    if pack.read('index.html') != entry.read_bytes() or any(i.compress_type != ZIP_STORED for i in pack.infolist()):
        raise ValueError('Bad or compressed entry in browser package')
digest = sha256(output.read_bytes()).hexdigest()
output.with_suffix('.zip.sha256').write_text(f'{digest}  {output.name}\n', encoding='ascii')
print(f'{output.name} | {len(files)} stored files | {output.stat().st_size:,} bytes | SHA-256 {digest}')