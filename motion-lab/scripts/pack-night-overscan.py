"""Pack the matched Cycles surround without replacing the approved central art.

Arguments: the wide render directory and the tall render directory.
Use the outputs from render-night-overscan.py, one PNG per aspect and stage.
"""
import base64
import io
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageFilter

root = Path(__file__).resolve().parents[1]
assets = root / "public/christmas/night"
lanczos = Image.Resampling.LANCZOS
projections = {
    "wide": (2080, 1315, 220, 145, 1640, 1025),
    "tall": (1170, 2700, 210, 505, 750, 1690),
}
def blend_far_snow(image):
    # The source snow mesh ends far outside the original portrait frame.
    # Extend only its uniform snow colour into the now-visible polar margins.
    # Never sample or modify the central rail/objects/lighting region.
    data = np.asarray(image).astype(np.float32).copy()
    h,w,_ = data.shape
    cap = round(h*.24)
    grid = np.arange(cap)[:,None]
    for top in (True,False):
        outside = data[:cap] if top else data[:-cap-1:-1]
        cut = np.argmax(outside[:,:,0]>101, axis=0)
        if not (outside[:,:,0]>101).any(axis=0).all():
            raise ValueError("Snow continuation cap reaches no true snow")
        # Neighbours at the real snow edge avoid dark antialias and keep
        # the soft viewport-wide illumination gradient.
        depth = max(4,round(h*.006))
        offset = cut[None,:]+np.arange(depth,2*depth)[:,None]
        assert int(offset.max()) < cap
        colour = np.median(outside[offset,np.arange(w)[None,:]],axis=0)
        colour = np.asarray(Image.fromarray(colour[None,:,:].astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius=9)))[0]
        fade = np.clip((grid-cut[None,:]-2)/depth,0,1)
        fade = fade*fade*(3-2*fade)
        outside[:] = outside*fade[:,:,None]+colour[None,:,:]*(1-fade[:,:,None])
    return Image.fromarray(data.round().astype(np.uint8))

previews = {}
for (aspect, (width, height, left, top, old_w, old_h)), folder in zip(projections.items(), sys.argv[1:]):
    for stage in ("", "stage3-"):
        stem = f"night-village-53-{stage}{aspect}"
        previous = Image.open(assets / f"{stem}.webp").convert("RGB").resize((old_w, old_h), lanczos)
        png = Path(folder) / f"{stem}.png"
        extended = Image.open(png).convert("RGB")
        if aspect=="tall": extended = blend_far_snow(extended)
        expanded = extended.resize((width, height), lanczos)
        if png.stat().st_size == 0:
            raise OSError(f"{png} was not rendered")
        # Gradually transfer to the released plate 54 px inside the new
        # render, keeping the clearance rails themselves actually rendered.
        feather = 54
        x = np.arange(old_w)
        y = np.arange(old_h)
        u = np.minimum(x, old_w-1-x)
        v = np.minimum(y, old_h-1-y)
        edge = np.minimum(u[None,:],v[:,None])
        t = np.clip(edge/feather, 0, 1)
        alpha = (255*t*t*(3-2*t)).round().astype(np.uint8)
        border = (edge<feather)&(edge>6)
        reference = np.asarray(previous).astype(np.int16)
        outside = np.asarray(expanded.crop((left,top,left+old_w,top+old_h))).astype(np.int16)
        # Compare blurred pixels, separating art/framing differences from
        # the low-sample Cycles noise and WebP texture variance.
        aligned = expanded.crop((left,top,left+old_w,top+old_h))
        difference = np.asarray(previous.filter(ImageFilter.GaussianBlur(2))).astype(np.int16)-np.asarray(aligned.filter(ImageFilter.GaussianBlur(2))).astype(np.int16)
        print(stem, "mean old→new overlap abs RGB:", np.mean(abs(difference[border]),axis=0).round(2),
              "signed seam RGB:", np.median((reference-outside)[border],axis=0).round(2))
        expanded.paste(previous, (left,top), Image.fromarray(alpha))
        target = f"{stem}-full.webp"
        expanded.save(assets/target,"WEBP",quality=83 if aspect=="wide" else 80,method=6)
        thumb=expanded.copy();thumb.thumbnail((96,120), lanczos)
        b=io.BytesIO();thumb.save(b,"WEBP",quality=54,method=6)
        previews[target]="data:image/webp;base64,"+base64.b64encode(b.getvalue()).decode("ascii")
        print(target,(assets/target).stat().st_size,len(b.getvalue()))
assert len(previews)==4
(root/"src/christmas/city/nightPlatePreview.ts").write_text(
    "// Exact, tiny thumbnails for the initial loading paint; one full plate request follows.\n"
    "export const nightPlatePreviews:Readonly<Record<string,string>>="+json.dumps(previews,ensure_ascii=False,indent=2)+";\n"
)
