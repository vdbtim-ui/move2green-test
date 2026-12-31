"""Drive-in clip for one studio photo: the car rolls in from the distance along its own axis, wheels turning,
and ends exactly on the card photo (1280x800 in, 800x500 H.264 out)."""
import os, subprocess
import numpy as np, cv2
from PIL import Image
import studio

W, H, FPS = 1280, 800, 30
UIT_W, UIT_H = 800, 500
T_RIJ, T_STIL = 2.4, 0.25

def rot(t): return np.array([[np.cos(t), -np.sin(t)], [np.sin(t), np.cos(t)]])

def boost(u, v):                         # projective map of the unit disk that moves the centre to v
    n2 = float(v @ v)
    if n2 < 1e-12: return u
    vh = v / np.sqrt(n2); par = (u @ vh)[..., None] * vh; perp = u - par
    return (v + par + np.sqrt(1 - n2) * perp) / (1 + u @ v)[..., None]

class Wiel:
    def __init__(self, foto, masker, ellips, naaf=None, verberg=None):
        cx, cy, a, b, th = ellips; self.c = np.array([cx, cy]); self.S = np.array([a, b]); self.R = rot(th)
        r = int(max(a, b)) + 4
        self.x0, self.y0 = max(0, min(W - 2 * r - 1, int(cx) - r)), max(0, min(H - 2 * r - 1, int(cy) - r)); n = 2 * r + 1
        yy, xx = np.mgrid[self.y0:self.y0 + n, self.x0:self.x0 + n].astype(np.float32)
        self.u = self.naar_u(np.dstack([xx, yy]))
        rr = np.linalg.norm(self.u, axis=2)
        self.zacht = np.clip((1.0 - rr) * min(a, b) / 1.6 + 0.5, 0, 1)          # soft edge of about 1.5 px
        self.naaf = self.naar_u(np.array(naaf)) if naaf is not None else np.zeros(2)
        if float(self.naaf @ self.naaf) > 0.04: self.naaf = np.zeros(2)       # a hub far from the middle is a misreading
        zicht = np.ones((H, W), np.float32)
        if verberg is not None:
            cv2.fillPoly(zicht, [np.array(verberg, np.int32)], 0); zicht = cv2.GaussianBlur(zicht, (0, 0), 0.8)
        self.zicht = zicht * masker; self.foto = foto
        self.vak = (slice(self.y0, self.y0 + n), slice(self.x0, self.x0 + n))
    def naar_u(self, p): return ((p - self.c) @ self.R) / self.S
    def naar_p(self, u): return (u * self.S) @ self.R.T + self.c
    def draai(self, beeld, fi, waas):
        k = max(1, int(np.ceil(np.degrees(waas) / 2.5)))
        u0 = boost(self.u, -self.naaf)
        som = np.zeros(self.u.shape[:2] + (3,), np.float32); gew = np.zeros(self.u.shape[:2], np.float32)
        for i in range(k):
            h = fi + (0 if k == 1 else (i / (k - 1) - 0.5) * waas)
            p = self.naar_p(boost(u0 @ rot(-h).T, self.naaf)).astype(np.float32)
            kl = cv2.remap(self.foto, p[..., 0], p[..., 1], cv2.INTER_CUBIC)
            z = cv2.remap(self.zicht, p[..., 0], p[..., 1], cv2.INTER_LINEAR)
            som += kl * z[..., None]; gew += z
        nieuw = som / np.maximum(gew, 1e-3)[..., None]
        alfa = (self.zacht * self.zicht[self.vak] * np.clip(gew / k * 3, 0, 1))[..., None]
        beeld[self.vak] = beeld[self.vak] * (1 - alfa) + np.clip(nieuw, 0, 255) * alfa

