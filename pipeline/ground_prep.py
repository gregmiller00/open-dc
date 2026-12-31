"""Ground step 1: cache vectors (local frame) and whole-map height/class rasters in raw/cache/ground/ for ground.py.
Rasters are 1 m, row 0 = north edge, pixel centre at (XMIN+c+.5, ZMIN+r+.5)."""
import json,pickle,time,numpy as np,rasterio,shapely
from rasterio.features import rasterize
from rasterio.transform import Affine
from rasterio.enums import Resampling
from scipy import ndimage as nd
from shapely.geometry import Polygon,LineString
from shapely.ops import polygonize as _poly
import ground_bridges
from config import *
C=RAW/"cache"/"ground"; C.mkdir(parents=True,exist_ok=True)
H,W=ZMAX-ZMIN,XMAX-XMIN; AF=Affine(1,0,XMIN,0,1,ZMIN)
t0=time.time()
def log(*a): print(f"{time.time()-t0:5.0f}s",*a,flush=True)
def esri(g):
    """esri rings -> valid (multi)polygon in local frame; even-odd so ring order never matters"""
    out=None
    rs=[shapely.make_valid(Polygon([(p[0]-OX,OY-p[1]) for p in r])) for r in g["rings"] if len(r)>3]
    if not rs: return None
    rs.sort(key=lambda p:-p.area); out=rs[0]
    for r in rs[1:]: out=out.symmetric_difference(r)
    return out if out.area>.02 else None
def polys(n): return [(f["a"],g) for f in json.load(open(RAW/f"vec/{n}.json"))["features"] if f.get("g") and (g:=esri(f["g"])) is not None]
def lines(n): return [(f["a"],LineString([(q[0]-OX,OY-q[1]) for q in p])) for f in json.load(open(RAW/f"vec/{n}.json"))["features"] if f.get("g") for p in f["g"].get("paths",[]) if len(p)>1]
def ras(gs,val=1,out=None,touch=False):
    gs=[g for g in gs if g is not None and not g.is_empty]
    if out is None: out=np.zeros((H,W),np.uint8)
    if gs: rasterize([(g,val) for g in gs],out=out,transform=AF,all_touched=touch)
    return out
def vectors():
    V={}
    for n in ["road","sidewalk","bridge","water","rec","pool"]: V[n]=[(a["DESCRIPTION"].strip().capitalize() if "DESCRIPTION" in a else n,g) for a,g in polys(n)]; log(n,len(V[n]))
    V["natpark"]=[(a.get("NAME") or "",g) for a,g in polys("natpark")]; V["dcpark"]=[(a.get("NAME") or "",g) for a,g in polys("dcpark")]
    V["barrier"]=[(a["DESCRIPTION"],g) for a,g in lines("barrier")]; V["railroads"]=[(a["DESCRIPTION"],g) for a,g in lines("railroads")]
    V["subblock"]=lines("subblock"); V["bld"]=[(i,esri(f["g"])) for i,f in enumerate(json.load(open(RAW/"vec/buildings.json"))["features"]) if f.get("g")]
    V["grate"]=[(f["g"]["x"]-OX,OY-f["g"]["y"]) for f in json.load(open(RAW/"vec/grate.json"))["features"]]
    V["markings"]=[(f["a"]["MARKINGTYPE"],f["a"]["MARKINGDETAIL"],f["g"]["x"]-OX,OY-f["g"]["y"]) for f in json.load(open(RAW/"vec/markings.json"))["features"]]
    o=[]
    import warnings; warnings.filterwarnings("ignore")
    def proj(gs): x,y=to_sp.transform([p["lon"] for p in gs],[p["lat"] for p in gs]); return np.c_[np.array(x)-OX,OY-np.array(y)]
    for e in json.load(open(RAW/"osm/land.json"))["elements"]:
        t=e.get("tags",{}); g=None
        if e["type"]=="way" and len(e.get("geometry",[]))>3: g=shapely.make_valid(Polygon(proj(e["geometry"])))
        elif e["type"]=="relation":
            L=[LineString(proj(m["geometry"])) for m in e["members"] if m.get("geometry") and m["role"]!="inner"]; I=[LineString(proj(m["geometry"])) for m in e["members"] if m.get("geometry") and m["role"]=="inner"]
            P=lambda q: shapely.unary_union(list(_poly(shapely.unary_union(q)))) if q else None
            g=P(L)
            if g is not None and I and (i:=P(I)) is not None: g=g.difference(i)
        if g is not None and not g.is_empty: o.append((t,g))
    V["land"]=o
    V["hw"]=[(e.get("tags",{}),LineString(proj(e["geometry"]))) for e in json.load(open(RAW/"osm/highways.json"))["elements"] if len(e.get("geometry",[]))>1]
    pickle.dump(V,open(C/"vec.pkl","wb")); log("vectors",{k:len(v) for k,v in V.items()}); return V
