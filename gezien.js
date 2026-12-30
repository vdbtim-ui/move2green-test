/* Onthoudt dat een klant op een knop uit een bericht klikte (link met ?m=<bericht>), voor de tijdlijn in het dossier.
   Geen cookie, geen IP of toestelgegevens: enkel tijdstip en aantal. Medewerkers en voorbeeldweergaven tellen niet. */
(function () {
  try {
    var SLEUTEL = 'm2gGezien', q = location.search, hit = /[?&]m=(b[0-9a-z]{6,40})(?=&|$)/.exec(q), id = hit && hit[1];
    if (id) { // meteen uit de adresbalk, vóór andere scripts het adres lezen
      var rest = q.slice(1).split('&').filter(function (p) { return p !== 'm=' + id; }).join('&');
      history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    }
    if (/[?&]voorbeeld\b/.test(q) || navigator.webdriver) return;
    try {
      if (localStorage.getItem('m2g_medewerker') === '1' || localStorage.getItem('m2gMw') === '1') return;
      if (id) sessionStorage.setItem(SLEUTEL, id); else id = sessionStorage.getItem(SLEUTEL); // blijft staan als de pagina zichzelf herlaadt
    } catch (e) { }
    if (!id) return;
    var klaar = false, t = 0;
    var meld = function () {
      if (klaar) return;
      klaar = true; clearTimeout(t);
      try { sessionStorage.removeItem(SLEUTEL); } catch (e) { }
      fetch('https://yxqpvbtqcjikaqytugty.supabase.co/rest/v1/rpc/m2g_bericht_geopend', {
        method: 'POST', keepalive: true,
        headers: { apikey: 'sb_publishable_8_k9ht3izXl8HrbF52LTqA_LwxwNGRj', 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_id: id })
      }).catch(function () { });
    };
    // pas tellen als de pagina echt even op het scherm staat: linkscanners en vooruit laden tellen zo niet mee
    var wacht = function () { clearTimeout(t); if (!klaar && document.visibilityState === 'visible') t = setTimeout(meld, 1500); };
    document.addEventListener('visibilitychange', wacht);
    ['pointerdown', 'keydown'].forEach(function (n) { addEventListener(n, meld, { once: true, capture: true, passive: true }); });
    wacht();
  } catch (e) { }
})();
