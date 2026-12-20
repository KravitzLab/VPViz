import pandas as pd,numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt
d=pd.read_csv('stereo_figure_coords.csv.gz');d=d[d.total>=1000].copy()
a=np.array(Image.open('hecker_stereo_crop2.png').convert('RGB'),float)
x=np.rint(d.px).astype(int).to_numpy();y=np.rint(d.py).astype(int).to_numpy()
support=np.zeros(a.shape[:2],bool);support[y,x]=True;support=distance_transform_edt(~support)<=5
depth=d.groupby('xbin').py.transform('max')-d.py
dual=(d['NKX2-1']>0)&(d.LHX6>0)
out=[]
for tol in [15,25,35]:
 mask=(np.linalg.norm(a-[37,65,35],axis=2)<=tol)&support
 dist=distance_transform_edt(~mask)
 for mid in [555,570,585]:
  for deep in [50,65,80]:
   for inner,outer in [(15,90),(20,110),(30,130)]:
    v=abs(d.px-mid).between(inner,outer)&depth.between(0,deep)
    for dx,dy in [(0,0),(-3,0),(3,0),(0,-3),(0,3)]:
     dis=dist[y+dy,x+dx]
     for exclusion in [5,10,20]:
      q=v&(dis>exclusion)
      out.append(dict(tol=tol,midline=mid,depth=deep,inner=inner,outer=outer,dx=dx,dy=dy,exclusion=exclusion,region_bins=int(v.sum()),remaining=int(q.sum()),dual=int((q&dual).sum()),nkx=int((q&(d['NKX2-1']>0)).sum()),lhx6=int((q&(d.LHX6>0)).sum())))
r=pd.DataFrame(out);r.to_csv('stereo_pallidal_sensitivity.csv',index=False)
print(r.groupby('exclusion')[['region_bins','remaining','dual','nkx','lhx6']].agg(['min','median','max']).to_string())
print('n',len(r),'configs any dual',sum(r.dual>0))
