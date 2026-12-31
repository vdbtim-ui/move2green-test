"""Wheels of a studio car photo, found automatically (segmentation + ellipse fit).
Returns up to two rim ellipses [cx, cy, a, b, theta] (main, i.e. nearest wheel first)."""
import numpy as np, cv2

class Sam:
    def __init__(self):
        import onnxruntime as ort
        from rembg.sessions.sam import SamSession
        paden = SamSession.download_models(sam_quant=True)
        so = ort.SessionOptions(); so.enable_cpu_mem_arena = False; so.enable_mem_pattern = False
        self.enc, self.dec = (ort.InferenceSession(str(q), sess_options=so, providers=['CPUExecutionProvider']) for q in paden)

    def beeld(self, rgb):
        H, W = rgb.shape[:2]
        self.sc = min(1024 / W, 684 / H)
        kl = cv2.resize(rgb, None, fx=self.sc, fy=self.sc, interpolation=cv2.INTER_AREA)
        pad = np.zeros((684, 1024, 3), np.float32); pad[:kl.shape[0], :kl.shape[1]] = kl
        self.emb = self.enc.run(None, {self.enc.get_inputs()[0].name: pad})[0]
        self.HW, self.kl = (H, W), kl.shape[:2]

    def vraag(self, x, y):
        pts = np.array([[[x * self.sc, y * self.sc], [0, 0]]], np.float32)
        m, iou, _ = self.dec.run(None, {'image_embeddings': self.emb, 'point_coords': pts,
            'point_labels': np.array([[1, -1]], np.float32), 'mask_input': np.zeros((1, 1, 256, 256), np.float32),
            'has_mask_input': np.zeros(1, np.float32), 'orig_im_size': np.array((684, 1024), np.float32)})
        k = m[0, 0, :self.kl[0], :self.kl[1]]
        return (cv2.resize(k, (self.HW[1], self.HW[0])) > 0).astype(np.uint8), float(iou.ravel()[0])

def punten(e, s=1.0, n=72):
    cx, cy, a, b, th = e
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    R = np.array([[np.cos(th), -np.sin(th)], [np.sin(th), np.cos(th)]])
    return (R @ np.vstack([s * a * np.cos(t), s * b * np.sin(t)])).T + [cx, cy]

def half_hoog(e): cx, cy, a, b, th = e; return float(np.hypot(a * np.sin(th), b * np.cos(th)))
def half_breed(e): cx, cy, a, b, th = e; return float(np.hypot(a * np.cos(th), b * np.sin(th)))

def waarden(beeld, P):
    xy = P.astype(np.float32)
    return cv2.remap(beeld, xy[None, :, 0], xy[None, :, 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)[0]

def verfijn(grijs, e, grens=0.10):
    """move the ellipse onto the strongest edge near the starting guess"""
    from scipy.optimize import minimize
    g = cv2.GaussianBlur(grijs.astype(np.float32), (0, 0), 1.0)
    gx, gy = cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1)
    e0 = np.array(e, float); r = max(e0[2], e0[3])
    def kost(d):
        if np.any(np.abs(d[:2]) > grens * r + 2) or np.any(np.abs(d[2:4]) > grens) or abs(d[4]) > 0.2: return 1e6
        q = [e0[0] + d[0], e0[1] + d[1], e0[2] * (1 + d[2]), e0[3] * (1 + d[3]), e0[4] + d[4]]
        P = punten(q, n=120)
        Pc = punten(q, n=120, s=1.02) - punten(q, n=120, s=0.98)
        N = Pc / np.maximum(np.linalg.norm(Pc, axis=1, keepdims=True), 1e-6)
        v = waarden(gx, P) * N[:, 0] + waarden(gy, P) * N[:, 1]
        return -float(np.minimum(np.abs(v), 250).mean())
    best = np.zeros(5)
    for start in ([0, 0, 0, 0, 0], [0, 0, 0.04, 0.04, 0], [0, 0, -0.04, -0.04, 0]):
        simplex = np.array(start, float) + np.vstack([np.zeros(5), np.diag([3, 3, 0.04, 0.04, 0.06])])
        uit = minimize(kost, start, method='Nelder-Mead', options={'initial_simplex': simplex, 'xatol': 0.002, 'fatol': 0.01, 'maxiter': 400})
        if uit.fun < kost(best): best = uit.x
    return [float(e0[0] + best[0]), float(e0[1] + best[1]), float(e0[2] * (1 + best[2])), float(e0[3] * (1 + best[3])), float(e0[4] + best[4])]

