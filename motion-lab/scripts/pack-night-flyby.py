"""Pack consistently registered 24-pose and 3 x 8 pose atlases."""
from pathlib import Path
from PIL import Image,ImageChops
import sys
src,dest=map(Path,sys.argv[1:]);dest.mkdir(parents=True,exist_ok=True)
def pack(names,w,h,cols,output):
    im=Image.new('RGBA',(w*cols,h*(len(names)//cols)))
    bounds=[];frames=[]
    for i,name in enumerate(names):
        f=Image.open(src/(name+'.png')).convert('RGBA')
        assert f.size==(w,h), (name,f.size)
        a,b,c,d=f.getchannel('A').getbbox()
        assert a>2 and b>2 and c<w-2 and d<h-2, (name,a,b,c,d)
        bounds.append((a,b,c,d));frames.append(f)
        im.paste(f,((i%cols)*w,(i//cols)*h))
    for i,f in enumerate(frames):
        assert ImageChops.difference(f.convert('RGB'),frames[(i+1)%len(frames)].convert('RGB')).getbbox(),names[i]
    im.save(dest/output,'WEBP',method=6,quality=87,alpha_quality=100,exact=True)
    print(output,im.size,(dest/output).stat().st_size,'bounds',bounds)
pack(['team-%02d'%i for i in range(24)],512,206,4,'santa-flyby-team.webp')
pack(['box-%d-%02d'%(j,i) for j in range(3) for i in range(8)],112,112,8,'santa-flyby-gifts.webp')
