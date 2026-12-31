"""Substructure of bridges: masonry arches for Arlington Memorial and Key Bridge, columns and wall piers elsewhere. Quads in world space, bucketed by tile."""
import math,numpy as np,shapely,collections
from shapely.geometry import Point,Polygon
from config import *
ARCH=[ # centre lon/lat pick, spans, pier width, fraction of rise kept over crown, open spandrel, tint
 dict(at=(-1739,229),n=9,pier=5.2,crown=1.5,spring=2.2,open=False,c=(176,168,152)),
 dict(at=(-2906,-1539),n=7,pier=7.0,crown=2.2,spring=3.0,open=True,c=(178,166,142))]
CABLE=[ # Thompson Boat Center: three spans on steel girders, cable railings on a low concrete ledge. Pier offsets along the deck, pitch of the railing posts
 dict(at=(-1997.55,-1268.61),piers=(-8.6,8.6),post=1.22)]
OWN=[ # bridges whose whole structure is a landmark model: no columns, plain parapets, or mapped walls inside the outline. The deck and the road on it stay. line: (point, direction, road height there, slope) where the survey's deck height is wrong; the model then draws the slab too. road: its surface
 dict(at=(-1385.5, -2363.0),clear=Polygon([(-1427.4, -2362.0), (-1422.1, -2335.7), (-1419.8, -2336.2), (-1421.0, -2341.5), (-1402.1, -2346.9), (-1382.8, -2355.4), (-1363.1, -2367.7), (-1346.6, -2381.8), (-1333.3, -2368.3), (-1326.9, -2375.0), (-1340.8, -2388.0), (-1345.2, -2386.9), (-1353.2, -2394.5), (-1352.7, -2398.7), (-1366.9, -2411.3), (-1371.3, -2406.7), (-1357.9, -2393.2), (-1372.7, -2380.6), (-1390.2, -2369.5), (-1407.5, -2361.9), (-1424.4, -2357.1), (-1425.5, -2362.4)])), # Dumbarton Bridge, Q Street
 dict(at=(-1985.22, -3124.81),line=((-1985.22, -3124.81),(0.72657, 0.68709),33.649,-.01859),road=("concrete",(150,139,122)),clear=shapely.MultiPolygon([Polygon([(-2039.1, -3163.3), (-1946.2, -3075.5), (-1949.6, -3071.9), (-2042.5, -3159.7)]),Polygon([(-2023.3, -3180.1), (-1930.4, -3092.2), (-1933.8, -3088.6), (-2026.7, -3176.4)])]))] # Glover Bridge, Massachusetts Avenue: tree tops lifted the deck by up to 9 m
