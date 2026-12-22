/* Feestmomenten voor de klant: een kaartje met een eigen animatie schuift naar boven.
   Momenten: getekend, wijziging, gekocht, beloning (RentRight), geleverd, welkom. Per moment wisselen de ontwerpen af.
   Gebruikt in het klantportaal (index.html) en op ondertekenen.html, werkgever.html, offerte.html en bevestigd.html.
   window.M2G_FEEST(moment, { titel, tekst, knop })   ·   window.M2G_FEEST_EENMALIG(sleutel, moment, {...}): één keer per toestel */
(function () {
  if (window.M2G_FEEST) return;
  const SETS = { getekend: ['getekend_logo', 'getekend_stempel', 'getekend_vinkje'], wijziging: ['getekend_vinkje', 'getekend_stempel'], gekocht: ['gekocht_strik', 'gekocht_sleutel'],
    beloning: ['beloning_levelup'], geleverd: ['geleverd_drift', 'geleverd_opladen'], welkom: ['welkom_vuurwerk', 'welkom_logo'] };
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } } };
  // niet twee keer na elkaar hetzelfde ontwerp
  let huidig = null;
  const kies = m => { const L = SETS[m] || SETS.getekend, laatst = ls.get('m2gFeestLaatst'), M = L.length > 1 ? L.filter(x => x !== laatst) : L, k = M[Math.floor(Math.random() * M.length)]; ls.set('m2gFeestLaatst', k); return k; };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CSS = `#m2gFeest{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.6);animation:m2gFi .25s ease-out both}
#m2gFeest .m2gF-k{background:#141413;color:#fff;border:1px solid rgba(55,182,63,.5);border-bottom:0;border-radius:24px 24px 0 0;padding:14px 18px calc(20px + env(safe-area-inset-bottom));width:min(440px,100%);text-align:center;box-shadow:0 -12px 40px rgba(0,0,0,.55);animation:m2gFo .55s cubic-bezier(.2,1.25,.3,1) both;font-family:Inter,Arial,sans-serif}
#m2gFeest .m2gF-k img{width:min(320px,80vw);height:auto;aspect-ratio:1/1;display:block;margin:0 auto;border-radius:16px}
#m2gFeest h2{margin:8px 0 4px;font-size:22px;line-height:1.2;font-weight:700;color:#fff}
#m2gFeest p{margin:0 auto 16px;max-width:360px;color:#c9d1cb;font-size:15px;line-height:1.45}
#m2gFeest button{background:#37B63F;color:#0B1F0C;border:0;border-radius:999px;padding:13px 28px;font:700 16px Inter,Arial,sans-serif;cursor:pointer;min-width:170px}
#m2gFeest button:focus-visible{outline:3px solid #9BE39F;outline-offset:3px}
#m2gFeest .m2gF-k{position:relative;touch-action:pan-x}
#m2gFeest .m2gF-x{position:absolute;top:8px;right:8px;width:44px;height:44px;min-width:0;padding:0;border-radius:50%;background:rgba(255,255,255,.10);color:#fff;font-size:26px;line-height:44px;font-weight:400}
#m2gFeest .m2gF-x:hover{background:rgba(255,255,255,.2)}
#m2gFeest .m2gF-greep{width:44px;height:5px;border-radius:3px;background:rgba(255,255,255,.25);margin:0 auto 8px}
#m2gFeest .m2gF-tijd{position:absolute;left:18px;right:18px;bottom:8px;height:3px;border-radius:2px;background:rgba(55,182,63,.25);overflow:hidden}
#m2gFeest .m2gF-tijd i{display:block;height:100%;background:#37B63F;transform-origin:left;animation:m2gFt var(--duur,12s) linear forwards}
@keyframes m2gFt{from{transform:scaleX(1)}to{transform:scaleX(0)}}
@media (min-width:640px){#m2gFeest .m2gF-greep{display:none}}
@media (min-width:640px){#m2gFeest{align-items:center}#m2gFeest .m2gF-k{border-radius:24px;border-bottom:1px solid rgba(55,182,63,.5);padding-bottom:22px}}
@keyframes m2gFo{from{transform:translateY(80px);opacity:0}to{transform:none;opacity:1}}
@keyframes m2gFi{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion:reduce){#m2gFeest,#m2gFeest .m2gF-k{animation:none}}`;
  // de animatie staat naast de pagina; telkens een nieuwe url zodat ze opnieuw afspeelt
  const basis = () => { const s = document.currentScript && document.currentScript.src; return s ? s.replace(/[^/]*$/, '') : location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, ''); };
  const BASIS = basis();
  window.M2G_FEEST = function (moment, o) {
    o = o || {}; const k = kies(moment);
    if (huidig) huidig('vervang');
    const oud = document.getElementById('m2gFeest'); if (oud) oud.remove();
    const d = document.createElement('div');
    d.id = 'm2gFeest'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'm2gFeestT');
    // de klant mag nooit vastzitten: sluiten met de knop, het kruisje, naast het kaartje tikken, Escape, naar beneden vegen,
    // de terugknop van de gsm, of vanzelf na enkele seconden
    const duur = Math.max(4, +o.duur || 12);
    d.innerHTML = `<style>${CSS}</style><div class="m2gF-k" style="--duur:${duur}s"><div class="m2gF-greep" aria-hidden="true"></div><button type="button" class="m2gF-x" aria-label="Sluiten">×</button>
      <picture><source media="(prefers-reduced-motion: reduce)" srcset="${BASIS}feest/feest_${k}_stil.png"><img src="${BASIS}feest/feest_${k}.gif?v=${Date.now()}" alt="" width="360" height="360"></picture>
      <h2 id="m2gFeestT">${esc(o.titel || 'Getekend')}</h2>${o.tekst ? `<p>${esc(o.tekst)}</p>` : ''}<button type="button" class="m2gF-ok">${esc(o.knop || 'Verder')}</button><div class="m2gF-tijd" aria-hidden="true"><i></i></div></div>`;
    const img = d.querySelector('img'); if (img) img.onerror = () => { const p = img.closest('picture'); if (p) p.remove(); };
    const terug = document.activeElement, kaart = d.querySelector('.m2gF-k');
    let dicht = false, gepusht = false;
    const weg = (modus) => {
      if (dicht) return; dicht = true; clearTimeout(klok); if (huidig === weg) huidig = null;
      d.remove(); document.removeEventListener('keydown', toets); window.removeEventListener('popstate', terugknop); window.removeEventListener('hashchange', hash);
      if (modus === 'vervang') return;
      if (gepusht && !modus) { try { if (history.state && history.state.m2gFeest) history.back(); } catch (e) { } }
      if (terug && terug.focus && document.contains(terug)) try { terug.focus({ preventScroll: true }); } catch (e) { }
    };
    const toets = e => { if (e.key === 'Escape') weg(); };
    const terugknop = () => weg(true), hash = () => weg(true);
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('button')) weg(); });   // weg() zonder argument: ook de geschiedenis opruimen
    document.addEventListener('keydown', toets);
    // naar beneden vegen op de gsm
    let y0 = null;
    kaart.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
    kaart.addEventListener('touchmove', e => { if (y0 == null) return; const dy = e.touches[0].clientY - y0; if (dy > 0) kaart.style.transform = 'translateY(' + dy + 'px)'; }, { passive: true });
    kaart.addEventListener('touchend', e => { if (y0 == null) return; const dy = (e.changedTouches[0] || {}).clientY - y0; y0 = null; if (dy > 70) weg(); else kaart.style.transform = ''; });
    document.body.appendChild(d);
    // de terugknop van de gsm sluit het kaartje in plaats van de pagina te verlaten
    try { if (!(history.state && history.state.m2gFeest)) history.pushState({ m2gFeest: true }, ''); gepusht = true; } catch (e) { }
    window.addEventListener('popstate', terugknop);
    setTimeout(() => window.addEventListener('hashchange', hash), 0);
    const klok = setTimeout(() => weg(), duur * 1000);
    setTimeout(() => { const b = d.querySelector('.m2gF-ok'); if (b && !dicht) b.focus({ preventScroll: true }); }, 60);
    huidig = weg;
    return weg;
  };
  window.M2G_GETEKEND = o => window.M2G_FEEST('getekend', o);
  window.M2G_FEEST_EENMALIG = (sleutel, moment, o) => {
    if (ls.get('m2gFeest:' + sleutel)) return false;
    if (!ls.set('m2gFeest:' + sleutel, new Date().toISOString())) return false;
    window.M2G_FEEST(moment, o); return true;
  };
  // een feest dat de vorige pagina klaarzette vlak voor het herladen
  const na = () => { let x = null; try { x = JSON.parse(sessionStorage.getItem('m2gFeestNa') || 'null'); sessionStorage.removeItem('m2gFeestNa'); } catch (e) { } if (x && x.moment) setTimeout(() => window.M2G_FEEST(x.moment, x), 600); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', na); else na();
  window.M2G_FEEST_NA_HERLADEN = (moment, o) => { try { sessionStorage.setItem('m2gFeestNa', JSON.stringify({ ...(o || {}), moment })); } catch (e) { } };
})();
