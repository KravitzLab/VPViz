import numpy as np,pandas as pd
from PIL import Image
from scipy.ndimage import binary_closing,binary_fill_holes,label,map_coordinates
from scipy.optimize import differential_evolution
import matplotlib.pyplot as plt
d=pd.read_csv('stereo.mapped_bins.csv.gz')
x0,x1=d.xbin.min(),d.xbin.max();y0,y1=d.ybin.min(),d.ybin.max()
src=np.zeros((y1-y0+1,x1-x0+1),bool)
q=d[d.total>=1000]
src[q.ybin-y0,q.xbin-x0]=True
# Figure taken from accepted manuscript Fig 1A central Stereo-seq dominant-class map.
im=np.array(Image.open('hecker_stereo_crop2.png').convert('RGB'))
mask=(im.max(2)-im.min(2)>16)&(im.max(2)<246)
mask[:35]=False;mask[:,:60]=False;mask[:,737:]=False
mask=binary_closing(mask,iterations=5)
lab,n=label(mask)
counts=np.bincount(lab.ravel());counts[0]=0
mask=binary_fill_holes(lab==counts.argmax())
# Use reference mask in image coords; map every pixel to source, optimize IoU.
# Downsample mask for speed.
yy,xx=np.mgrid[0:im.shape[0]:3,0:im.shape[1]:3]
target=mask[::3,::3]
def render(p,flipx,flipy):
 tx,ty,sx,sy=p
 u=(xx-tx)/sx;v=(yy-ty)/sy
 if flipx:u=(x1-x0)-u
 if flipy:v=(y1-y0)-v
 return map_coordinates(src.astype('uint8'),[v,u],order=0,mode='constant',cval=0).astype(bool)
def score(p,fx,fy):
 m=render(p,fx,fy);return -(m&target).sum()/(m|target).sum()
results=[]
for fx in [False,True]:
 for fy in [False,True]:
  r=differential_evolution(score,[(40,100),(35,90),(5.8,7.2),(5.2,6.6)],args=(fx,fy),seed=15,popsize=8,maxiter=30,polish=False)
  results.append((float(-r.fun),fx,fy,r.x.tolist()))
results.sort(reverse=True)
print(results)
iou,fx,fy,params=results[0]
tx,ty,sx,sy=params
d['px']=tx+sx*((x1-d.xbin) if fx else d.xbin-x0)
d['py']=ty+sy*((y1-d.ybin) if fy else d.ybin-y0)
fig,axs=plt.subplots(2,2,figsize=(11,8),layout='constrained')
axs[0,0].imshow(im);axs[0,0].set_title('Published dominant-class map (Hecker Fig. 1A)')
axs[0,1].imshow(im,alpha=.55);axs[0,1].contour(xx,yy,render(params,fx,fy),levels=[.5],colors=['cyan'],linewidths=1.4);axs[0,1].set_title(f'Raw bin footprint, IoU={iou:.3f}')
for ax,g in zip(axs[1],['PPP1R1B','LHX8']):
 ax.imshow(im,alpha=.45)
 z=d[d.total>=1000].copy();rates=1e4*z[g]/z.total
 sel=(rates>=rates.quantile(.95))&(rates>0)
 ax.scatter(z.px[sel],z.py[sel],s=7,c='magenta' if g=='LHX8' else 'cyan',alpha=.8)
 ax.set_title(g+' top 5% (raw marker counts)')
for ax in axs: 
 for a in ax:a.axis('off');a.set_xlim(0,im.shape[1]);a.set_ylim(im.shape[0],0)
fig.savefig('stereo_figure_registered.png',dpi=150)
import json
json.dump({'fits':[{'iou':i,'flip_x':fx,'flip_y':fy,'params':p} for i,fx,fy,p in results],'source_range':[int(x0),int(x1),int(y0),int(y1)]},open('stereo_registration.json','w'),indent=2)
d.to_csv('stereo_figure_coords.csv.gz',index=False)
