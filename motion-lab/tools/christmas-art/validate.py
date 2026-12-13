"""Verify the public Christmas kit is complete, decodable, valid RGBA and lean."""
import argparse, json, hashlib
from pathlib import Path
from PIL import Image

def variants(prefix, count): return {f'{prefix}-{i}' for i in range(count)}
EXPECTED=set(('world santa-hq ux-station factory airfield production santa-office ux-railway factory-floor santa elf designer developer analyst stakeholder support courier test-elf conductor snowman reindeer train wagon conveyor packager coin gift plane pine lantern cloud wreath snowbank stone garland star coffee spring shield sleigh truck trophy').split())
for key,n in [('tree',5),('biome',7),('bat',6),('skin',5),('decor',20),('badge',24),('station',15),('obstacle',9)]: EXPECTED |= variants(key,n)
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("--json", action="store_true")
    args=parser.parse_args()
    files={p.stem:p for p in args.folder.glob('*.webp')}
    missing=EXPECTED-files.keys()
    if missing: raise SystemExit('Missing: '+', '.join(sorted(missing)))
    report={}
    for k in sorted(EXPECTED):
        p=files[k]
        blob=p.read_bytes()
        with Image.open(p) as im:
            im.load()
            assert im.format=='WEBP' and im.getbbox() is not None, p.name
            assert im.width >= 60 and im.height >= 60, p.name
            assert im.size==(1440,900) if k=='world' else im.width <= 1040, p.name
            assert im.mode=='RGBA' or k=='world', p.name
            assert 500 < len(blob) < 280000, f'{p.name} {len(blob)} bytes'
            report[p.name]={'width':im.width,'height':im.height, 'bytes':len(blob),
                            'gitSha':hashlib.sha1(f'blob {len(blob)}\0'.encode()+blob).hexdigest()}
    print(json.dumps(report,indent=2) if args.json else f'Decoded {len(report)} WebP assets; {sum(p["bytes"] for p in report.values())/1024:.1f} KiB total.')