def masked_gauss(A,M,s):
    m=M.astype(np.float32); return nd.gaussian_filter(np.where(M,A,0).astype(np.float32),s),nd.gaussian_filter(m,s)
def fill(A,M):
    i=nd.distance_transform_edt(~M,return_distances=False,return_indices=True); return A[tuple(i)]
def smooth(A,M,s):
    """gaussian inside M, nearest value outside"""
    n,d=masked_gauss(A,M,s); B=np.where(M,n/np.maximum(d,1e-6),0).astype(np.float32); return fill(B,M)
def heights(V):
    with rasterio.open(RAW/"ras/dtm.tif") as d: A=np.maximum(d.read(1),-1.5)
    R={"Road","Intersection"}; D={"Paved drive","Parking lot","Alley"}
    dl=real_decks(V,A); pickle.dump(dl,open(C/"decks.pkl","wb")); log("decks",len(dl)); deck=ras(dl)>0
    street=ras([g for k,g in V["road"] if k in R]+[g for k,g in V["sidewalk"] if k=="Crosswalk"])>0
    drive=ras([g for k,g in V["road"] if k in D])>0
    va=va_roads(V); street|=ras(va)>0; pickle.dump(va,open(C/"va.pkl","wb"))
    water=ras([g for k,g in V["water"]])>0
    np.save(C/"m_street.npy",street); np.save(C/"m_deck.npy",deck); np.save(C/"m_water.npy",water); log("masks")
    rd=(street|drive)&~deck
    cliff=nd.morphological_gradient(A,size=3)>.75; v=nd.binary_erosion(rd)|(rd&~nd.binary_dilation(nd.binary_erosion(rd),iterations=2)); v&=~cliff
    Hr=smooth(A,v,1.8); Hr=edge_aware(A,v,Hr,nd.binary_dilation(cliff&nd.binary_dilation(rd,iterations=2),iterations=5)); np.save(C/"m_cliff.npy",nd.binary_dilation(cliff&nd.binary_dilation(rd,iterations=3),iterations=3)); np.save(C/"Hr.npy",Hr.astype(np.float32)); log("Hr")
    # raised ground: true DTM away from roads, kerb height next to them, vertical wall when the cut is deep
    off=~rd&~deck
    far=nd.distance_transform_edt(~rd).astype(np.float32); base=smooth(A,off&(far>2.2),.9)
    np.save(C/"Hb.npy",base.astype(np.float32)); np.save(C/"dR.npy",np.minimum(far,60).astype(np.float32)); log("Hb"); del base,far
    S=np.empty((H,W),np.float32)
    with rasterio.open(RAW/"ras/dsm.tif") as d:
        for r in range(0,H,512): w=min(512,H-r); S[r:r+w]=d.read(1,window=((2*r,2*(r+w)),(0,2*W))).reshape(w,2,W,2).min((1,3))
    # deck tops: opening removes cars, then smooth; everything stays inside the deck mask
    up=deck&(S>A+2.); n,d=masked_gauss(S,up,7); ok=deck&~((d>.02)&(d>.5*nd.gaussian_filter(deck.astype(np.float32),7))&(S<n/np.maximum(d,1e-6)-1.6)); ok=(ok&nd.binary_erosion(deck))|(ok&~nd.binary_dilation(ok&nd.binary_erosion(deck),iterations=3)); S=np.where(deck,fill(S,ok),S); del n,d,up,ok
    er=nd.minimum_filter(np.where(deck,S,1e3).astype(np.float32),7); op=nd.maximum_filter(np.where(deck,er,-1e3).astype(np.float32),7); T=smooth(op,deck,2.5)
    for o in ground_bridges.OWN: # a surveyed line beats laser heights full of tree tops
        if "line" in o: y,x=np.nonzero(ras([g.buffer(3) for g in dl if g.contains(shapely.Point(*o["at"]))])); T[y,x]=ground_bridges.line(o,x+XMIN+.5,y+ZMIN+.5)
    np.save(C/"Ht.npy",T.astype(np.float32)); log("Ht")
    # ground under decks: DTM unless the DTM still holds the deck
    bad=deck&(A>T-2.3); hid=ras([g for k,g in V["road"] if k.startswith("Hidden")]+[g for k,g in V["sidewalk"] if k.startswith("Hidden")])>0
    L=A.copy(); lab,n=nd.label(deck); ob=nd.find_objects(lab); fixed=0
    for i,sl in enumerate(ob):
        s=tuple(slice(max(0,q.start-14),q.stop+14) for q in sl); b=bad[s]&(lab[s]==i+1)
        if b.sum()<4: continue
        # low neighbours: real road or ground pixels around, at least 2.3 m under the deck
        src=(~deck[s]&(A[s]<np.median(T[s][b])-2.3)&nd.binary_dilation(lab[s]==i+1,iterations=6))|((lab[s]==i+1)&~bad[s])
        if src.sum()<4: L[s][b]=T[s][b]-4.8; continue
        ys,xs=np.nonzero(src); k=np.random.default_rng(1).permutation(len(ys))[:400]; ys,xs=ys[k],xs[k]; py,px=np.nonzero(b); v=A[s][ys,xs]; o=np.empty(len(py),np.float32)
        for a in range(0,len(py),4000): d2=(py[a:a+4000,None]-ys)**2+(px[a:a+4000,None]-xs)**2+4.; w=1/d2**1.5; o[a:a+4000]=(w*v).sum(1)/w.sum(1)
        L[s][b]=np.minimum(o,T[s][b]-4.2); fixed+=1
    L=np.where(deck,nd.gaussian_filter(np.where(deck,L,A),1.5),A).astype(np.float32); np.save(C/"Hl.npy",L); log("Hl",fixed,"of",n)
