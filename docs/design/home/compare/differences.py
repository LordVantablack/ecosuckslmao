import os
HERE = os.path.dirname(os.path.abspath(__file__))
import sys,numpy as np
from PIL import Image,ImageChops
for n in sys.argv[1:]:
    d,b=[Image.open(f'{HERE}/out/{n}-{k}.png').convert('RGB') for k in 'db']
    x=np.asarray(ImageChops.difference(d,b)).max(2)>40
    r=np.where(x.any(1))[0]; out=[]
    if len(r):
        for g in np.split(r,np.where(np.diff(r)>12)[0]+1):
            c=np.where(x[g[0]:g[-1]+1].any(0))[0]; out.append(f'{g[0]}-{g[-1]}: x{c[0]}-{c[-1]} n{x[g[0]:g[-1]+1].sum()}')
    print(n,f'{x.mean()*100:.2f}%',out)