def line(o,x,z): c,u,y,s=o["line"]; return y+s*((x-c[0])*u[0]+(z-c[1])*u[1])
def build(r):
    B=collections.defaultdict(list)  # tile -> [(p0..p3 (4x3), normal, mat, col)]
    def q(P,n,mat,c): P=np.asarray(P,float); m=P.mean(0); B[(int(m[0]//TILE),int(m[2]//TILE))].append((P,n,mat,c))
    def boxy(c,u,hu,hv,y0,y1,mat,col):
        v=np.array([-u[1],u[0]]); K=[c+u*hu+v*hv,c-u*hu+v*hv,c-u*hu-v*hv,c+u*hu-v*hv]
        for a,b in zip(K,K[1:]+K[:1]): d=b-a; n=np.array([d[1],0,-d[0]])/np.linalg.norm(d); n=n if n[[0,2]]@((a+b)/2-c)>0 else -n; q([[a[0],y1,a[1]],[b[0],y1,b[1]],[b[0],y0,b[1]],[a[0],y0,a[1]]],n,mat,col)
    skip=[r.deck[r.dt.nearest(Point(*o["at"]))].buffer(3) for o in OWN]
    for A in ARCH:
        k=r.dt.nearest(Point(*A["at"])); D=r.deck[k]; skip.append(D.buffer(3)); c=shapely.get_coordinates(D.minimum_rotated_rectangle); e0,e1=c[1]-c[0],c[2]-c[1]; l0,l1=np.linalg.norm(e0),np.linalg.norm(e1); u=e0/l0 if l0>l1 else e1/l1; v=np.array([-u[1],u[0]]); o=(c[0]+c[2])/2; L=max(l0,l1); W=D.area/L/2-.35
        # keep to the water plus the banks
        t=np.arange(-L/2,L/2,1.); P=o+u*t[:,None]; low=r.h("Hl",P); wet=np.nonzero(low<1.6)[0]; a,b=t[wet[0]]-3,t[wet[-1]]+3; n=A["n"]; sp=(b-a)/n; dy=lambda s:float(np.median(r.h("Ht",o+u*s+v*np.linspace(-W*.5,W*.5,5)[:,None]))); col=A["c"]; mat=2
        for i in range(n):
            s0,s1=a+sp*i+A["pier"]/2,a+sp*(i+1)-A["pier"]/2; m=22; s=np.linspace(s0,s1,m+1); top=np.array([dy(x) for x in s])-.6; cr=top[m//2]-A["crown"]; x=(s-(s0+s1)/2)/((s1-s0)/2); arc=A["spring"]+(cr-A["spring"])*np.sqrt(np.maximum(0,1-np.abs(x)**2.2)); arc[[0,-1]]=A["spring"]-2
            for sg in (1,-1):
                e=o+v*sg*W
                for k in range(m):
                    p,p1=e+u*s[k],e+u*s[k+1]; th=1.5 if A["open"] else 99; hi0,hi1=min(top[k],arc[k]+th),min(top[k+1],arc[k+1]+th); q([[p[0],hi0,p[1]],[p1[0],hi1,p1[1]],[p1[0],arc[k+1],p1[1]],[p[0],arc[k],p[1]]],np.array([v[0]*sg,0,v[1]*sg]),mat,col)
                    if A["open"] and k%2==0 and top[k]-hi0>.8: boxy(e+u*s[k]-v*sg*.7,u,.45,.7,hi0-.3,top[k],mat,col)
            for k in range(m):
                p,p1=o+u*s[k],o+u*s[k+1]; d=np.array([-(arc[k+1]-arc[k]),0]); nn=np.array([u[0]*(arc[k+1]-arc[k]),-(s[k+1]-s[k]),u[1]*(arc[k+1]-arc[k])]); nn/=np.linalg.norm(nn); q([[*(p+v*W)[[0]],arc[k],(p+v*W)[1]],[(p1+v*W)[0],arc[k+1],(p1+v*W)[1]],[(p1-v*W)[0],arc[k+1],(p1-v*W)[1]],[(p-v*W)[0],arc[k],(p-v*W)[1]]],nn,mat,tuple(int(z*.9) for z in col))
                if A["open"]: q([[(p+v*W)[0],arc[k]+1.5,(p+v*W)[1]],[(p1+v*W)[0],arc[k+1]+1.5,(p1+v*W)[1]],[(p1-v*W)[0],arc[k+1]+1.5,(p1-v*W)[1]],[(p-v*W)[0],arc[k]+1.5,(p-v*W)[1]]],-nn,mat,col) if min(top[k],top[k+1])>arc[k]+1.6 else None
        for i in range(n+1):
            s=a+sp*i; c_=o+u*s; boxy(c_,u,A["pier"]/2,W+.9,-1.5,dy(s)-.5,mat,col); boxy(c_,u,A["pier"]/2+.7,W+1.8,-1.5,A["spring"]+.6,3,tuple(int(z*.88) for z in col))
    # everything else: columns under OSM bridge centrelines
    sk=shapely.unary_union(skip); st=[r.f[k][0] for k in range(len(r.f)) if r.f[k][5] in("street","inter","xw","hid")]; T=shapely.STRtree(st); done=[]
    for t,l in r.V["hw"]:
        if t.get("bridge") in(None,"no") or t.get("highway") not in("motorway","trunk","primary","secondary","tertiary","motorway_link","trunk_link","primary_link","secondary_link","residential") or l.length<26: continue
        w=(int(t["lanes"]) if t.get("lanes","").isdigit() else 2)*3.6
        for s in np.arange(16,l.length-8,27.):
            p=np.array(l.interpolate(s).coords[0]); p2=np.array(l.interpolate(min(l.length,s+1)).coords[0])-np.array(l.interpolate(max(0,s-1)).coords[0]); u=p2/max(np.linalg.norm(p2),1e-6); v=np.array([-u[1],u[0]])
            if sk.contains(Point(*p)): continue
            di=r.dt.query(Point(*p),predicate="intersects")
            if not len(di): continue
            D=r.deck[di[0]]; P=p[None]; y1=float(r.h("Ht",P)[0])-1.; y0=float(r.h("Hl",P)[0])
            if y1-y0<3.: continue
            wet=r.H["Hl"] is not None and y0<.45; hv=min(w*.5+.6,D.boundary.distance(Point(*p)) -.6)
            if hv<.6 or any((p[0]-a)**2+(p[1]-b)**2<64 for a,b in done): continue
            if not wet:
                offs=[0.] if hv<3 else [-hv*.62,hv*.62]
                hit=[len(T.query(Point(*(p+v*k)).buffer(.9),predicate="intersects"))==0 or False for k in offs]
                # a road polygon that is the deck itself also matches, so ask the lower layer only: hidden roads
                low=[any(r.f[i][5]=="hid" for i in r.t.query(Point(*(p+v*k)).buffer(1.),predicate="intersects")) for k in offs]
                if any(low): continue
                done.append(p)
                for k in offs: boxy(p+v*k,u,.65,.65,y0-.6,y1,6,(150,145,134))
                boxy(p,u,.8,hv,y1-1.1,y1+.1,6,(154,149,138))
            else: done.append(p); boxy(p,u,1.1,hv,-1.5,y1-1.,6,(156,150,138)); boxy(p,u,1.5,hv+.6,-1.5,1.6,3,(140,136,128)); boxy(p,u,1.,hv+.3,y1-1.1,y1+.1,6,(154,149,138))
    from ground_marks import BASKET # the iron kerb pieces behind the slotted grates
    for x,z,hood in BASKET:
        if not hood: continue
        E=min((r.f[k][0].boundary for k in r.t.query(Point(x,z),predicate="dwithin",distance=1.5) if r.f[k][5] in("street","inter")),key=lambda g:g.distance(Point(x,z))); s=E.project(Point(x,z)); e,f=[np.array(E.interpolate(s+d).coords[0]) for d in(-.3,.3)]; u=(f-e)/np.linalg.norm(f-e); e=(e+f)/2; k=np.array([-u[1],u[0]]); k=k if k@(np.array([x,z])-e)>0 else -k; y=float(r.h("Hr",(e+k*.3)[None])[0])
        boxy(e-k*.13,u,.68,.15,y-.1,y+.168,0,(30,30,31)); a,b=e+k*.026-u*.6,e+k*.026+u*.6; q([[a[0],y+.12,a[1]],[b[0],y+.12,b[1]],[b[0],y+.01,b[1]],[a[0],y+.01,a[1]]],np.array([k[0],0,k[1]]),0,(3,3,3))
    return B
def quads(out,X,N,mat,col):
    """X n x 4 x 3 corners, N n x 3 outward normals"""
    X,N=np.asarray(X,float),np.asarray(N,float); n=len(X); g=np.cross(X[:,1]-X[:,0],X[:,3]-X[:,0]); flip=(g*N).sum(1)<0; b=np.arange(n)[:,None]*4; t=np.stack([b,b+1,b+3,b+1,b+2,b+3],1)[:,:,0]; t[flip]=t[flip][:,[0,2,1,3,5,4]]; out.add(X.reshape(-1,3),np.repeat(N,4,0),mat,0,col,0,t.reshape(-1))
def bars(out,A,B,ya,yb,hw,h,mat,col,ends=True):
    """straight bars from A to B (n x 2) with their tops at ya, yb: hw half width, h depth"""
    A,B=np.atleast_2d(A).astype(float),np.atleast_2d(B).astype(float); n=len(A); ya,yb=np.broadcast_to(ya,n),np.broadcast_to(yb,n); u=(B-A)/np.linalg.norm(B-A,axis=1,keepdims=True); v=np.c_[-u[:,1],u[:,0]]; up=np.tile([0.,1,0],(n,1)); f=lambda P,y:np.c_[P[:,0],y,P[:,1]]
    a0,a1,b0,b1=A-v*hw,A+v*hw,B-v*hw,B+v*hw; F=[([f(a1,ya),f(b1,yb),f(b1,yb-h),f(a1,ya-h)],f(v,0*ya)),([f(a0,ya),f(b0,yb),f(b0,yb-h),f(a0,ya-h)],-f(v,0*ya)),([f(a0,ya),f(b0,yb),f(b1,yb),f(a1,ya)],up),([f(a0,ya-h),f(b0,yb-h),f(b1,yb-h),f(a1,ya-h)],-up)]
    if ends: F+=[([f(a0,ya),f(a1,ya),f(a1,ya-h),f(a0,ya-h)],-f(u,0*ya)),([f(b0,yb),f(b1,yb),f(b1,yb-h),f(b0,yb-h)],f(u,0*ya))]
    for X,N in F: quads(out,np.stack(X,1),N,mat,col)
def cable(r,out,S,D,P,y):
    """girders, piers, ledges and railings of a CABLE bridge. P, y: vertices of its deck D. The surveyed guardrails say how far the railings run"""
    o=np.array(S["at"]); G=[g for k,g in r.V["barrier"] if k=="Guardrail" and g.distance(Point(*o))<4]; L=[]; wing=[]
    for g in G: c=shapely.get_coordinates(g.simplify(.05)); k=np.linalg.norm(np.diff(c,axis=0),axis=1).argmax(); L.append(c[k:k+2]); wing+=[c[i:i+2] for i in range(len(c)-1) if i!=k]
    u=(L[0][1]-L[0][0])/np.linalg.norm(L[0][1]-L[0][0]); v=np.array([-u[1],u[0]]); s=(P-o)@u; b=(P-o)@v; s0,s1=s.min(),s.max(); W=np.abs(b).max(); W_=lambda a,c:o+np.multiply.outer(a,u)+np.multiply.outer(c,v)
    def top(a,c): # kerb level at the edge c, carried on along the road beyond the deck
        m=np.abs(b-c)<.06; k=np.argsort(s[m]); S_,Y=s[m][k],y[m][k]; S_,i=np.unique(np.round(S_,2),return_index=True); Y=np.maximum.reduceat(Y,i); a=np.asarray(a,float); q=np.interp(a,S_,Y); out_=(a<S_[0])|(a>S_[-1])
        return np.where(out_,r.h("Hr",W_(a,0*a+c*.6))+.15,q)
    black,grey,pale,con=(34,35,37),(178,177,173),(206,204,197),(138,130,119)
    for l in L:
        c=float(((l-o)@v).mean()); e=np.sort((l-o)@u); q=c-np.sign(c)*.15; n=max(2,int(round((e[1]-e[0])/S["post"]))); a=np.linspace(e[0]+.12,e[1]-.12,n+1); Y=top(a,c)+.2; A,B=W_(a[:-1],q),W_(a[1:],q); E=np.linspace(*e,n+1); T=top(E,c)+.2
        bars(out,W_(E[:-1],q),W_(E[1:],q),T[:-1],T[1:],.15,.24,6,pale)
        for x0,x1 in((e[0],s0),(s1,e[1])): # on the bank the ledge stands on its own kerb and wall
            if x1-x0<.3: continue
            m=Point(*W_((x0+x1)/2,c-np.sign(c)*.45)); walk=any(r.f[k][5]=="walk" for k in r.t.query(m,predicate="intersects")); w=.3 if walk else min([m.distance(r.f[k][0])+.45 for k in r.t.query(m,predicate="dwithin",distance=1.5) if r.f[k][5] in("street","inter","drive")],default=.3)
            z=c-np.sign(c)*w/2; t=top(np.array([x0,x1]),c); bars(out,W_(x0,z),W_(x1,z),t[:1],t[1:],w/2,2.2,6,(164,158,146))
        bars(out,A,B,Y[:-1]+.95,Y[1:]+.95,.06,.06,0,black); bars(out,A,B,Y[:-1]+.08,Y[1:]+.08,.02,.03,0,black,False)
        for h in np.arange(1,9)*.095+.08: bars(out,A,B,Y[:-1]+h,Y[1:]+h,.006,.012,0,(120,122,124),False)
        C=W_(a,q); bars(out,C-u*.014,C+u*.014,Y+.9,Y+.9,.045,.9,0,black); bars(out,C-u*.06,C+u*.06,Y+.015,Y+.015,.09,.015,0,black)
        i,j=C[:-1],C[1:]; out.__dict__.setdefault("wall",[]).append(np.c_[i,j,np.minimum(Y[:-1],Y[1:])-1.,np.maximum(Y[:-1],Y[1:])+.95])
    for q in wing: # low walls that close the corner between the railing and the bank
        t=float(top((q-o)@u,W*np.sign((q-o)@v)[0]).min())+.3; bars(out,q[:1],q[1:],t,t,.15,2.4,6,(164,158,146)); out.__dict__.setdefault("wall",[]).append(np.array([[*q[0],*q[1],t-2.4,t+.35]]))
    a=np.linspace(s0+.4,s1-.4,9); m=(top(a,W)+top(a,-W))/2-.29 # underside of the slab
    for c in np.array([-1,-1/3,1/3,1])*(W-.5): bars(out,W_(a[:-1],c),W_(a[1:],c),m[:-1],m[1:],.16,.6,0,grey,False); bars(out,W_(a[:-1],c),W_(a[1:],c),m[:-1]-.56,m[1:]-.56,.22,.05,0,grey,False)
    for x in S["piers"]:
        t=float(np.interp(x,a,m))-.6; hc,hs=W-.25,W*.5; bars(out,W_(x,-hc),W_(x,hc),t,t,.48,.5,6,con); t-=.5; lo=t-.65; f=lambda sx,c,h:[*W_(x+sx*.46,c)[[0]],h,W_(x+sx*.46,c)[1]]; k=np.hypot(.65,hc-hs)
        quads(out,[[f(g,-hc,t),f(g,hc,t),f(g,hs,lo),f(g,-hs,lo)] for g in(-1,1)],[[u[0]*g,0,u[1]*g] for g in(-1,1)],6,con); quads(out,[[f(-1,g*hc,t),f(1,g*hc,t),f(1,g*hs,lo),f(-1,g*hs,lo)] for g in(-1,1)],[[v[0]*g*.65/k,-(hc-hs)/k,v[1]*g*.65/k] for g in(-1,1)],6,con); bars(out,W_(x,-hs),W_(x,hs),lo,lo,.46,lo+1.5,6,con)
def emit(r,out,i,j):
    if not hasattr(r,"_br"): r._br=build(r) if not AREA else {}   # the bridges drawn here all stand downtown
    L=r._br.get((i,j))
    if not L: return
    X=np.array([a[0] for a in L]).reshape(-1,3); N=np.repeat(np.array([a[1] for a in L]),4,0); n=len(L); p=X.reshape(n,4,3); g=np.cross(p[:,1]-p[:,0],p[:,3]-p[:,0]); nn=N[::4]; flip=(g*nn).sum(1)<0; b=np.arange(n)[:,None]*4; t=np.stack([b,b+1,b+3,b+1,b+2,b+3],1)[:,:,0]; t[flip]=t[flip][:,[0,2,1,3,5,4]]; out.add(X,N,np.repeat([a[2] for a in L],4),0,np.repeat(np.array([a[3] for a in L]),4,0),0,t.reshape(-1))