def edge_aware(A,v,H_,near):
    """bilateral smoothing next to retaining walls so an upper and a sunken road never blend"""
    i=nd.distance_transform_edt(~v,return_distances=False,return_indices=True); py,px=np.nonzero(near); cy,cx=i[0][py,px],i[1][py,px]; c=A[cy,cx]; del i; n=np.zeros(len(py)); d=np.zeros(len(py)); w0=[]
    for oy in range(-4,5):
        for ox in range(-4,5):
            y,x=np.clip(cy+oy,0,H-1),np.clip(cx+ox,0,W-1); a=A[y,x]; w=v[y,x]*np.exp(-(oy*oy+ox*ox)/6.5-((a-c)/.4)**2); n+=w*a; d+=w
    H_[py,px]=np.where(d>1e-3,n/np.maximum(d,1e-6),c); log("edge aware",len(py)); return H_
def real_decks(V,A):
    """planimetric bridge polygons that really stand above something"""
    hid=[g for k,g in V["road"]+V["sidewalk"] if k.startswith("Hidden")]; T=shapely.STRtree(hid); o=[]
    with rasterio.open(RAW/"ras/dsm.tif") as d:
        for k,g in V["bridge"]:
            if k not in("Bridge","Pedestrian bridge"): continue
            x0,z0,x1,z1=[int(q) for q in g.bounds]; X,Z=np.meshgrid(np.arange(x0,x1+1,2.)+.5,np.arange(z0,z1+1,2.)+.5); P=np.c_[X.ravel(),Z.ravel()]; P=P[shapely.contains_xy(g,P)]
            if len(P)<3: continue
            s=np.array([q[0] for q in d.sample(np.c_[P[:,0]+OX,OY-P[:,1]])]); r=np.clip((P[:,1]-ZMIN).astype(int),0,H-1); c=np.clip((P[:,0]-XMIN).astype(int),0,W-1); up=np.median(s-A[r,c]); h=sum(hid[i].intersection(g).area for i in T.query(g,predicate="intersects"))
            if up>1. or h>.12*g.area: o.append(g)
    return o
def va_roads(V):
    """Arlington side has no DC planimetrics: buffer OSM centrelines there"""
    dc=shapely.unary_union([shapely.box(*g.bounds) for k,g in V["road"] if k in("Road","Intersection")]).buffer(12); w=dict(motorway=11,trunk=10,primary=12,secondary=11,tertiary=10,residential=8.5,unclassified=8,service=5,motorway_link=6.5,trunk_link=6.5,primary_link=6,secondary_link=6,tertiary_link=6,living_street=6,cycleway=3)
    shapely.prepare(dc); o=[]
    for t,l in V["hw"]:
        h=t.get("highway"); 
        if h not in w or t.get("tunnel") or t.get("bridge") or l.centroid.x>-1200 or dc.contains(l) : continue
        r=l.buffer((float(t["lanes"])*3.4+1 if t.get("lanes","").isdigit() else w[h])/2,cap_style="flat"); 
        r=r.difference(dc) if dc.intersects(r) else r
        if not r.is_empty: o.append(r)
    return o
if __name__=="__main__":
    import sys
    V=pickle.load(open(C/"vec.pkl","rb")) if (C/"vec.pkl").exists() and "-f" not in sys.argv else vectors()
    heights(V)