def vind(sam, rgb, masker, verslag=False, praat=None):
    H, W = masker.shape
    vast = masker > 0.5
    ys, xs = np.where(vast); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    h, w = y1 - y0, x1 - x0
    onder = np.array([ys[xs == x].max() if (xs == x).any() else -1 for x in range(W)]) if False else None
    laagste = np.full(W, -1)
    np.maximum.at(laagste, xs, ys)
    grijs = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    donker = grijs.astype(np.float32)
    sam.beeld(rgb)
    stap = max(16, int(h * 0.065))
    kand = []
    gezien = np.zeros((H, W), np.uint8)          # wheels already found: no need to ask again
    for y in range(int(y0 + 0.45 * h), int(y1 - 0.05 * h), stap):
        for x in range(x0 + stap // 2, x1, stap):
            if not vast[y, x] or gezien[y, x]: continue
            m, siou = sam.vraag(x, y)
            n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
            if n < 2: continue
            k = lab[y, x] or 1 + int(np.argmax(st[1:, 4]))
            comp = (lab == k).astype(np.uint8)
            opp = int(st[k, 4])
            if not 0.003 * w * h < opp < 0.20 * w * h:
                praat is not None and praat.append((x, y, 'opp', round(opp / (w * h), 4))); continue
            c = max(cv2.findContours(comp, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)
            if len(c) < 20: continue
            hull = cv2.convexHull(c)
            vol = np.zeros_like(comp); cv2.fillPoly(vol, [hull], 1)
            (cx, cy), (d1, d2), hoek = cv2.fitEllipse(c)
            if min(d1, d2) < 6: continue
            e = [cx, cy, d1 / 2, d2 / 2, float(np.deg2rad(hoek))]
            ell = np.zeros_like(comp); cv2.fillPoly(ell, [punten(e, n=90).astype(np.int32)], 1)
            iou = float((vol & ell).sum()) / max(1, (vol | ell).sum())
            groot = max(d1, d2)
            if iou < 0.76 or not 0.12 * h < groot < 0.58 * h or cy < y0 + 0.42 * h:
                praat is not None and praat.append((x, y, 'vorm', round(iou, 2), round(groot / h, 2), round((cy - y0) / h, 2))); continue
            if min(d1, d2) / groot < 0.15: continue
            bh, hb = half_hoog(e), half_breed(e)
            if hb > 1.15 * bh: continue                       # a wheel is never wider than it is tall
            xa, xb = int(max(0, cx - hb)), int(min(W - 1, cx + hb))
            grond = laagste[xa:xb + 1].max()
            ruimte = (grond - (cy + bh)) / bh
            if not -0.32 < ruimte < 0.95:
                praat is not None and praat.append((x, y, 'grond', round(float(ruimte), 2), round(cx), round(cy), round(groot / h, 2))); continue
            buiten = waarden(donker, punten(e, 1.18))
            binnen = waarden(donker, punten(e, 0.86))
            ring, rand = float((buiten < 70).mean()), float((binnen < 70).mean())
            if ring >= 0.6: soort = 'velg'
            elif rand >= 0.55: soort = 'wiel'
            else:
                praat is not None and praat.append((x, y, 'ring', round(ring, 2), round(rand, 2), round(cx), round(cy), round(groot / h, 2))); continue
            kand.append(dict(e=e, iou=iou, siou=siou, ring=ring, rand=rand, soort=soort, ruimte=float(ruimte)))
            gezien |= cv2.erode(comp, np.ones((15, 15), np.uint8))
    # one candidate per wheel: the rim beats the whole tyre, the larger rim beats its hub cap
    groepen = []
    for k in sorted(kand, key=lambda k: -(half_hoog(k['e']))):
        for g in groepen:
            r = g[0]['e']
            if np.hypot(k['e'][0] - r[0], k['e'][1] - r[1]) < 0.75 * max(half_hoog(r), half_breed(r)):
                g.append(k); break
        else: groepen.append([k])
    wielen = []
    for g in groepen:
        velg = [k for k in g if k['soort'] == 'velg']
        if velg:
            top = max(half_hoog(k['e']) for k in velg)
            goed = [k for k in velg if half_hoog(k['e']) > 0.82 * top]
            k = max(goed, key=lambda k: k['iou'] * k['siou'] * (0.5 + k['ring']))
            e = verfijn(grijs, k['e'])
        else:
            k = max(g, key=lambda k: k['iou'] * k['siou'])
            cx, cy, a, b, th = k['e']
            beste = None
            for s in (0.64, 0.68, 0.72, 0.76):
                q = verfijn(grijs, [cx, cy, a * s, b * s, th], 0.08)
                P = punten(q, 1.0, 90); Q = punten(q, 1.12, 90); R = punten(q, 0.9, 90)
                sc = float(np.abs(waarden(donker, Q) - waarden(donker, R)).mean())
                if beste is None or sc > beste[0]: beste = (sc, q)
            e = beste[1]
        wielen.append(dict(e=e, soort=k['soort'], steun=len(g), iou=k['iou'], ring=k['ring']))
    if not wielen:
        return (([], kand) if verslag else [])
    laag = [q for q in wielen if q['e'][1] > y0 + 0.62 * h      # the nearest wheel sits low on the car
            and half_hoog(q['e']) > 0.12 * h]                    # and is large
    if not laag:
        return (([], kand) if verslag else [])
    hoofd = max(laag, key=lambda q: half_hoog(q['e']) * min(q['steun'], 4) ** 0.25)
    uit = [hoofd]
    c, bh = hoofd['e'][:2], half_hoog(hoofd['e'])
    slank = half_breed(hoofd['e']) / bh
    rest = [q for q in wielen if q is not hoofd and abs(q['e'][0] - c[0]) > 1.5 * bh
            and 0.3 * slank < half_breed(q['e']) / half_hoog(q['e']) < 1.6 * slank
            and 0.25 * bh < half_hoog(q['e']) < 1.35 * bh and y0 + 0.4 * h < q['e'][1] < c[1] + 0.2 * h]
    if rest:
        ander = max(rest, key=lambda q: q['steun'] * q['iou'] * half_hoog(q['e']))
        verh = half_hoog(ander['e']) / bh
        if verh > 1.04 or (verh > 0.96 and ander['e'][1] > c[1]):     # the nearest wheel comes first
            uit = [ander, hoofd]
        else:
            uit.append(ander)
    return ((uit, kand) if verslag else uit)
