/* Beheer: de Tesla-configurator naar een klant sturen, ingediende keuzes opvolgen en Buy2Rent aan of uit zetten.
   Alles loopt via de serverfunctie m2g-config; die laat enkel de beheerder toe. */
(function () {
  'use strict';
  if (window.M2G_TCFG) return;
  const W = () => window.M2G_WEB, UI = () => window.M2G_UI, T = () => window.M2G_TSL;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eur = v => '€ ' + Number(v || 0).toLocaleString('nl-BE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const datum = iso => iso ? new Date(String(iso).length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const dag = n => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels' }).format(new Date(Date.now() + n * 864e5));
  const FORM = { renting: 'RentRight vaste prijs', rentright: 'RentRight', huurkoop: 'RentRight met koopoptie', kopen: 'Kopen', buy2rent: 'Buy2Rent' };
  const OOG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>';

  async function api(body) {
    const w = W(); await w.ready;
    const s = (await w.sb.auth.getSession()).data.session;
    if (!s) throw new Error('Meld je opnieuw aan.');
    const r = await fetch(w.SB + '/functions/v1/m2g-config', { method: 'POST', headers: { apikey: w.KEY, authorization: 'Bearer ' + s.access_token, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => null);
    if (r.status === 404 && !(j && j.fout)) throw new Error('De configurator staat nog niet aan op de server.');
    if (!r.ok || !j) throw new Error((j && j.fout) || 'Dat lukte niet. Probeer opnieuw.');
    return j;
  }
  const prijslijst = () => ({ lev: T().lev, band: T().band, modellen: { m3: T().m3, my: T().my } });
  const pakketten = () => { const P = window.M2G_PK; return P && P.aan() ? P.data().lijst.map(p => ({ id: p.id, naam: p.naam, er: p.er, meer: (p.meer || {}).maand || 0 })) : []; };

  function stijl() {
    if (document.getElementById('tcb-css')) return;
    const s = document.createElement('style'); s.id = 'tcb-css';
    s.textContent = `.tcb-dlg .om-kaart{max-width:780px}
.tcb-vers{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}
.tcb-vers fieldset{border:1px solid var(--line);border-radius:14px;padding:8px 12px 10px;margin:0;min-width:0}
.tcb-vers legend{font-weight:700;padding:0 4px}
.tcb-vers label{display:flex;gap:9px;align-items:flex-start;padding:5px 0;font-size:14px;cursor:pointer}
.tcb-vers input,.tcb-form input{width:18px;height:18px;min-height:0;flex:none;margin:1px 0 0;accent-color:var(--g)}
.tcb-form{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}
.tcb-blok{border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin:10px 0 0}
.tcb-rij{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap}
.tcb-rij small{color:var(--mut);display:block;font-size:12.5px;line-height:1.45;overflow-wrap:anywhere}
.tcb-knoppen{display:flex;gap:6px;flex-wrap:wrap}
.tcb-st{display:inline-block;font-size:11.5px;font-weight:700;border-radius:999px;padding:2px 9px;border:1px solid var(--line);margin-left:6px;vertical-align:1px}
.tcb-st.ingediend{border-color:var(--g);color:var(--g)}
.tcb-st.verlopen,.tcb-st.ingetrokken{color:var(--mut)}
.tcb-keuze{border-top:1px solid var(--line);margin-top:8px;padding-top:8px;font-size:13.5px;line-height:1.5}
.tcb-keuze b.pr{white-space:nowrap}
.tcb-leeg{color:var(--mut);margin:14px 0 0}`;
    document.head.appendChild(s);
  }
  function venster(titel) {
    stijl();
    document.querySelectorAll('.tcb-dlg').forEach(n => n.remove());
    const d = document.createElement('div');
    d.className = 'm-dlg om-dlg kl-dlg tcb-dlg';
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', titel);
    d.innerHTML = `<div class="card om-kaart"><div class="om-kop"><h2>${esc(titel)}</h2><button type="button" class="btn q sm" data-tcx>Sluiten</button></div><div data-tcin></div></div>`;
    document.body.appendChild(d);
    d.addEventListener('click', e => { if (e.target.closest('[data-tcx]')) d.remove(); });
    return d;
  }
  async function kopieer(tekst, knop) {
    let ok = false;
    try { await navigator.clipboard.writeText(tekst); ok = true; } catch (e) { }
    if (ok && knop) { const w = knop.textContent; knop.textContent = 'Gekopieerd'; setTimeout(() => knop.textContent = w, 1600); }
    else if (!ok) await UI().invoer('Kopiëren lukte niet vanzelf. Selecteer en kopieer.', tekst, { titel: 'Link voor de klant' });
  }
  const bericht = (vn, link, tot) => `Dag ${vn || ''},\n\nHierbij je persoonlijke Tesla-configurator. Kies je versie, kleur, velgen en opties en dien je keuze in. Je ziet meteen je prijs.\n\n${link}\n\nGeldig tot en met ${datum(tot)}.\n\nGroeten,\nMove2Green`;
  const mailto = (aan, tekst) => 'mailto:' + encodeURIComponent(aan || '').replace('%40', '@') + '?subject=' + encodeURIComponent('Stel je Tesla samen bij Move2Green') + '&body=' + encodeURIComponent(tekst);

  /* ---------- nieuwe link voor een klant ---------- */
  async function nieuw(pre = {}) {
    const d = venster('Configurator naar klant'), box = d.querySelector('[data-tcin]'), TSL = T();
    const K = pre.klant || {};
    const st = { zoek: false, bezig: false, klaar: null };
    const veld = (f, label, type = 'text', waarde = '') => `<label class="fld"><span>${label}</span><input data-f="${f}" type="${type}" autocomplete="off" value="${esc(waarde)}"></label>`;
    const aan = code => !pre.m || TSL[pre.m].versies.some(v => v[0] === code);
    box.innerHTML = `<h3>1. Voor wie?</h3><div data-sug></div>
      <div class="om-klant">${veld('voornaam', 'Voornaam', 'text', K.voornaam)}${veld('naam', 'Naam', 'text', K.naam)}${veld('email', 'E-mail', 'email', K.email)}${veld('tel', 'Gsm', 'tel', K.tel)}
      ${veld('bedrijf', 'Bedrijf (mag leeg)', 'text', K.bedrijf)}${veld('btw', 'Btw-nummer (mag leeg)', 'text', K.btw)}${veld('straat', 'Straat en nummer (mag leeg)', 'text', K.straat)}${veld('postcode', 'Postcode', 'text', K.postcode)}${veld('gemeente', 'Gemeente', 'text', K.gemeente)}</div>
      <h3>2. Welke versies mag hij kiezen?</h3>
      <div class="tcb-vers">${['m3', 'my'].map(mc => `<fieldset><legend>${esc(TSL[mc].naam)}</legend>${TSL[mc].versies.map(v => `<label><input type="checkbox" data-versie="${v[0]}" data-m="${mc}"${aan(v[0]) ? ' checked' : ''}><span>${esc(v[1])}</span></label>`).join('')}</fieldset>`).join('')}</div>
      <h3>3. Formules</h3>
      <div class="tcb-form">${Object.entries(FORM).map(([k, n]) => `<label class="om-k"><input type="checkbox" data-formule="${k}" checked><span><b>${esc(n)}</b></span></label>`).join('')}</div>
      <h3>4. Voorwaarden</h3>
      <div class="om-klant">
        <label class="fld"><span>Looptijd bij de start</span><select data-f="lt">${[12, 24, 36, 48, 60, 72].map(n => `<option value="${n}"${n === (pre.looptijd || 36) ? ' selected' : ''}>${n} maanden</option>`).join('')}</select></label>
        <label class="fld"><span>Km per jaar bij de start</span><select data-f="km">${[10000, 15000, 20000, 25000, 30000, 35000, 40000].map(n => `<option value="${n}"${n === (pre.kmJaar || 15000) ? ' selected' : ''}>${n.toLocaleString('nl-BE')} km</option>`).join('')}</select></label>
        <label class="fld"><span>Korting (€, excl. btw)</span><input data-f="korting" inputmode="decimal" autocomplete="off" value="${pre.korting > 0 ? esc(String(pre.korting).replace('.', ',')) : ''}"></label>
        <label class="fld"><span>Link geldig</span><select data-f="dagen">${[7, 14, 30, 60].map(n => `<option value="${n}"${n === 14 ? ' selected' : ''}>${n} dagen</option>`).join('')}</select></label>
      </div>
      <label class="fld"><span>Persoonlijk bericht op zijn pagina (mag leeg)</span><textarea data-f="bericht" rows="3"></textarea></label>
      <div class="om-voet"><p class="msg w" data-fout hidden></p><button type="button" class="btn p" data-maak>Maak de link</button></div>`;
    const el = f => box.querySelector(`[data-f="${f}"]`);
    const val = f => (el(f) ? el(f).value.trim() : '');
    const fout = t => { const p = box.querySelector('[data-fout]'); if (p) { p.hidden = !t; p.textContent = t || ''; } };

    // klant uit de klantenlijst
    const KK = () => window.M2G_KLANTKIES;
    let lijstje = [];
    const sug = async () => {
      const s = box.querySelector('[data-sug]'); if (!s || !KK()) return;
      if (!st.zoek) { s.innerHTML = '<button type="button" class="btn q sm" data-zoek>Kies uit je klantenlijst</button>'; return; }
      if (!s.querySelector('input')) s.innerHTML = '<label class="fld"><span>Zoek op naam, e-mail of btw-nummer</span><input type="search" data-q autocomplete="off"></label><div data-res><p class="note">Klantenlijst laden…</p></div>';
      const q = s.querySelector('input').value, L = await KK().laad(); lijstje = KK().zoek(L, q).slice(0, 40);
      const r = s.querySelector('[data-res]'); if (!r) return;
      r.innerHTML = lijstje.length ? `<div class="kl-sug">${lijstje.map((k, i) => `<button type="button" data-kies="${i}"><b>${esc(k.naam)}</b><small>${esc([k.email || 'geen e-mailadres', k.gemeente, k.btw].filter(Boolean).join(' · '))}</small></button>`).join('')}</div>` : '<p class="note">Geen klant gevonden. Vul de gegevens hieronder in.</p>';
    };
    sug();
    const vul = k => {
      const bedrijf = k.soort === 'bedrijf' || (!!k.btw && k.soort !== 'particulier');
      const delen = String(k.naam || '').trim().split(/\s+/);
      // de voornaam uit de naam halen, of die nu vooraan of achteraan staat
      const vn = String(k.vn || (bedrijf ? '' : delen[0] || '')).trim(), rest = [...delen], i = rest.findIndex(x => x.toLowerCase() === vn.split(/\s+/)[0].toLowerCase());
      if (i >= 0) rest.splice(i, vn.split(/\s+/).length);
      const w = { voornaam: vn, naam: bedrijf ? '' : rest.join(' '), bedrijf: bedrijf ? k.naam : '', email: k.email || '', tel: k.tel || '', btw: k.btw || '', gemeente: k.gemeente || '', straat: '', postcode: '' };
      for (const [f, v] of Object.entries(w)) if (el(f)) el(f).value = v;
      st.zoek = false; sug(); fout('');
    };

    const toon = () => {
      const R = st.klaar;
      box.innerHTML = `<p class="om-ok">De link is klaar, geldig tot en met ${esc(datum(R.geldigTot))}. Er is nog niets verstuurd.</p>
        <label class="fld"><span>Link voor de klant</span><input readonly data-url value="${esc(R.link)}"></label>
        <label class="fld"><span>Bericht (je mag het aanpassen)</span><textarea data-tekst rows="9">${esc(bericht(R.voornaam, R.link, R.geldigTot))}</textarea></label>
        <div class="om-voet">${R.kanMailen ? '<button type="button" class="btn p" data-stuur>Verstuur vanuit Move2Green</button>' : ''}<a class="btn ${R.kanMailen ? 'q' : 'p'}" data-mailto href="#">Open in je mail</a>${R.tel ? '<button type="button" class="btn q" data-wa>WhatsApp</button>' : ''}${navigator.share ? '<button type="button" class="btn q" data-deel>Delen</button>' : ''}<button type="button" class="btn q" data-kopie>Kopieer link</button><a class="btn q" href="${esc(R.link)}~voorbeeld" target="_blank" rel="noopener">Bekijk als klant</a><button type="button" class="btn q" data-naarlijst>Alle configurators</button><p data-meld role="status" class="note" style="margin:0;text-align:center"></p></div>`;
      const ml = box.querySelector('[data-mailto]');
      const zet = () => ml.href = mailto(R.email, box.querySelector('[data-tekst]').value);
      zet(); box.querySelector('[data-tekst]').addEventListener('input', zet);
      d.querySelector('.om-kaart').scrollTop = 0;
    };

    const maak = async knop => {
      if (st.bezig) return; fout('');
      const klant = {}; for (const f of ['voornaam', 'naam', 'bedrijf', 'email', 'tel', 'btw', 'straat', 'postcode', 'gemeente']) klant[f] = val(f);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(klant.email)) { fout('Vul het e-mailadres van de klant in.'); el('email').focus(); return; }
      const versies = [...box.querySelectorAll('[data-versie]:checked')];
      if (!versies.length) { fout('Vink minstens één versie aan.'); return; }
      const formules = [...box.querySelectorAll('[data-formule]:checked')].map(x => x.dataset.formule);
      if (!formules.length) { fout('Vink minstens één formule aan.'); return; }
      const k = val('korting'), korting = k ? UI().getal(k) : 0;
      if (k && !(korting >= 0)) { fout('De korting is geen geldig bedrag.'); return; }
      st.bezig = true; knop.disabled = true; knop.textContent = 'Bezig…';
      try {
        const r = await api({ actie: 'maak', tsl: prijslijst(), klant, modellen: [...new Set(versies.map(x => x.dataset.m))], versies: versies.map(x => x.dataset.versie), formules,
          standaard: { looptijd: +val('lt'), km: +val('km') }, korting, geldigTot: dag(+val('dagen')), bericht: val('bericht'), pakketten: pakketten(), start: pre.start || null });
        st.klaar = { ...r, email: klant.email, voornaam: klant.voornaam, tel: klant.tel.replace(/\D/g, '') };
        st.bezig = false; toon();
      } catch (e) { st.bezig = false; knop.disabled = false; knop.textContent = 'Maak de link'; fout(e.message); }
    };

    box.addEventListener('input', e => { if (e.target.matches('[data-q]')) sug(); });
    box.addEventListener('click', async e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.hasAttribute('data-zoek')) { st.zoek = true; await sug(); box.querySelector('[data-q]')?.focus(); }
      else if (t.dataset.kies !== undefined) vul(lijstje[+t.dataset.kies]);
      else if (t.hasAttribute('data-maak')) maak(t);
      else if (t.hasAttribute('data-kopie')) kopieer(st.klaar.link, t);
      else if (t.hasAttribute('data-deel')) navigator.share({ text: box.querySelector('[data-tekst]').value }).catch(() => { });
      else if (t.hasAttribute('data-naarlijst')) lijst();
      else if (t.hasAttribute('data-wa')) { const n = st.klaar.tel; window.open('https://wa.me/' + (n.startsWith('32') ? n : '32' + n.replace(/^0/, '')) + '?text=' + encodeURIComponent(box.querySelector('[data-tekst]').value), '_blank', 'noopener'); }
      else if (t.hasAttribute('data-stuur')) {
        const tekst = box.querySelector('[data-tekst]').value.trim(), meld = box.querySelector('[data-meld]');
        if (!await UI().bevestig('Aan: ' + st.klaar.email + '\nKopie: rent@move2green.be\n\n' + tekst, { titel: 'Mail verzenden?', ok: 'Verzenden' })) return;
        t.disabled = true; t.textContent = 'Verzenden…';
        try { const r = await api({ actie: 'verstuur', id: st.klaar.id, tekst: tekst.replace(st.klaar.link, '').replace(/\n{3,}/g, '\n\n') }); t.textContent = r.gemaild ? 'Verzonden ✓' : 'Niet verzonden'; meld.textContent = r.gemaild ? 'Verzonden aan ' + st.klaar.email + '.' : 'Versturen lukt hier niet. Gebruik "Open in je mail".'; }
        catch (x) { t.disabled = false; t.textContent = 'Verstuur vanuit Move2Green'; meld.textContent = x.message; }
      }
    });
  }

  /* ---------- alle configurators en ingediende keuzes ---------- */
  async function lijst() {
    const d = venster('Tesla-configurators'), box = d.querySelector('[data-tcin]');
    const st = { R: null, intern: false };
    const kies = k => {
      const o = k.omschrijving || {};
      return [o.kleur, o.velgen, o.interieur, ...(o.opties || []), o.winterset, ...(o.toebehoren || [])].filter(Boolean).join(' · ');
    };
    const prijs = k => k.prijs == null ? 'prijs niet berekend' : k.formule === 'kopen' ? eur(k.prijs) + ' excl. btw' : k.formule === 'buy2rent' ? (k.wens === 'huren' ? eur(k.prijs) + ' excl. btw per maand (huren, ' + k.termijn + ' mnd)' : eur(k.prijs) + ' excl. btw (kopen na ' + (k.termijn || '?') + ' mnd)') : eur(k.prijs) + ' excl. btw per maand';
    const voorw = k => k.formule === 'kopen' || k.formule === 'buy2rent' ? '' : `${k.looptijd} mnd · ${Number(k.km).toLocaleString('nl-BE')} km/jaar${k.inbreng > 0 ? ' · voorschot ' + eur(k.inbreng) : ''}`;
    const teken = () => {
      const R = st.R, P = R.publiek;
      const status = x => x.status === 'ingetrokken' ? ['ingetrokken', 'Ingetrokken'] : x.status === 'ingediend' ? ['ingediend', 'Ingediend'] : x.verlopen ? ['verlopen', 'Verlopen'] : ['open', 'Open'];
      box.innerHTML = `<div class="tcb-blok tcb-rij"><span><b>Buy2Rent op de website</b><small>${P ? 'De configurator staat online sinds ' + esc(datum(P.op)) + ' (' + P.versies + ' versies).' : 'De configurator staat niet online.'}</small></span>
        <span class="tcb-knoppen">${P ? '<a class="btn q sm" href="configurator.html" target="_blank" rel="noopener">Bekijk</a><button type="button" class="btn q sm" data-publiceer>Prijzen bijwerken</button><button type="button" class="btn q sm" data-uit>Offline halen</button>' : '<button type="button" class="btn p sm" data-publiceer>Op Buy2Rent zetten</button>'}</span></div>
        <div class="tcb-rij" style="margin-top:14px"><button type="button" class="btn p" data-nieuw>Nieuwe configurator</button><button type="button" class="int-knop" data-intern aria-pressed="${st.intern}">${OOG}<span>${st.intern ? 'Verberg marge' : 'Intern'}</span></button></div>
        ${R.lijst.length ? R.lijst.map((x, i) => {
          const [kl, naam] = status(x), k = x.klant || {};
          return `<div class="tcb-blok"><div class="tcb-rij"><span><b>${esc([k.voornaam, k.naam].filter(Boolean).join(' ') || k.bedrijf || k.email || '—')}</b><span class="tcb-st ${kl}">${naam}</span>
            <small>${esc([k.bedrijf && (k.voornaam || k.naam) ? k.bedrijf : '', k.email, k.tel].filter(Boolean).join(' · '))}</small>
            <small>${esc([x.nr, x.bron === 'buy2rent' ? 'via de website (Buy2Rent)' : '', 'gemaakt ' + datum(x.gemaakt), x.geopend ? 'geopend ' + datum(x.geopend) : x.bron ? '' : 'nog niet geopend', 'geldig tot ' + datum(x.geldigTot)].filter(Boolean).join(' · '))}</small></span>
            <span class="tcb-knoppen"><button type="button" class="btn q sm" data-kopie="${i}">Kopieer link</button><a class="btn q sm" href="${esc(mailto(k.email, bericht(k.voornaam, x.link, x.geldigTot)))}">Mail</a>${x.status === 'ingetrokken' ? '' : `<button type="button" class="btn q sm" data-verleng="${i}">+14 dagen</button><button type="button" class="btn q sm" data-intrek="${i}">Intrekken</button>`}${x.status === 'ingetrokken' ? `<button type="button" class="btn q sm" data-verleng="${i}">Terug actief</button>` : ''}</span></div>
            ${(x.keuzes || []).slice().reverse().map((q, n) => `<div class="tcb-keuze"><div class="tcb-rij"><span><span class="tcb-st ${q.status === 'ingediend' ? 'ingediend' : ''}" style="margin:0 6px 0 0">${q.status === 'ingediend' ? 'Ingediend' : 'Bewaard'}</span><b>${esc((q.omschrijving?.model || '') + ' ' + (q.omschrijving?.versie || ''))}</b> <small style="display:inline">${esc(datum(q.op))}</small>
              <small>${esc(kies(q))}</small><span>${esc(FORM[q.formule] || q.formule)}${voorw(q) ? ' · ' + esc(voorw(q)) : ''} · <b class="pr">${esc(prijs(q))}</b></span>
              ${st.intern && q.marge != null ? `<span class="tcb-marge"> · marge op de wagen <b class="${q.marge >= 0 ? 'int-pos' : 'int-neg'}">${esc(eur(q.marge))}</b>${x.korting > 0 ? ' (korting ' + esc(eur(x.korting)) + ' afgetrokken)' : ''}</span>` : ''}
              ${q.opmerking ? `<small>“${esc(q.opmerking)}”</small>` : ''}</span>
              <span class="tcb-knoppen"><button type="button" class="btn q sm" data-offerte="${i}" data-n="${(x.keuzes || []).length - 1 - n}">Maak offerte</button></span></div></div>`).join('')}
          </div>`;
        }).join('') : '<p class="tcb-leeg">Nog geen configurators. Maak er een, of zet hem op Buy2Rent.</p>'}`;
    };
    const laad = async () => { try { st.R = await api({ actie: 'lijst' }); teken(); } catch (e) { box.innerHTML = `<p class="msg w">${esc(e.message)}</p>`; } };
    box.addEventListener('click', async e => {
      const t = e.target.closest('button'); if (!t || !st.R) return;
      const x = i => st.R.lijst[+i];
      try {
        if (t.hasAttribute('data-nieuw')) nieuw({});
        else if (t.hasAttribute('data-intern')) { st.intern = !st.intern; teken(); }
        else if (t.dataset.kopie !== undefined) kopieer(x(t.dataset.kopie).link, t);
        else if (t.dataset.verleng !== undefined) { t.disabled = true; await api({ actie: 'verleng', id: x(t.dataset.verleng).id }); await laad(); }
        else if (t.dataset.intrek !== undefined) {
          if (!await UI().bevestig('De klant kan de link daarna niet meer openen.', { titel: 'Configurator intrekken?', ok: 'Intrekken', gevaar: true })) return;
          await api({ actie: 'intrek', id: x(t.dataset.intrek).id }); await laad();
        } else if (t.hasAttribute('data-publiceer')) {
          if (!await UI().bevestig('De Tesla-configurator komt met de huidige prijslijst en Buy2Rent-prijzen op de publieke website. Iedereen kan er een keuze indienen.', { titel: 'Op Buy2Rent zetten?', ok: 'Publiceren' })) return;
          t.disabled = true; await api({ actie: 'publiceer', tsl: prijslijst() }); await laad();
        } else if (t.hasAttribute('data-uit')) {
          if (!await UI().bevestig('De publieke configurator verdwijnt van de website. Persoonlijke links blijven werken.', { titel: 'Offline halen?', ok: 'Offline halen', gevaar: true })) return;
          t.disabled = true; await api({ actie: 'publiceer', uit: true }); await laad();
        } else if (t.dataset.offerte !== undefined) {
          const r = x(t.dataset.offerte), q = r.keuzes[+t.dataset.n];
          if (!window.M2G_TSL_OFFERTE) return;
          d.remove();
          window.M2G_TSL_OFFERTE({ klant: r.klant, keuze: q.keuze, korting: r.korting || 0, looptijd: q.formule === 'kopen' || q.formule === 'buy2rent' ? 0 : q.looptijd, km: q.formule === 'kopen' || q.formule === 'buy2rent' ? 0 : q.km });
        }
      } catch (x2) { t.disabled = false; await UI().melding(x2.message, { titel: 'Niet gelukt', soort: 'fout' }); }
    });
    box.innerHTML = '<p class="note">Laden…</p>';
    laad();
  }

  window.M2G_TCFG = { nieuw, lijst };
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#tcLijst')) lijst(); });
  const toonKnop = () => { const b = document.getElementById('tcLijst'), w = W(); if (b) b.style.display = window.M2G_ROL === 'beheerder' || (w && w.st && w.st.admin) ? '' : 'none'; };
  const begin = () => { toonKnop(); const w = W(); if (w && w.ready) w.ready.then(() => setTimeout(toonKnop, 0)); };
  addEventListener('hashchange', () => setTimeout(toonKnop, 0));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', begin); else begin();
})();
