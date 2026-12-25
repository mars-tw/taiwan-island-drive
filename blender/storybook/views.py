from paint import *
def fg(rgb,tol=26):
    """object mask on the flat grey sheet: flood from the border"""
    bg=np.median(np.concatenate([rgb[:6].reshape(-1,3),rgb[-6:].reshape(-1,3)]),0)
    d=np.abs(rgb-bg).max(2); lab,n=nd.label(d<tol); ids=np.unique(np.r_[lab[0],lab[-1],lab[:,0],lab[:,-1]]); out=~np.isin(lab,ids[ids>0])
    return out
def boxes(mask,minarea=9000):
    lab,n=nd.label(nd.binary_dilation(mask,iterations=2)); r=[]
    for i,s in enumerate(nd.find_objects(lab),1):
        m=(lab[s]==i)&mask[s]
        if m.sum()>minarea: ys,xs=np.where(m); r.append((s[1].start+xs.min(),s[0].start+ys.min(),s[1].start+xs.max()+1,s[0].start+ys.max()+1))
    return r
if __name__=='__main__':
    for id in ['train_views','car_views','rally_views','suv_views','van_views','plane_views']:
        g=load(id); print(id,g.shape,[tuple(map(int,b)) for b in boxes(fg(g))])
