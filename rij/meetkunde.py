"""Where a studio car photo's long axis vanishes, so the car can roll in along its own direction."""
import numpy as np
import wielen

HOR = 295.0          # horizon of the studio photos (1280x800)

def raakpunt(laagste, e):
    """point of the car's outline on the ground under a wheel"""
    hb = wielen.half_breed(e)
    a, b = int(max(0, e[0] - hb)), int(min(len(laagste) - 1, e[0] + hb))
    stuk = laagste[a:b + 1]
    return np.array([a + int(np.argmax(stuk)), float(stuk.max())])

def vluchtpunt(wiel, masker):
    """wiel: [{'e': ellipse, 'naaf': (x, y) or None}, ...], nearest wheel first; cars look to the left"""
    ys, xs = np.where(masker > 0.5)
    laagste = np.full(masker.shape[1], -1); np.maximum.at(laagste, xs, ys)
    e1 = wiel[0]['e']; h1 = np.array(wiel[0].get('naaf') or e1[:2], float)
    vx = vy = None
    if len(wiel) > 1 and wielen.half_breed(wiel[1]['e']) > 12:
        e2 = wiel[1]['e']; h2 = np.array(wiel[1].get('naaf') or e2[:2], float)
        c1, c2 = raakpunt(laagste, e1), raakpunt(laagste, e2)
        naaf, grond = (h2[1] - h1[1]) / (h2[0] - h1[0]), (c2[1] - c1[1]) / (c2[0] - c1[0])
        helling = (naaf + grond) / 2
        if helling < -0.02:                        # the far wheel is to the right and higher
            vx = h1[0] + (HOR - h1[1]) / helling
            vy = c1[1] + grond * (vx - c1[0])
    if vx is None:                                 # one wheel: the flatter the wheel looks, the more head-on the car
        straal = np.arctan((e1[0] - 640) / 1500.0)
        draai = np.arcsin(min(0.95, wielen.half_breed(e1) / wielen.half_hoog(e1)))
        vx, vy = 640 + 1500 * np.tan(min(1.35, straal + draai)), HOR
    vx = 640 + float(np.clip(abs(vx - 640), 250, 1400))        # never so far that the car only slides in sideways
    return np.array([vx, float(np.clip(vy, 250, 350))])
