"""Google-pagina's per wagen (Nederlands, Frans, Engels) in de map wagens/.

De website wordt in een verborgen browser geladen en levert zelf de lijst (window.M2G_SEO): dezelfde wagens,
gegevens en prijzen als een bezoeker ziet. Zolang er geen eigen domein is (bestand CNAME), staan de pagina's
op 'noindex' en komt er geen sitemap. Zet je het domein erop, dan volgt bij de volgende run de rest vanzelf."""
import argparse, base64, functools, hashlib, html, http.server, json, os, re, shutil, sys, threading, unicodedata
from decimal import Decimal, ROUND_HALF_UP
from urllib.parse import unquote, urljoin

HIER = os.path.dirname(os.path.abspath(__file__))
WORTEL = os.path.dirname(HIER)
TEST_BASIS = 'https://vdbtim-ui.github.io/move2green-test/'
TALEN = ('nl', 'fr', 'en')
HUUR = ('kort', 'maand', 'rentright', 'renting', 'huurkoop')

T = {
    'nl': {
        'huren': 'elektrisch huren', 'huren_kopen': 'elektrisch huren of kopen', 'kopen': 'elektrisch kopen', 'wagens': 'Onze wagens',
        'lijst_titel': 'Elektrische wagens huren en kopen bij Move2Green (Gent)', 'lijst_uitleg': 'Move2Green in Destelbergen verhuurt, least en verkoopt elektrische wagens. Dit staat vandaag online.',
        'vanaf_maand': 'Huren vanaf', 'vanaf_dag': 'Per dag vanaf', 'koop': 'Te koop', 'maand': '/ maand', 'dag': '/ dag', 'excl': 'excl. btw', 'incl': 'incl. btw',
        'knop_huur': 'Bereken je prijs en vraag online aan', 'knop_koop': 'Bekijk en koop deze wagen', 'bel': 'Bel ons', 'gegevens': 'Gegevens', 'over': 'Over deze wagen',
        'formules': 'Zo kan je rijden', 'in': 'Verzekering*, onderhoud en pechbijstand inbegrepen.',
        'voet': '* Verzekering met eigen risico bij een ongeval in fout; het bedrag hangt af van het beschermingspakket dat je kiest.', 'voet_link': 'Alle bedragen',
        'alle': 'Alle wagens', 'website': 'Naar de website', 'av': 'Algemene voorwaarden verhuur', 'avv': 'Voorwaarden verkoop', 'nl_bindend': '', 'foto': 'Foto',
        'meta': '{naam} bij Move2Green in Destelbergen bij Gent.',
        'f': {'kort': 'Korte termijn: per dag, weekend of week', 'maand': 'Per maand, maandelijks opzegbaar', 'rentright': 'RentRight: minimum 12 maanden', 'renting': 'RentRight aan vaste prijs', 'huurkoop': 'RentRight met koopoptie', 'verkoop': 'Kopen aan vaste prijs'},
    },
    'fr': {
        'huren': 'location électrique', 'huren_kopen': 'location ou achat électrique', 'kopen': 'achat électrique', 'wagens': 'Nos voitures',
        'lijst_titel': 'Voitures électriques à louer et à vendre chez Move2Green (Gand)', 'lijst_uitleg': 'Move2Green à Destelbergen loue et vend des voitures électriques. Voici l’offre en ligne aujourd’hui.',
        'vanaf_maand': 'Location à partir de', 'vanaf_dag': 'Par jour à partir de', 'koop': 'À vendre', 'maand': '/ mois', 'dag': '/ jour', 'excl': 'HTVA', 'incl': 'TVAC',
        'knop_huur': 'Calculez votre prix et réservez en ligne', 'knop_koop': 'Voir et acheter cette voiture', 'bel': 'Appelez-nous', 'gegevens': 'Caractéristiques', 'over': 'Description',
        'formules': 'Nos formules', 'in': 'Assurance*, entretien et assistance dépannage inclus.',
        'voet': '* Assurance avec franchise en cas d’accident en tort ; le montant dépend de la formule de protection choisie.', 'voet_link': 'Tous les montants',
        'alle': 'Toutes les voitures', 'website': 'Vers le site', 'av': 'Conditions générales de location', 'avv': 'Conditions de vente', 'nl_bindend': 'Le site de réservation et les conditions sont en néerlandais ; la version néerlandaise fait foi.', 'foto': 'Photo',
        'meta': '{naam} chez Move2Green à Destelbergen, près de Gand.',
        'f': {'kort': 'Courte durée : à la journée, au week-end ou à la semaine', 'maand': 'Au mois, résiliable chaque mois', 'rentright': 'RentRight : minimum 12 mois', 'renting': 'RentRight à prix fixe', 'huurkoop': 'RentRight avec option d’achat', 'verkoop': 'Achat à prix fixe'},
    },
    'en': {
        'huren': 'electric car rental', 'huren_kopen': 'electric car rental or purchase', 'kopen': 'electric car for sale', 'wagens': 'Our cars',
        'lijst_titel': 'Rent or buy electric cars at Move2Green (Ghent)', 'lijst_uitleg': 'Move2Green in Destelbergen rents, leases and sells electric cars. This is what is online today.',
        'vanaf_maand': 'Rent from', 'vanaf_dag': 'Per day from', 'koop': 'For sale', 'maand': '/ month', 'dag': '/ day', 'excl': 'excl. VAT', 'incl': 'incl. VAT',
        'knop_huur': 'Get your price and book online', 'knop_koop': 'View and buy this car', 'bel': 'Call us', 'gegevens': 'Specifications', 'over': 'About this car',
        'formules': 'Ways to drive it', 'in': 'Insurance*, maintenance and roadside assistance included.',
        'voet': '* Insurance with an excess in case of an at-fault accident; the amount depends on the protection package you choose.', 'voet_link': 'All amounts',
        'alle': 'All cars', 'website': 'Go to the website', 'av': 'Rental terms and conditions', 'avv': 'Terms of sale', 'nl_bindend': 'The booking site and the terms are in Dutch; the Dutch version is binding.', 'foto': 'Photo',
        'meta': '{naam} at Move2Green in Destelbergen, near Ghent.',
        'f': {'kort': 'Short term: by the day, weekend or week', 'maand': 'Monthly, cancel any month', 'rentright': 'RentRight: 12 months minimum', 'renting': 'RentRight at a fixed price', 'huurkoop': 'RentRight with purchase option', 'verkoop': 'Buy at a fixed price'},
    },
}
KOPPEN = {'Brandstof': ('Carburant', 'Fuel'), 'Eerste inschrijving': ('Première immatriculation', 'First registration'), 'Kilometerstand (indicatief)': ('Kilométrage (indicatif)', 'Mileage (indicative)'),
          'Vermogen': ('Puissance', 'Power'), 'Actieradius': ('Autonomie', 'Range'), 'Kleur': ('Couleur', 'Colour'), 'Interieur': ('Intérieur', 'Interior'), 'CO₂ (WLTP)': ('CO₂ (WLTP)', 'CO₂ (WLTP)'), 'Fiscale pk': ('Puissance fiscale', 'Fiscal horsepower')}
