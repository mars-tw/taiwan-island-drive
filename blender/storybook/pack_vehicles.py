from hull import *
import cars,train,plane,colorsys
D={}
def put(n,T,U,part,piv):
    for p in np.unique(part):
        k=part==p; o=np.array(piv.get(p,(0,0,0)),float); D[f'{n}|{p}|P']=(T[k]-o).astype(np.float32); D[f'{n}|{p}|U']=U[k].astype(np.float32); D[f'{n}|{p}|O']=o.astype(np.float32)
for n in cars.CFG:
    T,U,part,at,R,piv,ref=cars.build(n); save(n,at,True); put(n,T,U,part,piv); D[f'{n}|ref|R']=np.array(ref,np.float32)
T,U,part,at,R=train.build(); save('train',at,False); put('train',T,U,part,{})
T,U,part,at,R,piv=plane.build(); save('aircraft',at,False); put('aircraft',T,U,part,piv)
# second livery: exactly the colour shift the menu picture uses (hue-rotate 140deg, saturate .65)
def hue(a,deg):
    c,s=np.cos(np.radians(deg)),np.sin(np.radians(deg)); return np.array([[.213+c*.787-s*.213,.715-c*.715-s*.715,.072-c*.072+s*.928],[.213-c*.213+s*.143,.715+c*.285+s*.140,.072-c*.072-s*.283],[.213-c*.213-s*.787,.715-c*.715+s*.715,.072+c*.928+s*.072]])
def sat(v): return np.array([[.213+.787*v,.715-.715*v,.072-.072*v],[.213-.213*v,.715+.285*v,.072-.072*v],[.213-.213*v,.715-.715*v,.072+.928*v]])
a=at[...,:3]@hue(None,140).T; a=np.clip(a,0,255)@sat(.65).T; save('aircraft2',np.clip(a,0,255),False)
np.savez_compressed(W+'build/vehicles.npz',**D)
