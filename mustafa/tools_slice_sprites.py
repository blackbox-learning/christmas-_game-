from PIL import Image
import numpy as np
from scipy import ndimage as ndi
im=Image.open('/mnt/user-data/uploads/image_282_29.webp').convert('RGB')
S=3
im=im.resize((im.width*S,im.height*S),Image.LANCZOS)
a=np.array(im).astype(int)
boxes={ # in original coords x0,y0,x1,y1
 'hero':(150,0,316,208),'run':(18,212,125,352),'rest':(128,212,225,352),
 'walk':(226,212,316,352),'jump':(12,372,125,482),'die':(130,384,270,482)}
import os
os.makedirs('public/assets/elf',exist_ok=True)
for n,(x0,y0,x1,y1) in boxes.items():
    c=a[y0*S:y1*S,x0*S:x1*S]
    mx=c.max(2);mn=c.min(2)
    bgish=((mx-mn)<38)&(mx>165)  # light, low saturation
    # flood: bg connected to border
    lab,_=ndi.label(bgish)
    border=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
    bg=np.isin(lab,list(border))
    fg=~bg
    # keep largest component(s) of fg, drop watermark specks
    l2,k=ndi.label(fg)
    sizes=ndi.sum(fg,l2,range(1,k+1))
    keep=np.zeros_like(fg)
    for i,s in enumerate(sizes,1):
        if s>0.04*sizes.max(): keep|=(l2==i)
    keep=ndi.binary_fill_holes(keep)
    keep=ndi.binary_opening(keep,iterations=1)
    alpha=ndi.gaussian_filter(keep.astype(float),0.8)
    out=np.dstack([c.astype(np.uint8),(alpha*255).astype(np.uint8)])
    img=Image.fromarray(out,'RGBA')
    bb=img.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox()
    img=img.crop(bb); img.save(f'public/assets/elf/{n}.png'); print(n,img.size)
# contact sheet
names=list(boxes);W=sum(Image.open(f'public/assets/elf/{n}.png').width for n in names)+10*len(names)
sh=Image.new('RGBA',(W,500),(60,90,140,255));x=0
for n in names:
    i=Image.open(f'public/assets/elf/{n}.png');sh.paste(i,(x,0),i);x+=i.width+10
sh.save('/home/claude/contact.png')
