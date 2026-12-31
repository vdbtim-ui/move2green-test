"""From an original listing photo to the uniform studio photo, with the car's cut-out mask.
Every car looks to the left; a car that looks right is mirrored and its lettering is turned back."""
import os
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageOps
import studio

def sessie_opties():
    import onnxruntime as ort
    so = ort.SessionOptions(); so.enable_cpu_mem_arena = False; so.enable_mem_pattern = False
    return so

MODEL = os.environ.get('M2G_MODEL', 'isnet-general-use')
_uit = {}
def uitsnede(im, maat=None):
    """alpha of the main car; maat (a dict) receives how clean the cut-out is"""
    if 'bg' not in _uit:
        from rembg.sessions import sessions_class
        cls = next(c for c in sessions_class if c.name() == MODEL)
        _uit['bg'] = cls(MODEL, sessie_opties())
    a = ruw = np.array(_uit['bg'].predict(im)[0].convert('L'))
    m = (a > 110).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(m, 8)
    if n > 2:
        big = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
        keep = (lab == big).astype(np.uint8)
        grown = cv2.dilate(keep, np.ones((25, 25), np.uint8))
        for i in range(1, n):
            if i != big and stats[i, cv2.CC_STAT_AREA] > 0.002 * stats[big, cv2.CC_STAT_AREA] and grown[lab == i].any():
                keep |= (lab == i).astype(np.uint8)
        a = np.where(cv2.dilate(keep, np.ones((5, 5), np.uint8)) > 0, a, 0).astype(np.uint8)
    a = np.where(a < 24, 0, a).astype(np.uint8)
    # thin bits of whatever stood behind the car (a mirror, a stand) come off; the car's own body stays
    kern = max(9, int(round(a.shape[1] / 110)) | 1)
    open_ = cv2.morphologyEx((a > 110).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (kern, kern)))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(open_, 8)
    if n > 1:
        big = (lab == 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))).astype(np.uint8)
        nabij = cv2.dilate(big, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (kern, kern)))
        antenne = ((a > 24) & (np.arange(a.shape[0])[:, None] < np.where(big.any(1))[0].min() + 4)).astype(np.uint8)
        a = np.where((nabij > 0) | (antenne > 0), a, 0).astype(np.uint8)
    if maat is not None:                       # veel halve tinten of veel afgeknipt: er staat iets tegen de wagen
        vast = ruw > 110
        maat['zacht'] = float(((ruw > 40) & (ruw < 215)).sum()) / max(1, int((ruw > 40).sum()))
        maat['weg'] = float((vast & ~(a > 128)).sum()) / max(1, int(vast.sum()))
    return a

def teksten(rgb):
    """boxes (x0, y0, x1, y1, text) of lettering in a photo"""
    if 'ocr' not in _uit:
        from rapidocr_onnxruntime import RapidOCR
        _uit['ocr'] = RapidOCR()
    uit = []
    for groot in (1, 2):
        q = cv2.resize(rgb[:, :, ::-1], None, fx=groot, fy=groot, interpolation=cv2.INTER_CUBIC) if groot > 1 else rgb[:, :, ::-1]
        res, _ = _uit['ocr'](q, use_cls=False, text_score=0.3, box_thresh=0.3)
        for box, txt, sc in (res or []):
            b = np.array(box) / groot
            x0, y0 = b.min(0); x1, y1 = b.max(0)
            if not any(abs(x0 - u[0]) < 8 and abs(y0 - u[1]) < 8 for u in uit):
                uit.append((int(x0), int(y0), int(np.ceil(x1)), int(np.ceil(y1)), txt))
    return uit

