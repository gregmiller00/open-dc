"""Ground step 3: near tiles public/data/ground/i_j.bin. Run ground_prep.py and ground_land.py first.
usage: ground.py [i_j ...] [-w workers]   (no tiles = whole city)
main bufs  pos i16x4 (x,z rel. to tile centre and absolute y, 1/240 m; w = material) nrm i8x4n (w = shore distance/kerb flag) col u8x4 (sRGB tint, a = paving angle 0..255 -> 0..pi) idx
deck bufs  dpos dnrm dcol didx (bridges, casts shadow)      mark bufs mpos mcol midx (paint, kerb tops, covers; w = material)"""
import json,pickle,sys,time,math,numpy as np,shapely,triangle
from shapely.strtree import STRtree
from shapely.geometry import Polygon,LineString,Point,box
import dcb,ground_bridges
from config import *
C=RAW/"cache"/"ground"; Q=240.; G64=1/64
MAT=dict(paint=0,granite=3,brick=4,concrete=6,asphalt=14,sidewalk=15,paver=16,grass=17,gravel=18,water=19,wood=20,cobble=25,mulch=28,lineWhite=31,lineYellow=32,busRed=33,bikeGreen=34,plaza=35,flowers=36,exposed=37,court=38,sand=39,turf=40,dark=41,ramp=42,cover=43,grate=44,elm=45,limestone=2)
hx=lambda s:(int(s[0:2],16),int(s[2:4],16),int(s[4:6],16))
MALL=lambda x,z:(-1500<x<340 and -330<z<330) or (340<=x<1640 and -80<z<62)  # where tan walks are gravel
class R:
    """global inputs, loaded once per worker"""
    def __init__(s):
        s.V=V=pickle.load(open(C/"vec.pkl","rb")); s.H={k:np.load(C/f"{k}.npy",mmap_mode="r") for k in ["Hr","Hb","dR","Ht","Hl","m_cliff"]}
        st=pickle.load(open(C/"stats.pkl","rb")); s.f=[]  # features: (geom, prio, material, tint, height kind, tag)
        add=lambda g,p,m,c,k,t="":s.f.append((g,p,m,c,k,t))
        sb=V["subblock"]; s.sbt=STRtree([g for a,g in sb]); mall=box(545,-78,1605,36)
        s.V["va"]=pickle.load(open(C/"va.pkl","rb"))
        def grey(v,lo,hi,warm=(1,1,1)): a=float(np.clip(v,lo,hi)); return tuple(int(min(255,a*w)) for w in warm)
        sw=V["sidewalk"]; rp=shapely.point_on_surface([g for k,g in sw]); near=np.full(len(sw),-1); q,i=s.sbt.query_nearest(rp,max_distance=30,all_matches=False); near[q]=i
        for i,(k,g) in enumerate(sw):
            L,r,gg,n=st["sidewalk"][i]
            if k=="Crosswalk": add(g,20,"asphalt",hx("4b4c4f"),"R","xw"); continue
            if k=="Stairs": add(g,18,"granite",hx("a39e94"),"S","stairs"); continue
            pv="" if near[i]<0 else str(sb[near[i]][0].get("SIDEWALK_IB_PAVTYPE"))+str(sb[near[i]][0].get("SIDEWALK_OB_PAVTYPE"))
            brick=(pv.count("Brick")*.5+(.9 if (gg<.322 and r>.342 and 0<L<175) else 0)-(.6 if (n>30 and gg>.330) else 0))>=.5
            grav=n>20 and L>150 and r>.354 and gg>.336
            wide=2*g.area/max(g.length,1)
            rpz=g.centroid; mal=MALL(rpz.x,rpz.y)
            if grav and not mal: grav=False; tan=True
            else: tan=False
            m,c=("plaza",(182,168,140)) if tan else ("paver",(116,74,63)) if brick else ("gravel",(192,175,140)) if grav else ("plaza",(168,161,148)) if wide>7 and n>400 else ("sidewalk",(160,154,143))
            if k=="Hidden sidewalk": add(g,40,"sidewalk",(150,146,138),"L+","hid"); continue
            if not brick and g.intersects(mall): 
                a=g.intersection(mall); add(a,29,"gravel",(196,178,140),"G","walk")
            add(g,30,m,c,"G","walk")
        for i,(k,g) in enumerate(V["road"]):
            L,r,gg,n=st["road"][i]; L=L or 95; v=62+(np.clip(L,60,175)-60)*.36
            if k in("Road","Intersection"): add(g,34,"asphalt",grey(v,60,98,(1,1.01,1.03)),"R","street" if k=="Road" else "inter")
            elif k=="Alley": add(g,33,"concrete" if L>112 else "asphalt",grey(v*1.75,120,165,(1,.985,.94)) if L>112 else grey(v,62,92),"R","alley")
            elif k=="Paved drive": add(g,32,"concrete" if L>128 else "asphalt",grey(v*1.75,125,172,(1,.98,.93)) if L>128 else grey(v,62,95),"R","drive")
            elif k=="Parking lot": add(g,31,"asphalt",grey(v,60,96),"R","lot")
            elif k.startswith("Paved"): add(g,22,"paver" if (gg<.325 and r>.345) else "sidewalk",(116,74,63) if (gg<.325 and r>.345) else (154,149,139),"G","isl")
            elif k.startswith("Unpaved"): add(g,22,"grass",(0,0,0),"G","isl")
            elif k.lower().startswith("hidden") and "edian" in k: add(g,41,"sidewalk",(140,136,128),"L+","hid")
            else: add(g,42,"asphalt",(66,67,70),"L","hid")
        for g in V["va"]: add(g,36,"asphalt",(78,79,82),"R","street")
        for k,g in V["water"]: add(g,9,"water",(44,74,79) if k=="River" else (40,66,64) if k=="Pond" else (62,98,104),"W",k)
        for k,g in V["pool"]: add(g,11,"water",(52,112,126),"W","swim")
        for k,g in V["rec"]:
            if k in("Basketball court","Tennis court","Other recreational court"): add(g,26,"court",dict(B=(96,112,98),T=(72,104,122),O=(112,104,96))[k[0]],"G","rec")
            elif k=="Track": import ground_marks_howard as hw; add(g,27,"court",hw.TRACK if hw.near(g) else (142,74,62),"G","rec")
            elif k in("Football field","Soccer field"): add(g,25,"grass",(0,0,0),"G","rec")
        for t,g in V["land"]:
            lu=t.get("landuse"); na=t.get("natural"); le=t.get("leisure"); su=t.get("surface")
            if g is None: continue
            if lu=="flowerbed": add(g,44,"flowers",(200,80,106),"G")
            elif su=="artificial_turf": add(g,43,"turf",(74,112,52),"G")
            elif na=="sand" or su=="sand": add(g,43,"sand",(206,184,140),"G")
            elif le=="playground": add(g,46,"mulch",(120,92,66),"G")
            elif na in("scrub","shrubbery","wood") or lu=="forest": add(g,55,"grass",(1,0,0),"G","wood")
            elif lu in("construction","brownfield"): add(g,54,"mulch",(150,128,98),"G")
            elif na=="bare_rock": add(g,45,"granite",(150,146,138),"G")
        pk=[g for k,g in V["natpark"]]+[g for t,g in V["land"] if g is not None and (t.get("leisure") in("golf_course","park") and g.area>4000)]; pt=STRtree(pk); bb=STRtree([g for k,g in V["rec"] if k=="Baseball field"])
        wf=[x for x in s.f if x[5]=="walk" and x[1]==30]; wt=STRtree([x[0] for x in wf]); wm=[(x[2],x[3]) for x in wf]
        for i,g in V["bld"]: # ground under footprints is slab, so neither turf nor blades show through floors and plinths
            if g is not None and g.area>12:
                g=g.simplify(.35).buffer(-.35,join_style="mitre")
                if not g.is_empty: add(g,59,"concrete",(140,135,125),"G","slab")
        for k,g in pickle.load(open(C/"land.pkl","rb")):
            c=g.representative_point()
            if k=="wbrick": add(g,28,"paver",(116,74,63),"G","walk"); continue
            if k=="wtan": 
                if not MALL(c.x,c.y): add(g,28,"plaza",(182,168,140),"G","walk")
                else: add(g,28,"gravel",(196,178,140),"G","walk")
                continue
            if k=="apron": # continues the nearest walk's own paving up to the wall
                n=wt.nearest(c); m,cc=wm[n]; add(g,57,m,cc,"G","orth"); continue
            if k!="paving" and len(pt.query(c,predicate="intersects")) and not len(bb.query(c,predicate="intersects")): continue
            add(g,60,dict(paving="plaza",gravel="gravel",brick="paver")[k],dict(paving=(160,154,142),gravel=(200,180,142),brick=(122,82,70))[k],"G","orth")
        s.t=STRtree([x[0] for x in s.f]); s.deck=pickle.load(open(C/"decks.pkl","rb")); s.dt=STRtree(s.deck); s.tun=[g for k,g in V["bridge"] if k=="Tunnel entrance"]; s.tt=STRtree(s.tun)
        # places where the kerb drops: crosswalk ends and driveways
        rg=[x[0] for x in s.f]; s.wl={}
        s.drop=[]; walk=STRtree([x[0] for x in s.f if x[4]=="G" and x[5] in("walk","isl")]); wg=[x[0] for x in s.f if x[4]=="G" and x[5] in("walk","isl")]
        for x in s.f:
            if x[5]=="xw":
                b=x[0].boundary
                for i in walk.query(x[0],predicate="intersects"):
                    d=b.intersection(wg[i].buffer(.12))
                    for l in shapely.get_parts(shapely.line_merge(d) if d.geom_type=="MultiLineString" else d):
                        if l.length>1.6: s.drop.append((shapely.ops.substring(l,.55,l.length-.55),0.))
            elif x[5] in("drive","alley"): s.drop.append((x[0],.0))
        s.drt=STRtree([d[0] for d in s.drop]); s.hold=[]; s.bed={}; s.lc={}; s.LN=[None]
    def h(s,k,P):
        """bilinear sample of raster k at Nx2 points"""
        A=s.H[k]; fx=np.clip(P[:,0]-XMIN-.5,0,A.shape[1]-1.001); fy=np.clip(P[:,1]-ZMIN-.5,0,A.shape[0]-1.001); i=fx.astype(int); j=fy.astype(int); u=fx-i; v=fy-j
        x0,x1,y0,y1=i.min(),i.max()+2,j.min(),j.max()+2; B=np.asarray(A[y0:y1,x0:x1]); i=i-x0; j=j-y0
        return (B[j,i]*(1-u)+B[j,i+1]*u)*(1-v)+(B[j+1,i]*(1-u)+B[j+1,i+1]*u)*v
    def dropf(s,P):
        """0 at a dropped kerb .. 1 full kerb"""
        o=np.ones(len(P)); q=shapely.points(P); i,d=s.drt.query_nearest(q,max_distance=1.5,return_distance=True,all_matches=False); o[i[0]]=np.clip((d-.05)/1.35,0,1); return o
    def cliff(s,P): i=np.clip((P[:,0]-XMIN).astype(int),0,s.H["Hr"].shape[1]-1); j=np.clip((P[:,1]-ZMIN).astype(int),0,s.H["Hr"].shape[0]-1); return np.asarray(s.H["m_cliff"][j.min():j.max()+1,i.min():i.max()+1])[j-j.min(),i-i.min()]
    def raised(s,P,drops=True):
        r=s.h("Hr",P); cl=s.cliff(P)
        if cl.any(): # a strip between two road levels belongs to the upper one
            q=P[cl]; a=np.array([s.h("Hr",q+o) for o in((1.7,0),(-1.7,0),(0,1.7),(0,-1.7),(1.2,1.2),(-1.2,1.2),(1.2,-1.2),(-1.2,-1.2))]); hi,lo=a.max(0),a.min(0); r=r.copy(); r[cl]=np.where(hi-lo>.8,hi,r[cl])
        b=s.h("Hb",P); d=s.h("dR",P); off=.15*(s.dropf(P) if drops else 1.); off=np.where(off<.02,.012,off)
        w=np.clip((d-.6)/4.2,0,1); w=w*w*(3-2*w); k=np.clip((np.abs(b-r-.15)-.9)/.7,0,1)*(d<6); y=np.where(d>6,b,((r+off)*(1-w)+b*w)*(1-k)+b*k)
        for e,g in s.hold: # a walk that leads onto a deck keeps its level there instead of following the bank down
            q=shapely.points(P); m=(1-sst(np.clip((shapely.distance(q,e)-3)/4,0,1)))*shapely.dwithin(q,g,.05); y=y*(1-m)+(r+off)*m
        return y
    def H_(s,kind,P,const=0.):
        if kind=="R": return s.h("Hr",P)
        if kind=="G": return s.raised(P)
        if kind=="L": return s.h("Hl",P)
        if kind=="L+": return s.h("Hl",P)+.15
        if kind=="D": return s.h("Ht",P)
        if kind=="D+": return s.h("Ht",P)+.15
        return np.full(len(P),const)
    def water(s,fi):
        """constant level of a water polygon"""
        if fi in s.wl: return s.wl[fi]
        g=s.f[fi][0]; tag=s.f[fi][5]
        if tag=="River": v=.2
        else:
            x0,z0,x1,z1=g.bounds; n=max(.8,math.sqrt(g.area/300)); X,Z=np.meshgrid(np.arange(x0,x1,n),np.arange(z0,z1,n)); P=np.c_[X.ravel(),Z.ravel()]; P=P[shapely.contains_xy(g,P)] if len(P) else P
            if not len(P): P=np.array([[g.centroid.x,g.centroid.y]])
            e=shapely.get_coordinates(shapely.segmentize(g.exterior if g.geom_type=="Polygon" else max(g.geoms,key=lambda a:a.area).exterior,3)); c=np.array([[g.centroid.x,g.centroid.y]]); d=e-c; e=e+d/np.maximum(np.linalg.norm(d,axis=1,keepdims=True),.1)*1.2
            v=min(float(np.percentile(s.h("Hb",P),30)),float(np.percentile(s.h("Hb",e),25))-(.18 if tag!="Pond" else .1))
        s.wl[fi]=v; return v
    def lane(s,k):
        """index into s.LN (centreline, code) for a street polygon, 0 = none. code = lane width step + 16*phase of the first lane edge; the shader draws wheel paths and oil from it"""
        if k in s.lc: return s.lc[k]
        g=s.f[k][0]; best=None; nm=lambda v:int(float(v or 0)) if str(v or 0).replace(".","",1).isdigit() else 0
        for i in s.sbt.query(g,predicate="intersects"):
            a,L=s.V["subblock"][i]; n=nm(a["TOTALTRAVELLANESOUTBOUND"])+nm(a["TOTALTRAVELLANESINBOUND"])+nm(a["TOTALTRAVELLANESBIDIRECTIONAL"]); l=L.intersection(g).length
            if n and l>8 and (best is None or l>best[0]): best=(l,L,n,a)
        r=0
        if best:
            l,L,n,a=best; S=np.arange(1,L.length-1,max(2.,L.length/24)); P=shapely.get_coordinates(shapely.line_interpolate_point(L,S)); P2=shapely.get_coordinates(shapely.line_interpolate_point(L,S+.5)); d=P2-P; d/=np.maximum(np.linalg.norm(d,axis=1,keepdims=True),1e-6); v=np.c_[-d[:,1],d[:,0]]
            from ground_marks import chords
            E=chords(g,P,v,24.); ok=~np.isnan(E).any(1)
            if ok.sum()>1:
                kl,kr=np.nanmedian(E[ok],0); pk=nm(a["TOTALPARKINGLANES"]); one=a["SUMMARYDIRECTION"] if a["SUMMARYDIRECTION"] in("OB","IB") else None; b=lambda q:sum(1.5 for z in("CONVENTIONAL","CONTRAFLOW","BUFFERED","PROTECTED") if a["BIKELANE_"+z] in(q,"BD"))
                a1=kr-(2.3 if pk>=2 or (pk==1 and one!="IB") else 0)-b("OB"); a0=kl+(2.3 if pk>=2 or (pk==1 and one=="IB") else 0)+b("IB"); lw=(a1-a0)/n
                if 2.5<lw<4.6: q=int(np.clip(round((lw-2.4)/.15),1,15)); w=2.4+.15*q; s.LN.append((L,q+16*(int(round((a0%w)/w*16))%16))); r=len(s.LN)-1
        s.lc[k]=r; return r
