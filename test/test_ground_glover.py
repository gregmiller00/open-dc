"""Massachusetts Avenue over Rock Creek: the road, lanes and model of the Glover Bridge all follow the one line in ground_bridges.OWN."""
import re,sys,unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]; sys.path.insert(0,str(R/"pipeline"))
try: import numpy as np,dcb,ground_bridges as g # noqa: F401
except ImportError as e: raise unittest.SkipTest(str(e))
O=next(o for o in g.OWN if o["at"]==(-1985.22,-3124.81))
def local(x,z): c,u,_,_=O["line"]; return (x-c[0])*u[0]+(z-c[1])*u[1],(z-c[1])*u[0]-(x-c[0])*u[1]
class Glover(unittest.TestCase):
    def test_road_is_straight(s):
        m,b=dcb.read(R/"public/data/ground/-8_-13.bin"); P=b["dpos"][:,:3]*m["q"]; x,z=P[:,0]+m["x"],P[:,2]+m["z"]; a,c=local(x,z); k=(np.abs(a)<60)&(np.abs(c)<7); s.assertGreater(k.sum(),50)
        np.testing.assert_allclose(P[k,1],g.line(O,x[k],z[k]),atol=.02)
    def test_cars_drive_on_it(s):
        m,b=dcb.read(R/"public/data/roads.bin"); p=np.repeat(b["org"],np.diff(b["po"][:,0].astype(int)),0)+b["pts"]*m["scale"]; y=b["y"][:,0]*.01; a,c=local(p[:,0],p[:,1]); k=(np.abs(a)<60)&(np.abs(c)<7)&(y>25); s.assertGreater(k.sum(),20)
        np.testing.assert_allclose(y[k],g.line(O,p[k,0],p[k,1]),atol=.03)
    def test_no_mapped_walls_cross_the_deck(s):
        _,b=dcb.read(R/"public/data/ground/-8_-13.bin"); w=b["wall"]; a,c=local((w[:,0]+w[:,2])/2,(w[:,1]+w[:,3])/2); s.assertFalse(((np.abs(a)<60)&(np.abs(c)<14)&(w[:,5]>25)).any())
    def test_the_model_uses_the_same_line(s):
        t=(R/"landmarks/glover_bridge.mjs").read_text(encoding="utf8"); s.assertRegex(t,re.escape("33.689")); s.assertRegex(t,"0?"+re.escape(".01859"))
