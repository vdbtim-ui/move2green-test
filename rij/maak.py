"""Nieuwe startfoto's verwerken: studiofoto met de neus naar links + rijfilmpje, en rij/lijst.js bijwerken.

Gebruik:  python rij/maak.py <foto-id> [<foto-id> ...]     (ids uit de publieke map m2g-fotos)
          python rij/maak.py --bestand foto.jpg naam --uit /tmp/proef    (proef op een los bestand)

Een foto die niet geschikt is (geen wielen te zien, wagen niet volledig in beeld, interieur, reclametekst,
rommel tegen de wagen...) wordt onthouden in rij/overslaan.json; de website toont dan gewoon de originele foto."""
import argparse, io, json, os, re, sys, urllib.request

HIER = os.path.dirname(os.path.abspath(__file__))
WORTEL = os.path.dirname(HIER)
sys.path.insert(0, HIER)

import cv2
import numpy as np
from PIL import Image, ImageOps
import foto, wielen, meetkunde, render

FOTOS = 'https://yxqpvbtqcjikaqytugty.supabase.co/storage/v1/object/public/m2g-fotos/'
LIJST = os.path.join(HIER, 'lijst.js')
OVERSLAAN = os.path.join(HIER, 'overslaan.json')
GELDIG = re.compile(r'[A-Za-z0-9_-]{8,80}(\.(jpe?g|png|webp))?')


class Overslaan(Exception):
    pass


def lijst_lezen(pad=LIJST):
    s = open(pad, encoding='utf-8').read()
    m = re.search(r'window\.M2G_RIJ\s*=\s*(\{.*?\})\s*;', s, re.S)
    return json.loads(m.group(1))


def lijst_schrijven(L, pad=LIJST):
    s = open(pad, encoding='utf-8').read()
    nieuw = 'window.M2G_RIJ = ' + json.dumps(L, indent=2) + ';'
    s = re.sub(r'window\.M2G_RIJ\s*=\s*\{.*?\}\s*;', lambda m: nieuw, s, flags=re.S)
    open(pad, 'w', encoding='utf-8').write(s)


def overslaan_lezen():
    try:
        return json.load(open(OVERSLAAN, encoding='utf-8'))
    except FileNotFoundError:
        return {}


def volledig_in_beeld(origineel):
    """een wagen die tegen de rand van de foto loopt kan niet netjes in de studio"""
    im = ImageOps.exif_transpose(origineel).convert('RGB'); im.thumbnail((2200, 2200), Image.LANCZOS)
    tekstvlak = sum((x1 - x0) * (y1 - y0) for x0, y0, x1, y1, _ in foto.teksten(np.array(im))) / (im.width * im.height)
    if tekstvlak > 0.06:
        raise Overslaan('reclamefoto met veel tekst')
    vermelding, vak = foto.naamsvermelding(np.array(im))
    maat = {}
    a = foto.uitsnede(im, maat) > 128
    H, W = a.shape
    if a.mean() < 0.08:
        raise Overslaan('geen wagen groot genoeg in beeld')
    if a[:, :3].any(axis=1).sum() > 0.03 * H or a[:, -3:].any(axis=1).sum() > 0.03 * H \
            or a[:3].any(axis=0).sum() > 0.03 * W or (not vak and a[-3:].any(axis=0).sum() > 0.03 * W):
        raise Overslaan('wagen niet volledig in beeld')
    if maat['zacht'] > 0.05 or maat['weg'] > 0.02:
        raise Overslaan('achtergrond niet netjes weg te halen')


def rood(rgb, masker, wielen_e):
    """rood van de achterlichten op de onderste helft van de wagen, buiten de wielen: (alles, linkerderde, rechterderde), promille"""
    vast = masker > 0.5
    ys, xs = np.where(vast); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    bb, bh = x1 - x0, y1 - y0
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    r = ((hsv[..., 0] <= 4) | (hsv[..., 0] >= 170)) & (hsv[..., 1] > 120) & (hsv[..., 2] > 40) & vast
    for cx, cy, a, b, th in wielen_e:
        m = np.zeros(vast.shape, np.uint8)
        cv2.ellipse(m, ((float(cx), float(cy)), (float(a) * 2.3, float(b) * 2.3), float(np.degrees(th))), 1, -1)
        r &= m == 0
    r[int(y0 + 0.72 * bh):] = False
    r[:int(y0 + 0.25 * bh)] = False
    deel = lambda van, tot: float(r[:, int(x0 + van * bb):int(x0 + tot * bb) + 1].sum()) / vast.sum() * 1000
    return deel(0, 1), deel(0, 0.33), deel(0.67, 1)