WAARDEN = {'100% elektrisch': ('100 % électrique', '100% electric'), 'Nieuw': ('Neuve', 'New'), 'Zwart': ('Noir', 'Black'), 'Wit': ('Blanc', 'White'), 'Grijs': ('Gris', 'Grey'), 'Blauw': ('Bleu', 'Blue'),
           'Rood': ('Rouge', 'Red'), 'Zilver': ('Argent', 'Silver'), 'Groen': ('Vert', 'Green'), 'Magnesium': ('Magnésium', 'Magnesium'), 'Geel': ('Jaune', 'Yellow'), 'Oranje': ('Orange', 'Orange'), 'Bruin': ('Brun', 'Brown'),
           'Beige': ('Beige', 'Beige'), 'Benzine': ('Essence', 'Petrol'), 'Diesel': ('Diesel', 'Diesel'), 'Hybride': ('Hybride', 'Hybrid'), 'Plug-in hybride': ('Hybride rechargeable', 'Plug-in hybrid')}
STATUS = [(r'^Direct beschikbaar$', 'Disponible immédiatement', 'Available now'), (r'^Op bestelling$', 'Sur commande', 'On order'), (r'^Vrij vanaf (.+)$', r'Disponible à partir du \1', r'Available from \1'),
          (r'^Beschikbaar tot (.+)$', r'Disponible jusqu’au \1', r'Available until \1'), (r'^Verhuurd$', 'Loué', 'Rented out'), (r'^In onderhoud$', 'En entretien', 'In maintenance')]

