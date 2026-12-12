"""Pack only the production server, runtime modules, and prebuilt game."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
root=Path(__file__).resolve().parents[1]
dest=root/'release'/'ASTRA - Room Server.zip'
launch="""@echo off
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Node.js 24 is required. Visit https://nodejs.org/ to install it.
  pause
  exit /b 1
)
node server/start.mjs
pause
"""
with ZipFile(dest,'w',compression=ZIP_DEFLATED,compresslevel=5) as pack:
    for folder in ['dist','server','node_modules/ws']:
        for file in sorted((root/folder).rglob('*')):
            if file.is_file():pack.write(file,file.relative_to(root))
    for file in list((root/'src/game').glob('*.js'))+[root/f for f in ['src/net/protocol.js','src/net/rooms.js','src/outpost/layout.js','README.md','START_HERE.md']]:
        if file.name!='input.js':pack.write(file,file.relative_to(root))
    pack.writestr('Start server.cmd',launch.replace('\n','\r\n'))
    version=json.loads((root/'node_modules/ws/package.json').read_text())['version']
    pack.writestr('package.json',json.dumps(dict(name='astra-room-server',private=True,type='module',scripts={'start':'node server/start.mjs'},dependencies={'ws':version}),indent=2))
print(dest,dest.stat().st_size)