def richting(rgb, masker, w):
    """True = de neus wijst naar rechts (spiegelen), False = naar links of recht van voren; Overslaan als het niet zeker is"""
    e = w[0]['e']
    vast = masker > 0.5
    ys, xs = np.where(vast); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    bb, bh = x1 - x0, y1 - y0
    if 2 * wielen.half_hoog(e) < 0.25 * bh:
        raise Overslaan('wiel niet goed herkend')
    ver = w[1]['e'] if len(w) > 1 else None
    if bb / bh < 1.35 and ver is not None and wielen.half_hoog(ver) > 0.9 * wielen.half_hoog(e):
        return False                                             # recht van voren of achter: geen links of rechts
    totaal, links, rechts = rood(rgb, masker, [q['e'] for q in w])
    if totaal > 300:
        raise Overslaan('rode wagen: voor- en achterkant niet te onderscheiden')
    if bb / bh >= 1.95:                                          # zijaanzicht
        if ver is None:
            raise Overslaan('zijaanzicht met maar een wiel herkend')
        if max(links, rechts) > 0.5 and max(links, rechts) > 3 * min(links, rechts):
            return links > rechts                                # achterlichten links: de neus wijst naar rechts
        top = lambda f: (y1 - np.where(vast[:, int(x0 + f * bb)])[0].min()) / bh
        return top(0.9) < top(0.1)                               # de lage kant is de neus
    achterkant = totaal > 6                                      # schuin van achteren
    if ver is not None:
        dichtbij_rechts = e[0] > ver[0]
        hier, ginder = (rechts, links) if dichtbij_rechts else (links, rechts)
        if achterkant and ginder > 6 and ginder > 3 * hier:      # achterlichten zitten aan de kant van het dichtste wiel:
            achterkant = False                                   # rood aan de andere kant is belettering
        return dichtbij_rechts != achterkant
    return (e[0] < (x0 + x1) / 2) != achterkant


def verwerk(origineel, naam, map_etalage, map_rij, sam):
    volledig_in_beeld(origineel)
    auto, vermelding = foto.knip(origineel)
    tekst = None
    if vermelding:
        tekst = vermelding if 'achtergrond' in vermelding else vermelding + ' · achtergrond aangepast'
    rgb, mk = foto.zet_in_studio(auto, tekst)
    sam_w = wielen.vind(sam, rgb, mk)
    if not sam_w:
        raise Overslaan('geen wielen gevonden')
    gespiegeld = richting(rgb, mk, sam_w)
    if gespiegeld:
        auto = foto.spiegel(auto)
        rgb, mk = foto.zet_in_studio(auto, tekst + ', gespiegeld' if tekst else None)
        sam_w = wielen.vind(sam, rgb, mk)
        if not sam_w or richting(rgb, mk, sam_w):
            raise Overslaan('richting niet zeker na het spiegelen')
    w = [dict(e=[float(v) for v in q['e']]) for q in sam_w]
    vp = meetkunde.vluchtpunt(w, mk)
    os.makedirs(map_etalage, exist_ok=True); os.makedirs(map_rij, exist_ok=True)
    Image.fromarray(rgb).save(os.path.join(map_etalage, naam + '.jpg'), quality=84, optimize=True, progressive=True)
    n = render.Film(rgb, mk, w, vp).schrijf(os.path.join(map_rij, naam + '.mp4'))
    return dict(gespiegeld=bool(gespiegeld), wielen=len(w), kb=n // 1024)


def haal(fid):
    with urllib.request.urlopen(FOTOS + fid, timeout=60) as r:
        return Image.open(io.BytesIO(r.read()))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('ids', nargs='*')
    ap.add_argument('--bestand', nargs=2, metavar=('PAD', 'NAAM'))
    ap.add_argument('--uit', help='proefmap: niets in de site aanpassen')
    args = ap.parse_args()
    if args.bestand:
        werk = [(args.bestand[1], lambda: Image.open(args.bestand[0]))]
    else:
        werk = [(i, lambda i=i: haal(i)) for i in args.ids if GELDIG.fullmatch(i)]
    if not werk:
        print('niets te doen'); return 0
    uit = args.uit or WORTEL
    sam = wielen.Sam()
    fout = 0
    for fid, lees in werk:
        naam = re.sub(r'\.(jpe?g|png|webp)$', '', fid)
        try:
            r = verwerk(lees(), naam, os.path.join(uit, 'etalage'), os.path.join(uit, 'rij'), sam)
        except Overslaan as e:
            print('overgeslagen', fid, '-', e, flush=True)
            if not args.uit and not args.bestand:
                o = overslaan_lezen(); o[fid] = str(e)
                json.dump(o, open(OVERSLAAN, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
            continue
        except Exception as e:                      # netwerk of onverwacht: volgende keer opnieuw proberen
            print('mislukt', fid, '-', type(e).__name__, e, flush=True); fout = 1
            continue
        print('klaar', fid, r, flush=True)
        if not args.uit and not args.bestand:
            L = lijst_lezen(); L[fid] = naam; lijst_schrijven(L)
    return fout


if __name__ == '__main__':
    sys.exit(main())
