/* Draaiend rondje zolang het platform bezig is na een klik (vraag Tim 27/12).
   Eén bestand, op elke pagina vóór de andere scripts geladen, zodat elke aanvraag meetelt.
   - na een klik, Enter, keuze of gekozen bestand telt elke aanvraag naar de server mee die daaruit volgt
   - pas zichtbaar na 0,2 s (wat snel gaat knippert niet), als bolletje op de knop waarop je klikte
   - duurt het langer dan 2,5 s of is die knop weg: ook bovenaan 'Bezig…'
   - klikken gaat er gewoon doorheen; achtergrondverversing zonder klik telt niet mee */
(() => {
  'use strict';
  if (window.M2G_BEZIG || !window.fetch) return;
  const d = document, nu = () => performance.now();
  const NIET = /\/auth\/v1\/token\?grant_type=refresh_token|versie\.txt|\/realtime\/|\.(mp4|webm)(\?|$)/;
  const KNOP = 'button,a[href],[role="button"],summary,label,select,input[type="submit"],input[type="button"],input[type="checkbox"],input[type="radio"],[onclick]';
  // bij het openen van een pagina telt wat in de eerste seconden start ook mee
  let n = 0, sinds = nu(), tot = sinds + 3000, doel = null, naam = '', px = 0, py = 0;
  let aan = false, groot = false, tTonen = 0, tWeg = 0, tGroot = 0, tTraag = 0, tLus = 0, stip = null, pil = null, tekst = null;

  const opScherm = e => { if (!e || !e.isConnected) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth; };
  const kort = e => (e.textContent || '').trim().slice(0, 40);

  /* waarop is geklikt: een knop of iets met een handwijzer; elders klikken telt niet */
  function knopVan(t) {
    if (t && t.nodeType !== 1) t = t.parentElement;
    if (!t || !t.closest) return null;
    const k = t.closest(KNOP);
    if (k) return k;
    let e = t, best = null;
    for (let i = 0; i < 6 && e && e !== d.body && e !== d.documentElement; i++, e = e.parentElement) {
      if (getComputedStyle(e).cursor === 'pointer') best = e; else if (best) break;
    }
    return best;
  }
  const venster = duur => { sinds = nu(); tot = sinds + duur; };
  function richt(e, x, y) {
    if (opScherm(e)) { const r = e.getBoundingClientRect(); doel = e; naam = kort(e); px = x || r.left + r.width / 2; py = y || r.top + r.height / 2; }
    if (aan) plaats();
  }

  function maak() {
    const s = d.createElement('style');
    s.textContent = '#m2gStip,#m2gPil{position:fixed;z-index:2147483600;display:none;visibility:visible;pointer-events:none;box-sizing:border-box;margin:0;background:#110F0D;color:#fff;border:2px solid #fff;box-shadow:0 3px 14px rgba(0,0,0,.35)}'
      + '#m2gStip{width:30px;height:30px;border-radius:50%;align-items:center;justify-content:center}'
      + '#m2gPil{left:50%;top:calc(env(safe-area-inset-top,0px) + 10px);transform:translateX(-50%);max-width:calc(100vw - 24px);white-space:nowrap;align-items:center;gap:9px;border-radius:999px;padding:7px 15px 7px 9px;font:600 13.5px/18px Inter,system-ui,-apple-system,sans-serif}'
      + '#m2gStip.aan,#m2gPil.aan{display:flex}'
      + '#m2gStip i,#m2gPil i{flex:none;display:block;box-sizing:border-box;width:18px;height:18px;border-radius:50%;border:3px solid rgba(255,255,255,.25);border-top-color:#3FCB48;animation:m2gbz .7s linear infinite}'
      + '@keyframes m2gbz{to{transform:rotate(360deg)}}@media print{#m2gStip,#m2gPil{display:none!important}}';
    stip = d.createElement('div'); stip.id = 'm2gStip'; stip.setAttribute('aria-hidden', 'true'); stip.innerHTML = '<i></i>';
    pil = d.createElement('div'); pil.id = 'm2gPil'; pil.setAttribute('role', 'status'); pil.innerHTML = '<i aria-hidden="true"></i><span></span>';
    tekst = pil.lastChild;
    d.documentElement.append(s, stip, pil);
  }
  function plaats() {
    if (!aan) return;
    // is de knop opnieuw getekend (ander scherm), neem dan dezelfde knop op dezelfde plek
    if (doel && !doel.isConnected && naam) { const k = knopVan(d.elementFromPoint(px, py)); if (k && kort(k) === naam) doel = k; }
    const W = d.documentElement.clientWidth || innerWidth, H = innerHeight, op = opScherm(doel);
    if (op) {
      const r = doel.getBoundingClientRect();
      let x, y;
      if (r.height <= 90 && r.width <= 540) { x = r.right - 18; y = r.top - 12; }      // hoek rechtsboven van de knop
      else { x = px - 15; y = py - 52; if (y < 4) y = py + 22; }                       // grote kaart of rij: bij vinger of muis
      stip.style.left = Math.max(4, Math.min(W - 34, x)) + 'px';
      stip.style.top = Math.max(4, Math.min(H - 34, y)) + 'px';
    }
    stip.classList.toggle('aan', op);
    pil.classList.toggle('aan', !op || groot);
  }
  function toon() {
    if (!stip) maak();
    aan = true; groot = false; tekst.textContent = 'Bezig…';
    tGroot = setTimeout(() => { groot = true; plaats(); }, 2500);
    tTraag = setTimeout(() => { groot = true; tekst.textContent = 'Nog even, dit duurt langer dan normaal…'; plaats(); }, 15000);
    tLus = setInterval(plaats, 100);
    plaats();
  }
  function verberg() {
    aan = false; clearTimeout(tGroot); clearTimeout(tTraag); clearInterval(tLus);
    if (stip) { stip.classList.remove('aan'); pil.classList.remove('aan'); }
  }
  function bij() {
    if (n > 0) {
      clearTimeout(tWeg); tWeg = 0;
      if (!aan && !tTonen) tTonen = setTimeout(() => { tTonen = 0; if (n > 0 && !aan) toon(); }, doel ? 200 : 700);
    } else {
      clearTimeout(tTonen); tTonen = 0;
      if (aan && !tWeg) tWeg = setTimeout(() => { tWeg = 0; if (n <= 0) verberg(); }, 250);
    }
  }
  function begin() {
    let klaar = false, max = 0;
    const stop = () => {
      if (klaar) return;
      klaar = true; clearTimeout(max); n--;
      tot = Math.max(tot, Math.min(nu() + 600, sinds + 60000));   // de volgende aanvraag van dezelfde klik
      bij();
    };
    n++; max = setTimeout(stop, 90000); bij();
    return stop;
  }

  const f0 = window.fetch;
  window.fetch = function (u, o) {
    const s = String((u && u.url) || u || '');
    if (nu() > tot || (o && o.keepalive) || NIET.test(s)) return f0.apply(window, arguments);
    const stop = begin();
    let p;
    try { p = f0.apply(window, arguments); } catch (e) { stop(); throw e; }
    // klaar als ook de inhoud binnen is (grote lijsten, foto's)
    return p.then(r => { try { r.clone().arrayBuffer().then(stop, stop); } catch (_) { stop(); } return r; }, e => { stop(); throw e; });
  };

  addEventListener('click', e => { if (!e.isTrusted) return; const k = knopVan(e.target); if (!k) return; venster(1500); richt(k, e.clientX, e.clientY); }, true);
  addEventListener('submit', e => { venster(1500); richt(e.submitter || e.target); }, true);
  addEventListener('keydown', e => { const t = e.target; if (e.isTrusted && e.key === 'Enter' && t && t.matches && t.matches('input,select')) { venster(1500); richt(t); } }, true);
  addEventListener('change', e => {
    const t = e.target;
    if (!e.isTrusted || !t || !t.matches) return;
    if (t.matches('input[type="file"]')) {                   // foto's verkleinen en versturen kan even duren
      venster(30000); richt(t.closest('label') || t);
      const stop = begin(); setTimeout(stop, 1500);
    } else if (t.matches('select,input[type="checkbox"],input[type="radio"]')) { venster(1500); richt(t.closest('label') || t); }
  }, true);
  addEventListener('popstate', () => { venster(1500); doel = null; });
  // een link naar een andere pagina: blijft draaien tot die er is
  addEventListener('click', e => {
    if (!e.isTrusted || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    let u; try { u = new URL(a.href, location.href); } catch (_) { return; }
    if (!/^https?:$/.test(u.protocol) || /\.(pdf|xlsx|csv|zip|jpe?g|png|mp4)$/i.test(u.pathname)) return;
    if (u.origin + u.pathname + u.search === location.origin + location.pathname + location.search) return;
    venster(1500); begin();
  });
  // terug met de pijl van de browser: niets blijft draaien
  addEventListener('pageshow', e => { if (e.persisted) { n = 0; tot = 0; clearTimeout(tTonen); tTonen = 0; verberg(); } });

  window.M2G_BEZIG = {
    /* eigen werk zonder server: const klaar = M2G_BEZIG.start(); … klaar(); */
    start: () => { venster(1500); return begin(); },
    /* zwaar rekenwerk: eerst het rondje laten tekenen, dan pas rekenen */
    eerst: async () => {
      const stop = begin();
      clearTimeout(tTonen); tTonen = 0; if (!aan) toon();
      await new Promise(r => { const t = setTimeout(r, 120); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); r(); }, 0)); });
      return stop;
    },
    /* doorsturen naar bank of betaalpagina: blijft draaien tot die pagina er is */
    vast: () => { venster(1500); begin(); }
  };
})();