esc = lambda s: html.escape(str(s if s is not None else ''), quote=True)


def site(diep, taal):
    """Link naar het boekingsplatform, in de taal van de pagina."""
    return diep + 'index.html' + ('' if taal == 'nl' else '?taal=' + taal)


def status_in(s, taal):
    if taal == 'nl':
        return s
    for pat, fr, en in STATUS:
        if re.match(pat, s or ''):
            return re.sub(pat, fr if taal == 'fr' else en, s)
    return ''


def bedrag(x, taal, cent=True):
    d = Decimal(repr(float(x))).quantize(Decimal('0.01') if cent else Decimal('1'), rounding=ROUND_HALF_UP)
    geheel, _, dec = f'{d:,}'.partition('.')
    if taal == 'en':
        return '€' + geheel + ('.' + dec if dec else '')
    sep = '.' if taal == 'nl' else ' '
    return '€ ' + geheel.replace(',', sep) + (',' + dec if dec else '')


def waarde_in(v, taal):
    if taal == 'nl':
        return v
    i = 0 if taal == 'fr' else 1
    if v in WAARDEN:
        return WAARDEN[v][i]
    m = re.match(r'^([\d.]+) km$', v)
    if m:
        n = int(m[1].replace('.', ''))
        return (f'{n:,}'.replace(',', ' ') if taal == 'fr' else f'{n:,}') + ' km'
    return v


def slug(w):
    basis = unicodedata.normalize('NFKD', w['naam']).encode('ascii', 'ignore').decode().lower()
    basis = re.sub(r'[^a-z0-9]+', '-', basis).strip('-')[:60].strip('-') or 'wagen'
    return basis + '-' + hashlib.sha1(w['id'].encode()).hexdigest()[:6]


def prijzen(w, taal):
    """[(label, per, incl, excl, cent)] zoals op de wagenkaart: huur excl. btw in de gegevens, verkoopprijs incl. btw."""
    t, v, uit = T[taal], w.get('vanaf') or {}, []
    if isinstance(v.get('maand'), (int, float)) and v['maand'] > 0:
        uit.append((t['vanaf_maand'], t['maand'], v['maand'] * 1.21, v['maand'], True))
    if isinstance(v.get('dag'), (int, float)) and v['dag'] > 0:
        uit.append((t['vanaf_dag'], t['dag'], v['dag'] * 1.21, v['dag'], True))
    koop = float(v.get('koop') or 0)
    if koop > 0:
        uit.append((t['koop'], '', koop, koop / 1.21, False))
    return uit


def prijs_kort(w, taal):
    p = prijzen(w, taal)
    if not p:
        return ''
    label, per, _, excl, cent = p[0]
    return f"{label} {bedrag(excl, taal, cent)} {per} {T[taal]['excl']}".replace('  ', ' ')


def soort(w):
    f = set(w.get('formules') or [])
    return 'huren_kopen' if 'verkoop' in f and f & set(HUUR) else 'kopen' if 'verkoop' in f else 'huren'


def zin(s):
    return s if not s or s[-1] in '.!?' else s + '.'


