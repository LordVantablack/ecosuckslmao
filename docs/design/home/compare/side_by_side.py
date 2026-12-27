import os
HERE = os.path.dirname(os.path.abspath(__file__))
import sys
from PIL import Image,ImageChops
import numpy as np
ns=sys.argv[2:]
ims=[]
for n in ns:
    d=Image.open(f'{HERE}/out/{n}-d.png').convert('RGB');b=Image.open(f'{HERE}/out/{n}-b.png').convert('RGB')
    x=np.asarray(ImageChops.difference(d,b)).max(2)>40
    print(n,f'{x.mean()*100:.2f}% differ', 'rows', (np.where(x.any(1))[0][[0,-1]].tolist() if x.any() else None))
    ims+= [d,b]
w,h=ims[0].size;W=Image.new('RGB',((w+10)*len(ims),h),'#c0c')
for i,m in enumerate(ims):W.paste(m,((w+10)*i,0))
W.save(sys.argv[1])