def naamsvermelding(rgb):
    """a freely licensed library photo carries its credit at the bottom: (text, box) or (None, None)"""
    H, W = rgb.shape[:2]
    for x0, y0, x1, y1, t in teksten(rgb[int(H * 0.72):]):
        if 'CC BY' in t.upper().replace('CCBY', 'CC BY'):
            y0 += int(H * 0.72); y1 += int(H * 0.72)
            p = max(8, int((y1 - y0) * 0.9))
            vak = (max(0, x0 - p), max(0, y0 - p // 2), min(W, x1 + p), min(H, y1 + p // 2))
            tekst = ' · '.join(d.strip() for d in t.replace(':', '·').replace(' - ', '·').split('·') if d.strip())
            return tekst, vak
    return None, None

def spiegel(auto):
    """mirror an RGBA cut-out; lettering is put back the right way round"""
    a = np.array(auto); rgb, alfa = a[..., :3], a[..., 3]
    vlak = rgb.copy(); vlak[alfa < 128] = 235
    m_rgb, m_alfa = rgb[:, ::-1].copy(), alfa[:, ::-1].copy()
    W, H = rgb.shape[1], rgb.shape[0]
    for x0, y0, x1, y1, t in teksten(vlak):
        hh = y1 - y0
        if hh > H * 0.18 or (x1 - x0) > W * 0.45: continue          # not lettering
        px, py = int(hh * 0.35) + 2, int(hh * 0.25) + 2
        x0, y0, x1, y1 = max(0, x0 - px), max(0, y0 - py), min(W, x1 + px), min(H, y1 + py)
        mx0, mx1 = W - x1, W - x0
        orig = rgb[y0:y1, x0:x1].astype(np.float32); doel = m_rgb[y0:y1, mx0:mx1].astype(np.float32)
        s = max(2.0, hh / 2)
        stuk = np.clip(orig - cv2.GaussianBlur(orig, (0, 0), s) + cv2.GaussianBlur(doel, (0, 0), s), 0, 255)
        mk = np.zeros(doel.shape[:2], np.float32); r = max(2, min(px, py))
        mk[r:-r, r:-r] = 1; mk = cv2.GaussianBlur(mk, (0, 0), r / 2)[..., None]
        m_rgb[y0:y1, mx0:mx1] = (stuk * mk + doel * (1 - mk)).astype(np.uint8)
    return Image.fromarray(np.dstack([m_rgb, m_alfa]), 'RGBA')

def knip(origineel):
    """RGBA cut-out of the car cropped to its box, and the credit badge if the photo carries one"""
    im = ImageOps.exif_transpose(origineel).convert('RGB'); im.thumbnail((2200, 2200), Image.LANCZOS)
    vermelding, vak = naamsvermelding(np.array(im))
    schoon = im
    if vak:                                       # paint the badge away before cutting out, or it sticks to the car
        m = np.zeros((im.height, im.width), np.uint8); m[vak[1]:vak[3], vak[0]:vak[2]] = 255
        schoon = Image.fromarray(cv2.inpaint(np.array(im), m, 7, cv2.INPAINT_TELEA))
    a = uitsnede(schoon)
    if vak: a[vak[1]:vak[3], vak[0]:vak[2]] = 0      # and whatever the model still sees where the badge was
    car = schoon.copy(); car.putalpha(Image.fromarray(a, 'L'))
    box = Image.fromarray(np.where(a > 128, 255, 0).astype(np.uint8), 'L').getbbox()
    return car.crop(box), vermelding

def zet_in_studio(auto, vermelding=None):
    """studio photo 1280x800 (RGB array) and the car's alpha (0..1) at the same size"""
    W, H = studio.W, studio.H
    k = min(studio.MAX_W / auto.width, studio.MAX_H / auto.height)
    auto = auto.resize((round(auto.width * k), round(auto.height * k)), Image.LANCZOS)
    x, y = (W - auto.width) // 2, studio.GROUND_Y - auto.height
    uit = studio.achtergrond()
    donker = Image.new('RGB', (W, H), (60, 55, 50))
    uit = Image.composite(donker, uit, studio.schaduw(auto.width, W / 2))
    uit.paste(auto, (x, y), auto)
    masker = Image.new('L', (W, H), 0); masker.paste(auto.getchannel('A'), (x, y))
    uit, masker = uit.resize((1280, 800), Image.LANCZOS), masker.resize((1280, 800), Image.LANCZOS)
    if vermelding is not None:
        if isinstance(vermelding, str): vermelding = teken_vermelding(vermelding)
        v = vermelding.resize((round(vermelding.width * 27 / vermelding.height), 27), Image.LANCZOS)
        if v.width > 1240: v = v.resize((1240, round(v.height * 1240 / v.width)), Image.LANCZOS)
        uit.paste(v, ((1280 - v.width) // 2, 800 - v.height - 8))
    return np.array(uit), np.array(masker).astype(np.float32) / 255

def teken_vermelding(tekst):
    f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 19)
    d = ImageDraw.Draw(Image.new('RGB', (10, 10)))
    w = int(d.textlength(tekst, font=f)) + 28
    v = Image.new('RGB', (w, 36), (228, 225, 220)); d = ImageDraw.Draw(v)
    d.rounded_rectangle([0, 0, w - 1, 35], radius=18, fill=(17, 15, 13))
    d.text((14, 7), tekst, font=f, fill=(255, 255, 255))
    return v