class Film:
    """wielen: list of dicts {e: [cx,cy,a,b,theta], naaf: (x,y) or None, verberg: polygon or None}
       vp: vanishing point of the car's axis; vooraan 'links' or 'rechts' follows from it"""
    def __init__(self, foto_rgb, masker, wielen, vp, d0=None, toeren=None):
        self.foto = foto_rgb.astype(np.float32)
        self.bg = np.array(studio.achtergrond().resize((W, H), Image.LANCZOS)).astype(np.float32)
        bx = np.where(masker.max(0) > 0.5)[0]; car_w = (bx.max() - bx.min()) * 1.25
        self.schaduw = np.array(studio.schaduw(car_w, 800).resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
        # dark underside and tyre edges: anything near the car that is clearly darker than the empty studio belongs to it
        leeg = self.bg * (1 - self.schaduw[..., None]) + np.array([60, 55, 50], np.float32) * self.schaduw[..., None]
        donker = np.clip(((leeg - self.foto).mean(axis=2) - 35) / 45, 0, 1)
        nabij = cv2.dilate((masker > 0.5).astype(np.uint8), np.ones((17, 17), np.uint8))
        donker[int(H * 0.945):] = 0                            # the credit line stays with the background
        self.masker = np.maximum(masker, donker * nabij).astype(np.float32)
        self.wielen = [Wiel(self.foto, self.masker, q['e'], q.get('naaf'), q.get('verberg')) for q in wielen]
        self.vp = np.array(vp, float)
        self.richting = 1.0 if vp[0] >= W / 2 else -1.0         # car rolls away from the vanishing point
        links, rechts = bx.min(), bx.max()
        if d0 is None:
            if self.richting > 0 and vp[0] > W: d0 = (vp[0] - links) / (vp[0] - W)        # starts just outside the frame
            elif self.richting < 0 and vp[0] < 0: d0 = (rechts - vp[0]) / (0 - vp[0])
            else: d0 = 4.2
        self.d0 = float(np.clip(d0, 2.2, 4.2))
        self.toeren = toeren or float(np.clip(1.6 * (self.d0 - 1), 2.5, 8))
        self.achtergrond_rest = self.foto - self.bg             # parts that never move (credit line)
        self.vast = np.zeros((H, W), np.float32)
        self.vast[int(H * 0.945):] = (np.abs(self.achtergrond_rest[int(H * 0.945):]).mean(axis=2) > 6)

    def lagen(self, wagen):                  # premultiplied layers: shadow first, then the car
        sa = self.schaduw[..., None]
        rgb = np.array([60, 55, 50], np.float32) * sa; a = sa
        ca = self.masker[..., None]
        rgb = wagen * ca + rgb * (1 - ca); a = ca + a * (1 - ca)
        return np.dstack([rgb, a]).astype(np.float32)

    def zet(self, pir, s):
        niv = 0 if s > 0.55 else (1 if s > 0.28 else 2); f = 0.5 ** niv
        off = (1 - s) * self.vp
        M = np.array([[s / f, 0, off[0] + s * (0.5 / f - 0.5)], [0, s / f, off[1] + s * (0.5 / f - 0.5)]], np.float32)
        return cv2.warpAffine(pir[niv], M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)

    def afstand(self, t):
        u = min(max(t / T_RIJ, 0), 1)
        return 1 + (self.d0 - 1) * (1 - u) ** 2.2

    def hoek(self, t): return self.richting * 2 * np.pi * self.toeren * (self.afstand(t) - 1) / (self.d0 - 1)

    def beeld(self, t):
        fi = self.hoek(t)
        waas = abs(self.hoek(t + 0.5 / FPS) - self.hoek(t - 0.5 / FPS)) * 0.55
        w = self.foto.copy()
        if t < T_RIJ:
            for q in self.wielen: q.draai(w, fi, waas)
        p = [self.lagen(w)]
        for _ in range(2): p.append(cv2.resize(p[-1], None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA))
        dek = min(1.0, t / 0.3)
        som = np.zeros((H, W, 3), np.float32); n = 1 if t >= T_RIJ else 5
        for i in range(n):
            tt = t + (0 if n == 1 else (i / (n - 1) - 0.5) * 0.45 / FPS)
            g = self.zet(p, 1 / self.afstand(tt)) * dek
            som += g[..., :3] + self.bg * (1 - g[..., 3:])
        uit = som / n
        uit = uit * (1 - self.vast[..., None]) + self.foto * self.vast[..., None]
        if t > T_RIJ:                        # settle into the exact card photo
            q = min(1.0, (t - T_RIJ) / 0.18); uit = uit * (1 - q) + self.foto * q
        return np.clip(uit + 0.5, 0, 255).astype(np.uint8)

    def schrijf(self, uit, crf=27):
        tmp = uit + '.tmp.mp4'
        p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{UIT_W}x{UIT_H}', '-r', str(FPS), '-i', '-',
                              '-an', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-profile:v', 'main', '-crf', str(crf), '-preset', 'slow',
                              '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', tmp], stdin=subprocess.PIPE)
        for k in range(int(round((T_RIJ + T_STIL) * FPS)) + 1):
            p.stdin.write(cv2.resize(self.beeld(k / FPS), (UIT_W, UIT_H), interpolation=cv2.INTER_AREA).tobytes())
        p.stdin.close()
        if p.wait() != 0: raise RuntimeError('ffmpeg')
        os.replace(tmp, uit)
        return os.path.getsize(uit)