def pagina(taal, titel, beschrijving, pad, basis, live, binnen, extra_kop=''):
    diep = '../' if taal == 'nl' else '../../'
    alt = ''.join(f'<link rel="alternate" hreflang="{l}" href="{esc(basis + "wagens/" + ("" if l == "nl" else l + "/") + pad)}">' for l in TALEN)
    alt += f'<link rel="alternate" hreflang="x-default" href="{esc(basis + "wagens/" + pad)}">'
    canon = basis + 'wagens/' + ('' if taal == 'nl' else taal + '/') + pad
    css = '' if taal == 'nl' else '../'
    keuze = ''
    for l in TALEN:
        weg = '' if l == taal else ('' if taal == 'nl' else '../') + ('' if l == 'nl' else l + '/')
        hier = ' aria-current="true"' if l == taal else ''
        keuze += f'<a href="{weg}{esc(pad)}"{hier} hreflang="{l}">{l.upper()}</a>'
    bindend = f'<p class="klein">{esc(T[taal]["nl_bindend"])}</p>' if T[taal]['nl_bindend'] else ''
    return f'''<!DOCTYPE html>
<html lang="{taal}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{'' if live else '<meta name="robots" content="noindex">'}
<title>{esc(titel)}</title>
<meta name="description" content="{esc(beschrijving)}">
<link rel="canonical" href="{esc(canon)}">
{alt}
<meta property="og:type" content="website">
<meta property="og:title" content="{esc(titel)}">
<meta property="og:description" content="{esc(beschrijving)}">
<meta property="og:url" content="{esc(canon)}">
{extra_kop}
<script>try{{var t=localStorage.getItem('m2g_thema');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}}catch(e){{}}</script>
<link rel="stylesheet" href="{css}stijl.css">
</head>
<body>
<header class="kop"><a href="{site(diep, taal)}" aria-label="Move2Green"><img class="logo licht" src="{css}logo-licht.svg" alt="Move2Green"><img class="logo donker" src="{css}logo-donker.svg" alt="Move2Green"></a>
<nav class="talen" aria-label="Taal">{keuze}</nav></header>
<main>
{binnen}
</main>
<footer class="voet"><p><b>Move2Green</b> · T-electro BV · Hooistraat 128, 9070 Destelbergen · BTW BE 0738.830.390<br><a href="mailto:info@move2green.be">info@move2green.be</a> · <a href="tel:+32498546506">0498 54 65 06</a></p>
<p><a href="index.html">{esc(T[taal]["alle"])}</a> · <a href="{site(diep, taal)}">{esc(T[taal]["website"])}</a></p>{bindend}</footer>
</body>
</html>
'''


def foto_url(f, taal, basis):
    """(adres in de pagina, volledig adres)"""
    if re.match(r'^(https?:)?//', f) or f.startswith('data:'):
        return f, f
    return ('../' if taal == 'nl' else '../../') + f, urljoin(basis, f)