import shapely.ops
def parts(g,t="Polygon"): return [p for p in shapely.get_parts(shapely.get_parts(g)) if p.geom_type==t and (p.area>0 if t=="Polygon" else p.length>0)]
def stairs(r,g):
    """split a stair polygon into treads; returns [(polygon,height)] or None when the terrain hardly climbs"""
    P=shapely.get_coordinates(shapely.segmentize(g.buffer(.3),.7)); 
    if len(P)<6: return None
    z=r.h("Hb",P); A=np.c_[P-P.mean(0),np.ones(len(P))]; cf=np.linalg.lstsq(A,z,rcond=None)[0]; m=math.hypot(cf[0],cf[1])
    if m<.09: return None
    u=cf[:2]/m; mr=g.minimum_rotated_rectangle; c=shapely.get_coordinates(mr)
    if len(c)>=4: # snap to the rectangle's axes
        e=[(c[i+1]-c[i])/max(np.linalg.norm(c[i+1]-c[i]),1e-6) for i in(0,1)]; cand=[w for v in e for w in(v,-v)]; b=max(cand,key=lambda v:v@u); u=b if b@u>.86 else u
    t=shapely.get_coordinates(g)@u; a,b=t.min(),t.max(); Lg=b-a
    if Lg<.5: return None
    mid=np.array(g.representative_point().coords[0]); mid=mid+u*((a+b)/2-mid@u); lo,hi=r.raised(np.array([mid+u*(-Lg/2-.45),mid+u*(Lg/2+.45)]),False); rise=hi-lo
    if rise<.24: return None
    n=max(1,min(int(round(rise/.16)),int(Lg/.27))); n=min(n,70); o=[]; v=np.array([-u[1],u[0]])
    for k in range(n):
        s0,s1=a+Lg*k/n,a+Lg*(k+1)/n; q=Polygon([u*s0+v*-999,u*s1+v*-999,u*s1+v*999,u*s0+v*999]) if False else Polygon([mid+u*(s0-(a+b)/2)-v*99,mid+u*(s1-(a+b)/2)-v*99,mid+u*(s1-(a+b)/2)+v*99,mid+u*(s0-(a+b)/2)+v*99]); i=g.intersection(q)
        for p in parts(i):
            if p.area>.01: o.append((p,lo+rise*(k+1)/n-.005))
    return o
