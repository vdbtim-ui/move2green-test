"""Welke foto's op de startpagina hebben nog geen studiofoto en filmpje? Schrijft de ids, een per regel.

De startpagina wordt in een verborgen browser geladen (dezelfde regels als voor een bezoeker), zodat we
precies de foto's zien die op de kaarten staan. Zo'n bezoek telt niet mee in de cijfers van de site."""
import functools, http.server, json, os, re, sys, threading

HIER = os.path.dirname(os.path.abspath(__file__))
WORTEL = os.path.dirname(HIER)
FOTOS = 'https://yxqpvbtqcjikaqytugty.supabase.co/storage/v1/object/public/m2g-fotos/'


def ids_op_pagina(page):
    page.wait_for_selector('.m-car img, .nu-k img', state='attached', timeout=60000)
    page.wait_for_timeout(4000)                    # ook de modelfoto's en advertenties laten binnenkomen
    srcs = page.evaluate("()=>[...document.querySelectorAll('.nu-k .nu-im img, .m-car .m-im img')].map(i=>i.getAttribute('src')||'')")
    ids = []
    for s in srcs:
        m = re.fullmatch(re.escape(FOTOS) + r'([A-Za-z0-9_-]{8,80}(?:\.(?:jpe?g|png|webp))?)', s)
        if m and m.group(1) not in ids:
            ids.append(m.group(1))
    return ids


def al_gedaan():
    s = open(os.path.join(HIER, 'lijst.js'), encoding='utf-8').read()
    klaar = set(json.loads(re.search(r'window\.M2G_RIJ\s*=\s*(\{.*?\})\s*;', s, re.S).group(1)))
    try:
        klaar |= set(json.load(open(os.path.join(HIER, 'overslaan.json'), encoding='utf-8')))
    except FileNotFoundError:
        pass
    return klaar


class Stil(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main():
    from playwright.sync_api import sync_playwright
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Stil, directory=WORTEL))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        br = p.chromium.launch(channel=os.environ.get('M2G_BROWSER', 'chrome') or None)
        page = br.new_page(viewport={'width': 1280, 'height': 900}, service_workers='block', locale='nl-BE')
        page.goto(f'http://127.0.0.1:{server.server_port}/index.html', wait_until='domcontentloaded')
        ids = ids_op_pagina(page)
        aantal = page.evaluate("()=>document.querySelectorAll('.nu-k img, .m-car img').length")
        br.close()
    server.shutdown()
    nieuw = [i for i in ids if i not in al_gedaan()]
    print(f'{aantal} kaarten op de startpagina, {len(nieuw)} nieuwe foto(\'s)', file=sys.stderr)
    for i in nieuw:
        print(i)


if __name__ == '__main__':
    main()