def wagenpagina(w, taal, basis, live, av, avv):
    t, pad = T[taal], w['slug'] + '.html'
    naam = w['naam'].strip()
    status = status_in(w.get('beschikbaar') or '', taal)
    titel = f'{naam}{" :" if taal == "fr" else ":"} {t[soort(w)]} | Move2Green'
    beschrijving = ' '.join(x for x in (t['meta'].format(naam=naam), zin(prijs_kort(w, taal)), zin(status)) if x)
    fotos = [foto_url(f, taal, basis) for f in w.get('fotos') or [] if f]
    specs = [(k, v) for k, v in w.get('specs') or []]
    koppen = lambda k: k if taal == 'nl' else KOPPEN.get(k, (k, k))[0 if taal == 'fr' else 1]
    blok = ''.join(f'<div class="prijs"><span>{esc(l)}</span><p><strong>{esc(bedrag(excl, taal, cent))}</strong> {esc(per)}</p><em>{t["excl"]} · {esc(bedrag(incl, taal, cent))} {t["incl"]}</em></div>'
                   for l, per, incl, excl, cent in prijzen(w, taal))
    f = w.get('formules') or []
    huur = any(x in HUUR for x in f)
    diep = '../' if taal == 'nl' else '../../'
    knop = t['knop_huur'] if huur else t['knop_koop']
    voorw = ''.join(f'<a href="{esc(u)}" rel="noopener" target="_blank">{esc(n)}</a>' for u, n in ((av if huur else '', t['av']), (avv if 'verkoop' in f else '', t['avv'])) if u)
    binnen = f'''<a class="terug" href="index.html">← {esc(t["alle"])}</a>
<div class="wagen"><div class="beeld">{f'<img class="groot" src="{esc(fotos[0][0])}" alt="{esc(naam)}">' if fotos else ''}
{('<div class="klein-rij">' + ''.join(f'<a href="{esc(a)}"><img src="{esc(a)}" alt="{esc(naam)} – {t["foto"]} {i + 2}" loading="lazy"></a>' for i, (a, _) in enumerate(fotos[1:7])) + '</div>') if len(fotos) > 1 else ''}</div>
<div class="info"><p class="merk">{esc(w.get("merk"))}</p><h1>{esc(naam)}</h1>{f'<p class="status">{esc(status)}</p>' if status else ''}
{blok}
<a class="knop" href="{site(diep, taal)}#wagen-{esc(w["id"])}">{esc(knop)}</a>
<a class="knop twee" href="tel:+32498546506">{esc(t["bel"])}: 0498 54 65 06</a>
{f'<p class="inbegrepen">{esc(t["in"])}</p>' if huur else ''}
</div></div>
<section><h2>{esc(t["gegevens"])}</h2><dl>{''.join(f'<div><dt>{esc(koppen(k))}</dt><dd>{esc(waarde_in(str(v), taal))}</dd></div>' for k, v in specs)}</dl></section>
{f'<section><h2>{esc(t["over"])}</h2><p class="tekst">{esc(w["tekst"])}</p></section>' if taal == 'nl' and w.get('tekst') else ''}
<section><h2>{esc(t["formules"])}</h2><ul>{''.join(f'<li>{esc(t["f"].get(x, x))}</li>' for x in f)}</ul>
{f'<p class="klein">{esc(t["voet"])} <a href="{site(diep, taal)}#bescherming">{esc(t["voet_link"])}</a></p>' if huur else ''}
{f'<p class="klein links">{voorw}</p>' if voorw else ''}</section>'''
    km = next((re.sub(r'\D', '', v) for k, v in specs if k == 'Kilometerstand (indicatief)'), '')
    eerste = next((v for k, v in specs if k == 'Eerste inschrijving' and re.match(r'^\d\d/\d\d/\d{4}$', v)), '')
    kleur = next((waarde_in(v, taal) for k, v in specs if k == 'Kleur'), '')
    aanbod = []
    for l, per, incl, excl, cent in prijzen(w, taal):
        o = {'@type': 'Offer', 'priceCurrency': 'EUR', 'url': basis + 'wagens/' + ('' if taal == 'nl' else taal + '/') + pad, 'seller': {'@type': 'Organization', 'name': 'Move2Green'}}
        if per:
            o['businessFunction'] = 'http://purl.org/goodrelations/v1#LeaseOut'
            o['priceSpecification'] = {'@type': 'UnitPriceSpecification', 'price': round(incl, 2), 'priceCurrency': 'EUR', 'unitCode': 'MON' if per == t['maand'] else 'DAY', 'valueAddedTaxIncluded': True}
        else:
            o['price'] = round(incl, 2)
        aanbod.append(o)
    ld = {'@context': 'https://schema.org', '@type': 'Car', 'name': naam, 'brand': {'@type': 'Brand', 'name': w.get('merk')}, 'model': w.get('model'), 'image': [x[1] for x in fotos[:6]], 'offers': aanbod}
    if not aanbod:
        del ld['offers']
    if km:
        ld['mileageFromOdometer'] = {'@type': 'QuantitativeValue', 'value': int(km), 'unitCode': 'KMT'}
    if eerste:
        ld['dateVehicleFirstRegistered'] = '-'.join(reversed(eerste.split('/')))
    if kleur:
        ld['color'] = kleur
    kop = (f'<meta property="og:image" content="{esc(fotos[0][1])}">' if fotos else '') + '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False).replace('<', '\\u003c') + '</script>'
    return pagina(taal, titel, beschrijving, pad, basis, live, binnen, kop)


def lijstpagina(wagens, taal, basis, live):
    t = T[taal]
    kaarten = []
    for w in wagens:
        fotos = [foto_url(f, taal, basis) for f in (w.get('fotos') or [])[:1] if f]
        p = prijs_kort(w, taal)
        naam, merk, link = esc(w['naam']), esc(w.get('merk')), esc(w['slug']) + '.html'
        beeld = f'<img src="{esc(fotos[0][0])}" alt="{naam}" loading="lazy">' if fotos else '<span class="leeg"></span>'
        kaarten.append(f'<a class="kaart" href="{link}">{beeld}<span><small>{merk}</small><b>{naam}</b><em>{esc(p)}</em></span></a>')
    binnen = f'<h1>{esc(t["wagens"])}</h1><p class="uitleg">{esc(t["lijst_uitleg"])}</p><div class="raster">{"".join(kaarten)}</div>'
    return pagina(taal, t['lijst_titel'] if len(t['lijst_titel']) < 70 else t['wagens'] + ' | Move2Green', t['lijst_uitleg'], 'index.html', basis, live, binnen)


