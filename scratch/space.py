"""Generate the four sky domes, all noise and lighting generated locally."""
from PIL import Image
import numpy as np
from scipy.ndimage import map_coordinates
from pathlib import Path
w,h=2048,1440
y,x=np.mgrid[0:h,0:w].astype('f')/h
x-=w/h/2
def noise(x,y,scale):
    g=np.random.randn(256,256).astype('f')
    return map_coordinates(g, [y*scale+125,x*scale+126],order=1,mode='wrap')
def fbm(u,v,n=8):
    n0=0
    for i in range(n):
        f=1.99**i
        n0+=noise(u,v,f)*.61**i
        u,v=.8*u+.6*v,.8*v-.6*u
    return n0
def rgb(v):return np.array(v,dtype='f')[:,None,None]
def color(t,cols):
    return np.stack([np.interp(t,np.linspace(0,1,len(c)),c).astype('f') for c in zip(*cols)])
def sat(t):return np.clip(t,0.,1.)
def light(x,y,r):
    return np.exp(-(x*x+y*y)/(r*r))
for i,(c0,c1,c2,c3) in enumerate([
    [(1,4,16),(15,39,81),(54,131,227),(148,241,255)],
    [(6,3,22),(46,24,94),(161,78,242),(253,177,255)],
    [(13,4,19),(76,26,47),(248,91,44),(255,202,104)],
    [(2,9,24),(12,53,78),(5,175,195),(107,255,215)]]):
    np.random.seed(289+i)
    warp=fbm(x*4,y*4,5)
    d=y-.41+x*[.43,-.34,.27,-.11][i]+warp*.043
    gas=fbm(x*3+warp*.13,y*4)
    detail=fbm(x*9+gas*.13,y*9,8)
    t=.02+.38*light(x,y-.45,.55)+.13*gas
    t+=(.22+.12*detail)*np.exp(-abs(d)*6)
    t+=.16*np.exp(-abs(d)*55)
    sky=color(t,[c0,c1,c2,c3])
    sky+=rgb(c2)*.24*light(x,y-.44,.38)
    # Pinpoint stars scattered through the dust.
    for j in range(10000):
        a,b=np.random.randint(0,w),np.random.randint(0,h)
        z=np.random.rand()**6
        size=1+int(z*4)
        l=max(a-size,0);r=min(a+size+1,w)
        u=max(b-size,0);v=min(b+size+1,h)
        q,p=np.mgrid[u:v,l:r]
        star=(p-a)**2+(q-b)**2
        sky[:,u:v,l:r]+=(np.exp(-star/(.3+.74*z))+z*.13*np.exp(-star*.14))*(34+z*198)
    u=x-[.094,-.116,.034,.014][i];v=y-[.29,.316,.262,.312][i]
    R=[.206,.184,.146,.175][i]
    rho=np.hypot(u,v)
    r=rho/R
    z=np.sqrt(sat(1-r*r))
    a=u/R;b=v/R
    edge=np.abs(r-1)
    angle=[-.31,.27,-.32,.19][i]
    dx=a*np.cos(angle)+b*np.sin(angle);dy=b*np.cos(angle)-a*np.sin(angle)
    sun= (-dx*.78+dy*.57-z*.36)
    bands=fbm(dx*2,dy*9+z+warp*.2,7)
    if i==1:bands=fbm(dx*6+z*2,dy*6,7)
    if i==2:bands=fbm(dx*7,dy*7,7)
    cloud=fbm(dx*8+z*4,dy*18+bands*.35,5)
    day=sat(sun+.13+.08*bands)
    if i>=2: day*=.022
    surface=rgb(c0)+rgb(c1)*(.09+day*.43)+rgb(c2)*day*(.74+.13*bands+.07*cloud)
    surface+=rgb(c3)*day**3*.36
    sunlit=sat(.6-.52*dx+.39*dy)
    if i==2:sunlit=np.maximum(.55,sunlit+bands*.14)
    atm=rgb(c2)*sunlit**2*(1.9*np.exp(-edge*11)+.62*np.exp(-edge*3.1))
    atm+=rgb(c3)*sunlit*(1.95*np.exp(-edge*180)+.58*np.exp(-edge*37))
    if i==3:atm*=1.24
    sky=np.where(r[None,:,:]<=1,surface,sky)+atm
    if i in (0,3):
        fold=np.maximum(0.,1.-dx*dx)
        kk=dy if i==0 else dy+np.sqrt(fold)*sat(-dy*6)*.96
        rr=np.sqrt(dx**2+(kk/.173)**2)
        ring=sat((rr-1.28)*50)*sat((2.12-rr)*17)
        ring*=.43+.32*np.sin(rr*72)+.16*np.sin(rr*310)+.23*np.sin(rr*513)
        ring+=np.exp(-abs(rr-2.27)*180)+np.exp(-abs(rr-1.4)*65)
        ring*=np.where((dy>0)|(r>1),1.,0.)
        if i==3:
            ring+=np.exp(-np.abs(kk)*18-dx**2*.42)*1.5
        sky+=rgb(c3)*ring*(.63 if i==0 else .9)
    # Directional glow toward the far end of the racetrack.
    sky+=rgb(c2)*light(x,y-.48,.16)*.64
    sky+=rgb(c3)*light(x,(y-.48)*6,.23)*.45
    sky+=160*light(x,y-.48,.065)
    sky*=1.-sat((y-.5)*3.)*.92
    sky+=np.random.randn(h,w)*2.1
    img=Image.fromarray(np.uint8(np.clip(sky,0,255)).transpose(1,2,0))
    img.save(Path('art')/f'world{i}.webp',quality=90)
    # Full-resolution output is used directly by Vite.
    print(i,flush=True)
