"""Pack Blender RGBA passes into lean browser-ready WebP. Pillow 11+; optional NumPy/SciPy."""
from pathlib import Path
from PIL import Image,ImageFilter
import argparse
import os
import time
import numpy as np
from scipy.ndimage import distance_transform_edt
parser=argparse.ArgumentParser()
parser.add_argument('source',type=Path)
parser.add_argument('dest',type=Path)
parser.add_argument('names',nargs='*')
args=parser.parse_args()
args.dest.mkdir(parents=True,exist_ok=True)
for path in sorted(args.source.glob('*.png')):
    if args.names and path.stem not in args.names: continue
    output=args.dest/(path.stem+'.webp')
    if output.exists() and output.stat().st_mtime >= path.stat().st_mtime: continue
    try:
        if time.time() - path.stat().st_mtime < .3: continue
        z=Image.open(path).convert('RGBA')
    except (OSError,ValueError):
        continue
    raw=np.array(z)
    # Pad the color channel beyond the silhouette before rejecting fine Monte-Carlo grain.
    missing=raw[:,:,3]<8
    if missing.any() and not missing.all():
        a,b=distance_transform_edt(missing, return_distances=False, return_indices=True)
        rgb=Image.fromarray(raw[a,b,:3])
    else: rgb=z.convert('RGB')
    rgb=rgb.filter(ImageFilter.MedianFilter(3))
    rgb.putalpha(z.getchannel('A'))
    if path.stem not in ('world','santa-office','ux-railway','factory-floor') and not path.stem.startswith(('biome-','tree-')):
        bb=z.getchannel('A').point(lambda v: 255 if v>12 else 0).getbbox()
        if bb:
            margin=8 if path.stem in ('santa-hq','ux-station','factory','airfield','production') else 5
            l,t,r,d=bb
            rgb=rgb.crop((max(0,l-margin),max(0,t-margin),min(z.width,r+margin),min(z.height,d+margin)))
    tmp=output.with_suffix(f'.{os.getpid()}.tmp')
    rgb.save(tmp,'WEBP',quality=84 if path.stem=='world' else 82,method=6,alpha_quality=100,exact=True)
    tmp.replace(output)
    print(f'{output.name:24s} {rgb.width:5d} x {rgb.height:4d} | {output.stat().st_size/1024:7.1f} KiB')