STIJL = ''':root{--bg:#F6F5F3;--card:#fff;--ink:#110F0D;--mut:#5E5A55;--line:#E4E1DC;--g:#37B63F;--gd:#1F7A27}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#121110;--card:#1C1A18;--ink:#F3F1EE;--mut:#B3AEA8;--line:#34312D;--gd:#6BD172}}
:root[data-theme=dark]{--bg:#121110;--card:#1C1A18;--ink:#F3F1EE;--mut:#B3AEA8;--line:#34312D;--gd:#6BD172}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,-apple-system,"Segoe UI",sans-serif}
a{color:var(--gd)}img{max-width:100%;display:block}main{max-width:1080px;margin:0 auto;padding:16px}
.kop{display:flex;justify-content:space-between;align-items:center;max-width:1080px;margin:0 auto;padding:14px 16px}.logo{height:36px}.logo.donker{display:none}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .logo.licht{display:none}:root:not([data-theme=light]) .logo.donker{display:block}}
:root[data-theme=dark] .logo.licht{display:none}:root[data-theme=dark] .logo.donker{display:block}
.talen{display:flex;gap:4px}.talen a{padding:8px 11px;border-radius:999px;text-decoration:none;color:var(--mut);font-weight:700;font-size:13px}.talen a[aria-current]{background:var(--ink);color:var(--bg)}
.terug{display:inline-block;margin:0 0 14px;text-decoration:none;font-weight:600}
h1{font-size:clamp(24px,4.4vw,36px);line-height:1.15;margin:2px 0 8px}h2{font-size:19px;margin:0 0 12px}
.wagen{display:grid;gap:18px;grid-template-columns:1fr}@media (min-width:880px){.wagen{grid-template-columns:1.35fr 1fr;align-items:start}}
.groot{width:100%;border-radius:18px;aspect-ratio:16/10;object-fit:cover;background:var(--card)}
.klein-rij{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px}.klein-rij img{width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:10px}
.info,section{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:18px}section{margin-top:18px}
.merk{margin:0;color:var(--mut);font-weight:600}.status{margin:0 0 12px;color:var(--gd);font-weight:700}
.prijs{border-top:1px solid var(--line);padding:10px 0}.prijs span,.prijs em{display:block;color:var(--mut);font-size:14px;font-style:normal}.prijs p{margin:0;color:var(--mut)}.prijs strong{font-size:30px;color:var(--ink);line-height:1.2}
.knop{display:block;text-align:center;margin-top:10px;padding:14px 16px;border-radius:999px;background:var(--g);color:#08210B;font-weight:800;text-decoration:none}
.knop.twee{background:transparent;color:var(--ink);border:1px solid var(--line)}
.inbegrepen{margin:14px 0 0;font-size:14px;color:var(--mut)}
dl{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));margin:0}dt{color:var(--mut);font-size:13px}dd{margin:0;font-weight:700}
.tekst{white-space:pre-wrap;margin:0}ul{margin:0;padding-left:20px}.klein{font-size:13px;color:var(--mut)}.links a{margin-right:14px}
.uitleg{color:var(--mut);max-width:640px}.raster{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(270px,1fr))}
.kaart{display:flex;flex-direction:column;background:var(--card);border:1px solid var(--line);border-radius:18px;overflow:hidden;text-decoration:none;color:var(--ink)}
.kaart img,.kaart .leeg{width:100%;aspect-ratio:16/10;object-fit:cover;background:var(--line)}.kaart span span,.kaart>span{display:block}.kaart>span{padding:14px}
.kaart small{display:block;color:var(--mut)}.kaart b{display:block;line-height:1.3;margin:2px 0 8px}.kaart em{font-style:normal;font-weight:700;color:var(--gd);font-size:14px}
.voet{max-width:1080px;margin:30px auto 0;padding:20px 16px 40px;border-top:1px solid var(--line);color:var(--mut);font-size:14px}
'''