def region_mesh(r,bx,feats,default,qtol,inner_pts=()):
    """feats [(geom,prio,label)] label=(mat,tint,kind,const,ang). returns tri vertices, triangles, label per triangle, labels"""
    feats=[(q,p,l) for g,p,l in feats for q in (parts(g) if g.geom_type not in("Polygon","MultiPolygon") else [g])]; B=[bx.boundary]+[g.boundary for g,_,_ in feats]; B=shapely.set_precision([b for b in B if not b.is_empty],G64); L=shapely.unary_union(B,grid_size=G64)
    F=[p for p in shapely.get_parts(shapely.polygonize(shapely.get_parts(L))) if p.area>0]; F=np.array(F,dtype=object); rp=shapely.point_on_surface(F); keep=shapely.contains(bx,rp); F=F[keep]; rp=rp[keep]
    T=STRtree([f[0] for f in feats]) if feats else None; best=np.full(len(F),1<<30); lab=np.full(len(F),-1)
    if T is not None:
        q,i=T.query(rp,predicate="intersects"); pr=np.array([f[1] for f in feats])[i]; o=np.lexsort((i,pr)); q,i,pr=q[o],i[o],pr[o]; u,fi=np.unique(q,return_index=True); lab[u]=i[fi]; best[u]=pr[fi]
    ids={}; labels=[]
    def lid(l):
        if l not in ids: ids[l]=len(labels); labels.append(l)
        return ids[l]
    fl=np.array([lid(default if k<0 else feats[k][2]) for k in lab]); ar=shapely.area(F); tb=np.nonzero((lab<0)&(ar<15)&(ar>.8))[0]
    if len(tb) and default[0]=="grass":
        d=r.h("dR",shapely.get_coordinates(shapely.centroid(F[tb]))); box_=lid(("mulch",(66,56,45),"G",0,0)); fl[tb[d<4.5]]=box_
    if default[0]=="grass":
        nb=np.nonzero((lab<0)&(2*ar/np.maximum(shapely.length(F),1e-6)<.75)&(ar>=.8))[0]
        if len(nb): d=r.h("dR",shapely.get_coordinates(shapely.point_on_surface(F[nb]))); fl[nb[d<2.5]]=lid(("concrete",(140,135,125),"G",0,0))
    wd=2*ar/np.maximum(shapely.length(F),1e-6)
    bad=np.nonzero((wd<.16)|(ar<.25))[0]; bad=[b for b in bad if labels[fl[b]][2]!="C"]
    if bad:
        FT=STRtree(F); bs=set(bad); bd=shapely.boundary(F)
        for b in sorted(bad,key=lambda b:ar[b]):
            c=[k for k in FT.query(F[b],predicate="intersects") if k!=b and (k not in bs or ar[k]>ar[b]) and labels[fl[k]][2]!="C"]
            if c: ln=shapely.length(shapely.intersection(bd[c],bd[b])); fl[b]=fl[c[int(np.argmax(ln))]]
    P=[];Pl=[]
    for k in np.unique(fl):
        g=F[fl==k]; g=[g[0]] if len(g)==1 else shapely.get_parts(shapely.coverage_union_all(g)); g=[p for p in g if p.geom_type=="Polygon"]; P+=list(g); Pl+=[k]*len(g)
    P=np.array(P,dtype=object); Pl=np.array(Pl)
    try: S=shapely.coverage_simplify(P,.22,simplify_boundary=False); S=S if not shapely.is_empty(S).any() else P
    except Exception: S=P
    P=S; seg=[]
    for p in P:
        for ring in [p.exterior,*p.interiors]: c=np.round(shapely.get_coordinates(ring)/G64)*G64; seg.append(np.hstack([c[:-1],c[1:]]))
    seg=np.vstack(seg); sw=(seg[:,0]>seg[:,2])|((seg[:,0]==seg[:,2])&(seg[:,1]>seg[:,3])); seg[sw]=seg[sw][:,[2,3,0,1]]; seg=np.unique(seg,axis=0); seg=seg[(seg[:,:2]!=seg[:,2:]).any(1)]
    hf=lambda p:np.where(r.h("dR",p)<1.2,r.h("Hr",p),r.h("Hb",p)); mx=np.array([14.,99.])[0]
    for it in range(5):
        a,b=seg[:,:2],seg[:,2:]; m=np.round((a+b)/2/G64)*G64; ln=np.linalg.norm(b-a,axis=1); e=np.abs(hf(m)-(hf(a)+hf(b))/2); sp=((e>qtol)&(ln>1.5))|(ln>mx)
        if not sp.any(): break
        seg=np.vstack([seg[~sp],np.hstack([a[sp],m[sp]]),np.hstack([m[sp],b[sp]])])
    V,inv=np.unique(seg.reshape(-1,2),axis=0,return_inverse=True); E=inv.reshape(-1,2)
    # interior points: quadtree on terrain error
    x0,z0,x1,z1=bx.bounds; pts=[]
    if qtol<1:
        n=int(round(x1-x0)); m_=int(round(z1-z0)); gx=x0+np.arange(0,n+1,2.); gz=z0+np.arange(0,m_+1,2.); X,Z=np.meshgrid(gx,gz); hh=hf(np.c_[X.ravel(),Z.ravel()]).reshape(X.shape)
        for s in (32,16,8,4):
            k=s//2; ny,nx=(hh.shape[0]-1)//k,(hh.shape[1]-1)//k
            if nx<1 or ny<1: continue
            U=np.linspace(0,1,k+1); a=hh[0:ny*k:k,0:nx*k:k][...,None,None]; b=hh[0:ny*k:k,k:nx*k+1:k][...,None,None]; c=hh[k:ny*k+1:k,0:nx*k:k][...,None,None]; d=hh[k:ny*k+1:k,k:nx*k+1:k][...,None,None]
            bl=(a*(1-U)+b*U)*(1-U[:,None])+(c*(1-U)+d*U)*U[:,None]; W=np.lib.stride_tricks.sliding_window_view(hh,(k+1,k+1))[::k,::k][:ny,:nx]; er=np.abs(W-bl).max((2,3)); j,i=np.nonzero(er>(qtol*1.6 if s>4 else qtol*2.2)); pts.append(np.c_[x0+(i+.5)*s,z0+(j+.5)*s])
            if s==32: jj,ii=np.nonzero(er>-1); pts.append(np.c_[x0+(ii+.5)*s,z0+(jj+.5)*s])
    pts+=list(inner_pts); pts=[p for p in pts if len(p)]
    if pts:
        p=np.vstack(pts); p=np.unique(np.round(p/G64)*G64,axis=0); st=STRtree(shapely.linestrings(np.stack([V[E[:,0]],V[E[:,1]]],1))); q=shapely.points(p); near,_=st.query(q,predicate="dwithin",distance=.45); ok=np.ones(len(p),bool); ok[near]=False; ok&=(p[:,0]>x0+.3)&(p[:,0]<x1-.3)&(p[:,1]>z0+.3)&(p[:,1]<z1-.3); p=p[ok]; V=np.vstack([V,p])
    off=V.mean(0); t=triangle.triangulate(dict(vertices=V-off,segments=E),"p"); V=np.round((t["vertices"]+off)/G64)*G64; t=t["triangles"]; a,b,c=V[t[:,0]],V[t[:,1]],V[t[:,2]]; ar=(b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(b[:,1]-a[:,1])*(c[:,0]-a[:,0]); t=t[np.abs(ar)>1e-5]; ar=ar[np.abs(ar)>1e-5]; t[ar>0]=t[ar>0][:,[0,2,1]]  # up-facing (y up, z south)
    cen=shapely.points(V[t].mean(1)); q,i=STRtree(P).query(cen,predicate="intersects"); tl=np.full(len(t),-1); tl[q]=Pl[i]; t=t[tl>=0]; tl=tl[tl>=0]
    return V,t,tl,labels
def sst(x): return x*x*(3-2*x)
class Out:
    def __init__(s,cx,cz): s.c=(cx,cz); s.p=[];s.n=[];s.k=[];s.i=[];s.m=0
    def add(s,xyz,nrm,mat,aux,rgb,ang,idx):
        n=len(xyz); s.p.append(np.c_[np.round((xyz[:,0]-s.c[0])*Q),np.round(xyz[:,1]*Q),np.round((xyz[:,2]-s.c[1])*Q),np.broadcast_to(mat,n)]); s.n.append(np.c_[np.round(nrm*127),np.broadcast_to(aux,n)]); s.k.append(np.c_[np.broadcast_to(rgb,(n,3)),np.broadcast_to(ang,n)]); s.i.append(np.asarray(idx).reshape(-1)+s.m); s.m+=n
    def bufs(s,pre=""):
        if not s.p: return {}
        i=np.concatenate(s.i); return {pre+"pos":np.clip(np.vstack(s.p),-32767,32767).astype(np.int16),pre+"nrm":(np.clip(np.vstack(s.n),-127,127).astype(np.int8),True),pre+"col":np.clip(np.vstack(s.k),0,255).astype(np.uint8),pre+"idx":i.astype(np.uint16 if s.m<65536 else np.uint32)}
def emit(r,out,V,t,tl,labels,fix=None,tun=None):
    """vertices per label, smooth normals, vertical walls where neighbours differ in height. returns dict (edge)->... for deck borders"""
    kinds=[l[2] for l in labels]; key=t.reshape(-1).astype(np.int64)*4096+np.repeat(tl,3); u,inv=np.unique(key,return_inverse=True); vi=(u//4096).astype(int); li=(u%4096).astype(int); P=V[vi]; y=np.zeros(len(u)); N=np.zeros((len(u),3)); N[:,1]=1; eps=.6; hk={}
    for k in set(kinds):
        m=np.array([kinds[l]==k for l in li])
        if not m.any(): continue
        if k in("C","W"): y[m]=np.array([labels[l][3] for l in li[m]]); continue
        q=P[m]; y[m]=r.H_(k,q)
        if k=="R" and (cl:=r.cliff(q)).any(): # read the height from inside the polygon
            w=np.nonzero(m)[0]; pos=np.full(len(u),-1); pos[w[cl]]=np.arange(cl.sum()); cen=V[t].mean(1); f3=inv.reshape(-1); own=pos[f3]; g=own>=0; acc=np.zeros((cl.sum(),2)); np.add.at(acc,own[g],np.repeat(cen,3,0)[g]-P[f3[g]]); acc/=np.maximum(np.linalg.norm(acc,axis=1,keepdims=True),1e-6); z1=r.h("Hr",q[cl]+acc*.9); z0=y[w[cl]]; y[w[cl]]=np.where(np.abs(z1-z0)>.12,z1,z0)
        f=(lambda p:r.raised(p,False)) if k=="G" else (lambda p:r.H_(k,p)); gx=(f(q+[eps,0])-f(q-[eps,0]))/(2*eps); gz=(f(q+[0,eps])-f(q-[0,eps]))/(2*eps); gx=np.clip(gx,-1.2,1.2); gz=np.clip(gz,-1.2,1.2); n=np.c_[-gx,np.ones(len(q)),-gz]; N[m]=n/np.linalg.norm(n,axis=1,keepdims=True)
    if fix is not None: y=fix(P,y)
    aux=np.zeros(len(u)); aux[:]=0; wm=np.array([kinds[l]=="W" for l in li])
    if wm.any() and hasattr(r,"shore") and r.shore is not None: aux[wm]=np.clip(shapely.distance(shapely.points(P[wm]),r.shore)*8,0,127)
    elif wm.any(): aux[wm]=127
    for q in {l[3] for l in labels if l[2] in("R","D") and l[3]}: # signed distance from the centreline, 16 m = 1
        L,_=r.LN[q]; sel=np.array([l[2] in("R","D") and l[3]==q for l in labels])[li]; X=shapely.points(P[sel]); t=shapely.line_locate_point(L,X); a,b=[shapely.get_coordinates(shapely.line_interpolate_point(L,np.clip(t+o,0,L.length))) for o in(-.5,.5)]; d=b-a; w=P[sel]-(a+b)/2; aux[sel]=np.clip((d[:,0]*w[:,1]-d[:,1]*w[:,0])/np.maximum(np.linalg.norm(d,axis=1),1e-6)/16*127,-127,127)
    mt=np.array([MAT[l[0]]+(64*r.LN[l[3]][1] if l[2] in("R","D") and l[3] else 0) for l in labels]); ct=np.array([l[1] for l in labels]); at=np.array([l[4] for l in labels]); idx=inv.reshape(-1,3)
    out.add(np.c_[P[:,0],y,P[:,1]],N,mt[li],aux,ct[li],at[li],idx)
    # edges
    e=np.vstack([idx[:,[0,1]],idx[:,[1,2]],idx[:,[2,0]]]); ve=vi[e]; f=ve[:,0]>ve[:,1]; k=np.where(f,ve[:,1],ve[:,0]).astype(np.int64)*len(V)+np.where(f,ve[:,0],ve[:,1]); o=np.argsort(k,kind="stable"); k=k[o]; e=e[o]; ve=ve[o]
    same=np.nonzero(k[1:]==k[:-1])[0]; a,b=e[same],e[same+1]; b=b[:,::-1]; bdr=np.ones(len(k),bool); bdr[same]=False; bdr[same+1]=False
    y=np.round(y*Q)/Q; ya,yb=y[a],y[b]; d=ya-yb; w=np.nonzero(np.abs(d).max(1)>.014)[0]
    if len(w):
        up=d[w].sum(1)>0; hiE=np.where(up[:,None],a[w],b[w][:, ::-1]); loE=np.where(up[:,None],b[w],a[w][:, ::-1]) # hi edge oriented as in its own (up-facing) triangle -> outward is to its right side
        p0,p1=P[hiE[:,0]],P[hiE[:,1]]; yh=y[hiE]; yl=np.minimum(y[loE],yh); dr=p1-p0; ln=np.linalg.norm(dr,axis=1); nn=np.c_[-dr[:,1],np.zeros(len(dr)),dr[:,0]]/np.maximum(ln,1e-6)[:,None]
        hl=li[hiE[:,0]]; ll=li[loE[:,0]]; D=(yh-yl).max(1); kh=np.array([kinds[l] for l in hl]); lk=np.array([kinds[l] for l in ll]); mat=np.full(len(w),MAT["granite"]); col=np.tile([168,165,160],(len(w),1))
        c=kh=="C"; mat[c]=mt[hl][c]; col[c]=ct[hl][c]*.93; big=(D>.34)&~c&(lk!="W"); mat[big]=MAT["concrete"]; col[big]=(172,166,154); wt=(lk=="W"); mat[wt]=MAT["limestone"]; col[wt]=(186,180,168); wb=wt&(D>1.1); col[wb]=(150,146,136)
        kb=(np.isin(lk,["R"]))&(kh=="G")&(D<.3)&(D>.03)&(yh[:,0]-yl[:,0]<.3)
        if kb.any():
            if not hasattr(out,"kerb"): out.kerb=[]
            out.kerb.append((p0[kb],p1[kb],nn[kb][:,[0,2]],yh[kb],yl[kb],(mt[hl][kb]&63)==MAT["paver"]))
        bw=(D>1.1)&(lk!="W")
        if bw.any(): out.__dict__.setdefault("wall",[]).append(np.c_[p0[bw],p1[bw],yl[bw].min(1),yh[bw].max(1)])
        parts_=[(yl,yh,mat,col)]
        if tun is not None:
            t_=big&(D>2.6)
            if t_.any():
                mid=shapely.points((p0+p1)/2); near=np.zeros(len(w),bool); q=tun.query(mid[t_],predicate="dwithin",distance=1.6)[0] if len(tun) else []; near[np.nonzero(t_)[0][q]]=True
                near&=np.isin(lk,["R","L"])
                if near.any():
                    top=np.where(near[:,None],np.minimum(yl+4.5,yh-.5),yl); m2=mat.copy(); c2=col.copy(); m2[near]=MAT["dark"]; c2[near]=(14,14,16); parts_=[(top,yh,mat,col),(yl[near],top[near],m2[near],c2[near])]; sel=[slice(None),near]
        for qi,(lo,hi,mm,cc) in enumerate(parts_):
            s=slice(None) if qi==0 else near; q0,q1,nq=p0[s],p1[s],nn[s]; m=len(q0); X=np.empty((m*4,3)); X[0::4]=np.c_[q0[:,0],hi[:,0],q0[:,1]]; X[1::4]=np.c_[q1[:,0],hi[:,1],q1[:,1]]; X[2::4]=np.c_[q1[:,0],lo[:,1]-.02,q1[:,1]]; X[3::4]=np.c_[q0[:,0],lo[:,0]-.02,q0[:,1]]
            b4=np.arange(m)[:,None]*4; out.add(X,np.repeat(nq,4,0),np.repeat(mm,4),0,np.repeat(cc,4,0),0,np.hstack([b4,b4+3,b4+1,b4+1,b4+3,b4+2]).reshape(-1))
    return P,y,li,vi,e[bdr],idx,inv
def surf_y(out_xyz,tri,pts):
    pass
def angle(r,p):
    i=r.sbt.nearest(p); l=r.V["subblock"][i][1]; s=l.project(p); a,b=l.interpolate(max(0,s-3)),l.interpolate(min(l.length,s+3)); return int(round((math.atan2(b.y-a.y,b.x-a.x)%math.pi)/math.pi*255))
def tile(r,i,j):
    x0,z0=i*TILE,j*TILE; bx=box(x0,z0,x0+TILE,z0+TILE); cx,cz=x0+128,z0+128; clip=box(x0-.0,z0-.0,x0+TILE,z0+TILE)
    dk=[g for g in (r.deck[k].intersection(clip) for k in r.dt.query(bx,predicate="intersects")) if g.area>1]; dk=shapely.unary_union(dk,grid_size=G64) if dk else None
    F=[];DF=[];inner=[];shore=[]
    ids=r.t.query(bx,predicate="intersects"); ids.sort(); w_=[r.f[k][0] for k in ids if r.f[k][5]=="walk" and r.f[k][1]==30]; wlk=shapely.unary_union(w_).intersection(clip) if w_ else None
    if wlk is not None and dk is not None: wlk=wlk.difference(dk)
    for k in ids:
        g,pr,m,c,kd,tag=r.f[k]; g0=g; g=g.intersection(clip)
        if g.is_empty: continue
        for g in parts(g):
            if g.area<.05: continue
            ang=angle(r,g.representative_point()) if m in("paver","sidewalk","plaza","cobble","granite","asphalt","concrete") else 0; ln=r.lane(k) if tag=="street" else 0
            if pr==28 and wlk is not None:
                g=g.intersection(wlk)
                for q in parts(g): F.append((q,pr,(m,c,kd,0,ang))) if q.area>4 else None
                continue
            if kd=="W":
                v=r.water(k); F.append((g,pr,(m,c,"W",v,0))); shore.append(g0.boundary.intersection(clip.buffer(20)))
                for d in (1.2,4,10,22): 
                    b=g0.buffer(-d).intersection(clip)
                    if not b.is_empty: inner.append(shapely.get_coordinates(shapely.segmentize(b.simplify(.3),max(3,d*1.6))))
                continue
            if kd in("L","L+"):
                if dk is not None: g=g.intersection(dk); F.append((g,pr-30,(m,c,kd,0,ang))) if g.area>.3 else None
                continue
            if dk is not None and g.intersects(dk):
                if m=="gravel": m,c="sidewalk",(160,154,143)
                if tag in("walk","isl","street","inter","xw","drive","alley","lot"): DF.append((g.intersection(dk),pr,(m,c,"D+" if kd=="G" else "D",ln,ang)))
                g=g.difference(dk)
                if g.area<.05: continue
            if kd=="S":
                st=stairs(r,g) if g.area>.5 else None
                if st: F+=[(p,pr,(m,c,"C",round(float(h),3),ang)) for p,h in st]
                else: F.append((g,pr,("sidewalk",(158,152,141),"G",0,ang)))
                continue
            F.append((g,pr,(m,c,kd,ln,ang)))
    r.hold=[]
    if dk is not None: DF+=bare(r,dk,DF); F.append((dk,58,("mulch",(128,118,104),"L",0,0)))
    shore=[s for s in shore if s is not None and not s.is_empty]; r.shore=shapely.unary_union(shore) if shore else None
    # ramp helper points
    dr=[r.drop[k][0] for k in r.drt.query(bx)]
    if dr: b=shapely.buffer(np.array(dr,dtype=object),1.4,quad_segs=2); c=shapely.get_coordinates(shapely.segmentize(b,3.)); c=c[r.h("dR",c)>.4]; inner.append(c)
    out=Out(cx,cz); V,t,tl,labels=region_mesh(r,bx,F,("grass",(0,0,0),"G",0,0),.03,inner)
    tun=[r.tun[k].buffer(.3) for k in r.tt.query(bx.buffer(3))]; hid=[r.f[k][0] for k in ids if r.f[k][5]=="hid"]; tun=STRtree(tun+hid)
    emit(r,out,V,t,tl,labels,None,tun); main=(np.vstack(out.p),np.concatenate(out.i))
    barriers(r,out,bx)
    dout=Out(cx,cz)
    if DF: deck(r,dout,dk,DF,bx)
    ground_bridges.emit(r,dout,i,j)
    b=out.bufs(); b.update(dout.bufs("d")); from ground_marks import marks; mk=marks(r,i,j,out,dout); b.update(mk.bufs("m")); b.pop("mnrm",None)
    wl=getattr(out,"wall",[])+getattr(dout,"wall",[])
    if wl: b["wall"]=np.vstack(wl).astype(np.float32)
    meta=dict(x=cx,z=cz,q=1/Q,y0=round(float(out_y(out).min()),2),y1=round(float(max(out_y(out).max(),out_y(dout).max() if dout.p else -99)),2)); dcb.write(OUT/"ground"/f"{i}_{j}.bin",meta,b)
    return f"{i}_{j}",len(b["idx"])//3,len(b.get("didx",[]))//3,len(b.get("midx",[]))//3,(OUT/"ground"/f"{i}_{j}.bin").stat().st_size
def inside(r,P):
    """points near a deck moved to at least 1.2 m inside it, where the deck height raster is solid"""
    O=P.copy()
    for n,q in enumerate(P):
        for k in r.dt.query(Point(*q),predicate="dwithin",distance=1.5):
            g=r.deck[k]; e=g.buffer(-1.2) if g.distance(Point(*q))>0 or g.boundary.distance(Point(*q))<1.2 else None
            if e is not None and not e.is_empty: O[n]=shapely.get_coordinates(shapely.ops.nearest_points(e,Point(*q))[0])[0]
            break
    return O
def barriers(r,out,bx):
    if not hasattr(r,"bt"): r.bt=STRtree([g for k,g in r.V["barrier"]])
    for k in r.bt.query(bx,predicate="intersects"):
        kind,g=r.V["barrier"][k]
        if kind.startswith("Hidden") or any(g.distance(Point(*s["at"]))<4 for s in ground_bridges.CABLE): continue
        g=g.intersection(bx)
        for o in ground_bridges.OWN: g=g.difference(o["clear"])
        if not hasattr(r,"wat"): r.wat=shapely.STRtree([x[0] for x in r.f if x[4]=="W"]); r.watg=[x[0] for x in r.f if x[4]=="W"]
        for w in r.wat.query(g,predicate="intersects"): q=r.watg[w].intersection(bx.buffer(3)).buffer(-.8); dn=[r.deck[d].buffer(.4) for d in r.dt.query(q,predicate="intersects")] if not q.is_empty else []; g=g.difference(q.difference(shapely.unary_union(dn)) if dn else q)
        if g.is_empty: continue
        for l in parts(g,"LineString"):
            P=shapely.get_coordinates(shapely.segmentize(l.simplify(.05),6.)); 
            if len(P)<2: continue
            d=np.gradient(P,axis=0); n=np.c_[-d[:,1],d[:,0]]/np.maximum(np.linalg.norm(d,axis=1,keepdims=True),1e-6); f=lambda q:np.where(r.h("dR",q)<.8,r.h("Hr",q),r.raised(q,False)); a,b=f(P+n*.5),f(P-n*.5); top=np.maximum(a,b); 
            if r.H["Ht"] is not None and len(r.dt.query(l,predicate="dwithin",distance=1.5)): 
                dk=r.h("Ht",inside(r,P)); wet=len(r.wat.query(l,predicate="intersects"))>0; on=np.array([len(r.dt.query(Point(*q),predicate="dwithin",distance=1.5 if wet else .01))>0 for q in P]); top=np.where(on,dk,top); a=np.where(on,dk,a); b=np.where(on,dk,b)
                for o in ground_bridges.OWN: # what is left inside the deck belongs to the road below
                    if "line" in o: un=shapely.contains_xy(r.deck[r.dt.nearest(Point(*o["at"]))],P[:,0],P[:,1]); lo_=r.h("Hl",P); top,a,b=(np.where(un,lo_,v) for v in(top,a,b))
            rail=kind=="Guardrail"; w,h=(.05,.75) if rail else (.15,.86); lo=np.minimum(a,b)-.1; q0,q1=P+n*w,P-n*w; T=top+h; mt,c=(MAT["granite"],(140,142,144)) if rail else (MAT["concrete"],(158,152,141)); u=n
            if rail: lo=T-.32
            out.__dict__.setdefault("wall",[]).append(np.c_[P[:-1],P[1:],np.minimum(lo[:-1],lo[1:])-.6,np.maximum(T[:-1],T[1:])])
            for s_,q in ((1,q0),(-1,q1)):
                i=slice(None,-1),slice(1,None); A,B=(q[i[0]],q[i[1]]); L0,L1,H0,H1=lo[i[0]],lo[i[1]],T[i[0]],T[i[1]]; nn=(n[i[0]]*s_)
                quad(out,A,B,L0,L1,H0,H1,nn,mt,c) if s_>0 else quad(out,B,A,L1,L0,H1,H0,nn,mt,c)
            m=len(P)-1; X=np.empty((m*4,3)); X[0::4]=np.c_[q0[:-1,0],T[:-1],q0[:-1,1]]; X[1::4]=np.c_[q0[1:,0],T[1:],q0[1:,1]]; X[2::4]=np.c_[q1[1:,0],T[1:],q1[1:,1]]; X[3::4]=np.c_[q1[:-1,0],T[:-1],q1[:-1,1]]; b4=np.arange(m)[:,None]*4; out.add(X,np.tile([0,1,0],(m*4,1)),mt,0,c,0,np.hstack([b4,b4+1,b4+2,b4,b4+2,b4+3]).reshape(-1))
def out_y(o): return np.vstack(o.p)[:,1]/Q
FOOT=("footway","path","steps","pedestrian","cycleway")
def bare(r,dk,DF):
    """surface for road bridges over which the survey draws no road or sidewalk: a concrete lane as wide as the road that meets the deck where an OSM road crosses, and a raised walk on what is left at its sides.
    Other bare decks stay open: railways are drawn by life.py and metro.js, links between buildings are not streets, and on the footbridges left the laser saw tree tops or a ramp that ends above the path"""
    if not hasattr(r,"hwb"): r.hwb=[(t,l) for t,l in r.V["hw"] if t.get("bridge") not in(None,"no") and t.get("highway") not in(None,"construction","proposed","corridor")]; r.hbt=STRtree([l for t,l in r.hwb]); r.rwt=STRtree([g for k,g in r.V["railroads"]])
    o=[]
    for D in parts(dk):
        if any(q.area>.05 for g,_,_ in DF if g.intersects(D) for q in parts(g.intersection(D))) or len(r.rwt.query(D,predicate="intersects")): continue
        B=shapely.unary_union([r.deck[k] for k in r.dt.query(D,predicate="intersects") if r.deck[k].intersection(D).area>.05])
        if not any(r.hwb[k][0]["highway"] not in FOOT and r.hwb[k][1].intersection(B).length>3 for k in r.hbt.query(B,predicate="intersects")): continue
        c=shapely.get_coordinates(B.minimum_rotated_rectangle); u=max(c[1]-c[0],c[2]-c[1],key=np.linalg.norm); u=u/np.linalg.norm(u); ang=int(round((math.atan2(u[1],u[0])%math.pi)/math.pi*255)); on=[(B.boundary.intersection(r.f[k][0].buffer(.02)),r.f[k]) for k in r.t.query(B,predicate="dwithin",distance=.02) if r.f[k][5] in("street","inter","drive","alley","lot","walk")]; walk=[q for q in on if q[1][5]=="walk" and q[0].length>.5]
        e=min((q[0] for q in on if q[1][5]!="walk" and q[0].length>2.5),key=lambda e:e.length,default=None); p=shapely.get_coordinates(e if e is not None else B); lane=shapely.MultiPoint(np.vstack([p-u*B.length,p+u*B.length])).convex_hull.intersection(D)
        o.append((lane,34,("concrete",(132,130,124),"D",0,ang))); o+=[(g,30,(*(walk[0][1][2:4] if walk else ("sidewalk",(160,154,143))),"D+",0,ang)) for g in parts(D.difference(lane)) if g.area>.3]; r.hold+=[(e,f[0]) for e,f in walk]
    return o
def deck(r,out,dk,DF,bx):
    for D in parts(dk):
        f=[(q,p,l) for g,p,l in DF if g.intersects(D) for q in parts(g.intersection(D)) if q.area>.05]
        if not f: continue
        own=next((o for o in ground_bridges.OWN if D.contains(Point(*o["at"]))),{})
        if "road" in own: f=[(q,p,(*own["road"],*l[2:]) if l[0]=="asphalt" else l) for q,p,l in f]
        V,t,tl,labels=region_mesh(r,D,f,("concrete",(168,163,152),"D",0,0),.05)
        # weld ends: deck border points whose outside ground is within 0.9 m of the deck
        ring=shapely.get_coordinates(shapely.segmentize(D.boundary,2.)); on=(np.abs(ring[:,0]-bx.bounds[0])<.02)|(np.abs(ring[:,0]-bx.bounds[2])<.02)|(np.abs(ring[:,1]-bx.bounds[1])<.02)|(np.abs(ring[:,1]-bx.bounds[3])<.02); ring=ring[~on]
        g=r.h("Hr",ring)-r.h("Ht",ring); dr=r.h("dR",ring); w=(np.abs(g)<1.1)&(dr<1.6); wp,wg=ring[w],g[w]
        def fix(P,y):
            if not len(wp): return y
            d=np.linalg.norm(P[:,None]-wp[None],axis=2) if len(P)*len(wp)<4e7 else np.linalg.norm(P[:,None]-wp[None,::4],axis=2); g_=wg if d.shape[1]==len(wg) else wg[::4]; k=d.argmin(1); m=d[np.arange(len(P)),k]; return y+g_[k]*(1-sst(np.clip(m/14,0,1)))
        P,y,li,vi,be,idx,inv=emit(r,out,V,t,tl,labels,fix)
        if "line" in own: continue
        S=next((s for s in ground_bridges.CABLE if D.contains(Point(*s["at"]))),None); th=.14 if S else 1.1 if D.area>1500 else .7; n=len(P); yu=y-th-np.array([.15 if labels[l][2]=="D+" else 0. for l in li]); out.add(np.c_[P[:,0],yu,P[:,1]],np.tile([0,-1,0],(n,1)),MAT["concrete"],0,(150,145,134),0,idx[:,[0,2,1]])
        # sides: fascia, and a parapet unless welded
        p0,p1=P[be[:,0]],P[be[:,1]]; mid=(p0+p1)/2; ob=(np.abs(mid[:,0]-bx.bounds[0])<.03)|(np.abs(mid[:,0]-bx.bounds[2])<.03)|(np.abs(mid[:,1]-bx.bounds[1])<.03)|(np.abs(mid[:,1]-bx.bounds[3])<.03)
        be=be[~ob]; p0,p1=P[be[:,0]],P[be[:,1]]; dv=p1-p0; ln=np.linalg.norm(dv,axis=1); ok=ln>.02; be,p0,p1,dv,ln=be[ok],p0[ok],p1[ok],dv[ok],ln[ok]; no=np.c_[-dv[:,1],dv[:,0]]/ln[:,None]; mid=(p0+p1)/2; outp=mid+no*1.0; ym=(y[be[:,0]]+y[be[:,1]])/2; dRo=r.h("dR",outp); gnd=np.where(dRo<1.2,r.h("Hr",outp),r.h("Hb",outp)); other=np.array([len(r.dt.query(Point(*q),predicate="intersects"))>0 for q in mid+no*.6])
        weld=((np.abs(gnd-ym)<.95)&(dRo<3))|other
        quad(out,p0,p1,y[be[:,0]]-th-.16,y[be[:,1]]-th-.16,y[be[:,0]]+.0,y[be[:,1]]+.0,no,MAT["concrete"],(164,158,146))
        if S: ground_bridges.cable(r,out,S,D,P,y); continue
        if own: continue
        s=~weld
        if s.any():
            hgt=.95; q0,q1,m=p0[s],p1[s],no[s]; a,b=y[be[s,0]],y[be[s,1]]; out.__dict__.setdefault("wall",[]).append(np.c_[q0,q1,np.minimum(a,b)-.8,np.maximum(a,b)+hgt]); w=.28; i0,i1=q0-m*w,q1-m*w; c=(186,180,168)
            quad(out,q0,q1,a-.02,b-.02,a+hgt,b+hgt,m,MAT["concrete"],c); quad(out,i1,i0,b-.02,a-.02,b+hgt,a+hgt,-m,MAT["concrete"],c)
            k=len(q0); X=np.empty((k*4,3)); X[0::4]=np.c_[q0[:,0],a+hgt,q0[:,1]]; X[1::4]=np.c_[q1[:,0],b+hgt,q1[:,1]]; X[2::4]=np.c_[i1[:,0],b+hgt,i1[:,1]]; X[3::4]=np.c_[i0[:,0],a+hgt,i0[:,1]]; b4=np.arange(k)[:,None]*4; out.add(X,np.tile([0,1,0],(k*4,1)),MAT["concrete"],0,c,0,np.hstack([b4,b4+1,b4+2,b4,b4+2,b4+3]).reshape(-1))
def quad(out,p0,p1,l0,l1,h0,h1,no,mat,col):
    m=len(p0); X=np.empty((m*4,3)); X[0::4]=np.c_[p0[:,0],h0,p0[:,1]]; X[1::4]=np.c_[p1[:,0],h1,p1[:,1]]; X[2::4]=np.c_[p1[:,0],l1,p1[:,1]]; X[3::4]=np.c_[p0[:,0],l0,p0[:,1]]; b4=np.arange(m)[:,None]*4
    out.add(X,np.repeat(np.c_[no[:,0],np.zeros(m),no[:,1]],4,0),mat,0,col,0,np.hstack([b4,b4+3,b4+1,b4+1,b4+3,b4+2]).reshape(-1))
_R=None
def work(k):
    global _R
    import warnings; warnings.filterwarnings("ignore")
    if _R is None: _R=R()
    i,j=map(int,k.split("_")); t=time.time()
    try: return (*tile(_R,i,j),time.time()-t)
    except Exception as e:
        import traceback; return k,"ERR",traceback.format_exc()[-900:]
if __name__=="__main__":
    a=sys.argv[1:]; w=3
    if "-w" in a: q=a.index("-w"); w=int(a[q+1]); del a[q:q+2]
    ks=a or [f"{i}_{j}" for i in range(I0,I1) for j in range(J0,J1)]; ks.sort(key=lambda k:sum((int(v)+.5)**2 for v in k.split("_"))); t0=time.time()
    if len(ks)<3 or w==1: rs=map(work,ks)
    else:
        import multiprocessing as mp; rs=mp.Pool(w).imap_unordered(work,ks)
    tot=[];done=0
    for q in rs:
        done+=1
        if q[1]=="ERR": print(*q,flush=True); continue
        tot.append(q[1:5]); 
        if len(ks)<12 or done%50==0: print(done,f"{time.time()-t0:.0f}s",*q[:5],f"{q[5]:.1f}s",flush=True)
    T=np.array(tot); print("tiles",len(T),"avg tris main/deck/marks",T[:,:3].mean(0).round(),"max",T[:,:3].max(0),"kB avg",T[:,3].mean()/1e3,"max",T[:,3].max()/1e3)
    (OUT/"ground"/"index.json").write_text(json.dumps(dict(tiles=sorted(p.stem for p in (OUT/"ground").glob("*_*.bin")))))