class Stil(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def haal():
    from playwright.sync_api import sync_playwright
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Stil, directory=WORTEL))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    proxy = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
    with sync_playwright() as p:
        br = p.chromium.launch(channel=os.environ.get('M2G_BROWSER', 'chrome') or None,
                               proxy={'server': proxy, 'bypass': '127.0.0.1,localhost'} if proxy else None)
        page = br.new_page(viewport={'width': 1280, 'height': 900}, service_workers='block', locale='nl-BE', timezone_id='Europe/Brussels')
        page.goto(f'http://127.0.0.1:{server.server_port}/index.html', wait_until='domcontentloaded')
        page.wait_for_function('() => window.M2G_SEO && window.M2G_SEO() !== null', timeout=90000)
        page.wait_for_timeout(5000)  # catalogus en modelfoto's laten binnenkomen
        d = page.evaluate('''() => ({ ...window.M2G_SEO(),
            licht: (document.querySelector('img.logo.l') || {}).src || '', donker: (document.querySelector('img.logo.d') || {}).src || '' })''')
        br.close()
    server.shutdown()
    return d


def svg(src):
    if src.startswith('data:image/svg+xml;base64,'):
        return base64.b64decode(src.split(',', 1)[1])
    if src.startswith('data:image/svg+xml'):
        return unquote(src.split(',', 1)[1]).encode()
    return None


def bouw(d, uit, basis, live, av='', avv=''):
    wagens = [w for w in d.get('wagens') or [] if w.get('id') and w.get('naam')]
    if not wagens:
        sys.exit('geen wagens ontvangen: niets veranderd')
    for w in wagens:
        w['slug'] = slug(w)
    wagens.sort(key=lambda w: (w['naam'].lower(), w['id']))
    for taal in TALEN:
        map_ = os.path.join(uit, '' if taal == 'nl' else taal)
        os.makedirs(map_, exist_ok=True)
        for f in os.listdir(map_):
            if f.endswith('.html'):
                os.remove(os.path.join(map_, f))
        for w in wagens:
            with open(os.path.join(map_, w['slug'] + '.html'), 'w', encoding='utf-8') as f:
                f.write(wagenpagina(w, taal, basis, live, av, avv))
        with open(os.path.join(map_, 'index.html'), 'w', encoding='utf-8') as f:
            f.write(lijstpagina(wagens, taal, basis, live))
    with open(os.path.join(uit, 'stijl.css'), 'w', encoding='utf-8') as f:
        f.write(STIJL)
    for naam, src in (('logo-licht.svg', d.get('licht') or ''), ('logo-donker.svg', d.get('donker') or '')):
        b = svg(src)
        if b:
            with open(os.path.join(uit, naam), 'wb') as f:
                f.write(b)
    return wagens


def sitemap(wagens, basis):
    adressen = [basis] + [basis + 'wagens/' + ('' if l == 'nl' else l + '/') + p for l in TALEN for p in ['index.html'] + [w['slug'] + '.html' for w in wagens]]
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'<url><loc>{esc(a)}</loc></url>\n' for a in adressen) + '</urlset>\n'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--uit', help='andere doelmap (proefdraai)')
    ap.add_argument('--data', help='al opgehaalde gegevens (json) in plaats van de browser')
    ap.add_argument('--bewaar', help='opgehaalde gegevens ook wegschrijven')
    a = ap.parse_args()
    try:
        domein = open(os.path.join(WORTEL, 'CNAME'), encoding='utf-8').read().strip()
    except FileNotFoundError:
        domein = ''
    basis, live = (f'https://{domein}/', True) if domein else (TEST_BASIS, False)
    d = json.load(open(a.data, encoding='utf-8')) if a.data else haal()
    if a.bewaar:
        json.dump(d, open(a.bewaar, 'w', encoding='utf-8'), ensure_ascii=False)
    uit = a.uit or os.path.join(WORTEL, 'wagens')
    wagens = bouw(d, uit, basis, live, d.get('av') or '', d.get('avv') or '')
    if not a.uit:
        sm, rb = os.path.join(WORTEL, 'sitemap.xml'), os.path.join(WORTEL, 'robots.txt')
        if live:
            open(sm, 'w', encoding='utf-8').write(sitemap(wagens, basis))
            open(rb, 'w', encoding='utf-8').write(f'User-agent: *\nAllow: /\nSitemap: {basis}sitemap.xml\n')
    print(f'{len(wagens)} wagens, {len(wagens) * 3 + 3} paginas, {"zichtbaar voor Google" if live else "verborgen (testadres)"}')


if __name__ == '__main__':
    main()
