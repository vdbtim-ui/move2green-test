/* Werkoverzicht: één vast startpunt in Beheer (beheerder + administratie).
   Bovenaan wat vandaag aandacht vraagt, daaronder alle onderdelen in vaste groepen. */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const W = () => window.M2G_WEB;
  const open = (f, ...a) => () => { document.getElementById('m2gWerk')?.remove(); const fn = window[f]; if (typeof fn === 'function') fn(...a); };

  /* vaste groepen: telkens titel, korte uitleg, wie het ziet */
  const GROEPEN = [
    ['Geld', [
      ['💶', 'Betalingen & facturatie', 'Posten, domiciliëringen, betaalverzoeken en facturatie', open('M2G_TWIKEY_DLG')],
      ['🏦', 'Bankuittreksel inladen', 'CODA-bestand van de bank: betalingen met gestructureerde mededeling worden automatisch geboekt', open('M2G_CODA_DLG')],
      ['🧾', 'Eindafrekening', 'Na de inname: extra kilometers, schade en terugbetaling van de waarborg', open('M2G_AFREKENING_KIES')],
      ['🔎', 'Boetes', 'Opzoeken op nummerplaat en tijdstip, of een stapel boetes inscannen', open('M2G_BOETE_ZOEK')]]],
    ['Vloot', [
      ['🚗', 'Vloot & controle', 'Waar staat elke wagen, alarmen, keuring, vervangwagens', open('M2G_TWIKEY_DLG', { tab: 'v', vloot: 'alarm' })],
      ['📋', 'Innames te controleren', 'Innames die de huurder zelf deed, nakijken en vrijgeven', open('M2G_INNAMES_DLG')],
      ['📝', 'Aflever- en innameformulieren', 'De app voor de werkplaats; zoeken op documentnummer (AFL-/INN-), kenteken of huurder', () => { location.href = 'aflever.html'; }]]],
    ['Klanten', [
      ['🔍', 'Klantfiche opzoeken', 'Gegevens, contracten en documenten van een klant', open('M2G_KLANTFICHE')],
      ['💬', 'Klantvragen (tickets)', 'Vragen en betwistingen van klanten, met chat per ticket', open('M2G_TWIKEY_DLG', { tab: 't' })],
      ['🏢', 'Bedrijven', 'Bedrijfsaccounts, leden en wagens; nieuwe aanvragen goedkeuren', open('M2G_BEDRIJVEN_DLG')],
      ['🪪', 'Bestuurders', 'Opgegeven bestuurders en hun documenten per contract', open('M2G_BESTUURDERS_DLG')],
      ['👁', 'Klantportaal bekijken', 'Zie exact wat een klant ziet', open('M2G_PORTAAL_KIES'), 'admin']]],
    ['Organisatie', [
      ['👥', 'Personeel', 'Medewerkers uitnodigen en hun rol bepalen', open('M2G_PERSONEEL_DLG'), 'admin'],
      ['🔑', 'Alle accounts', 'Wie is geregistreerd en met welke rechten', open('M2G_ACCOUNTS_DLG'), 'admin'],
      ['🗑', 'Prullenbak', 'Verwijderde items, 30 dagen herstelbaar', open('M2G_PRULLENBAK_DLG'), 'admin']]],
    ['Website & opstart', [
      ['⭐', 'Reviews', 'Beoordelingen op de homepage', open('M2G_REVIEWS_DLG'), 'admin'],
      ['📥', 'Overzetten uit BBT', 'Bestaande contracten eenmalig overnemen', open('M2G_MIGRATIE_DLG'), 'admin']]]
  ];

  async function tellen() {
    const [o, fw, inn] = await Promise.all([W().rpc('m2g_werkoverzicht').catch(() => null), W().rpc('m2g_foto_import_wacht').catch(() => 0), (window.M2G_INNAMES_TEL ? window.M2G_INNAMES_TEL() : Promise.resolve(0)).catch(() => 0)]);
    return { ...(o || {}), innames: inn || 0, fotos: +fw || 0, ok: !!o };
  }
  /* wat vraagt vandaag aandacht: [aantal, tekst, ernst, actie] */
  const PUNTEN = t => [
    [t.fotos, n => `${n} ${n === 1 ? 'foto' : "foto's"} uit de oude omgeving klaar om te verwerken`, 'oranje', fotosVerwerken],
    [t.vloot_rood, n => `${n} ${n === 1 ? 'wagen' : 'wagens'} met een rood alarm (contract, facturatie of keuring)`, 'rood', open('M2G_TWIKEY_DLG', { tab: 'v', vloot: 'alarm' })],
    [t.vervang_laat, n => `${n} ${n === 1 ? 'vervangwagen is' : 'vervangwagens zijn'} niet terug op de afgesproken datum`, 'rood', open('M2G_TWIKEY_DLG', { tab: 'v', vloot: 'alarm' })],
    [t.dubbel, n => `${n} ${n === 1 ? 'boete' : 'boetes'} niet gefactureerd: staat mogelijk al in BBT`, 'rood', open('M2G_TWIKEY_DLG', { tab: 'h', filter: 'aandacht' })],
    [t.betwist, n => `${n} ${n === 1 ? 'post' : 'posten'} betwist door de klant`, 'rood', open('M2G_TWIKEY_DLG', { tab: 'h', filter: 'aandacht' })],
    [t.in_bbt, n => `${n} ${n === 1 ? 'order staat' : 'orders staan'} klaar in BBT: factureren`, 'oranje', open('M2G_TWIKEY_DLG', { tab: 'h', filter: 'bbt' })],
    [t.mislukt, n => `${n} ${n === 1 ? 'betaling' : 'betalingen'} mislukt of niet in BBT geraakt`, 'oranje', open('M2G_TWIKEY_DLG', { tab: 'h', filter: 'aandacht' })],
    [t.terugbetalen, n => `${n} terug te betalen`, 'oranje', open('M2G_TWIKEY_DLG', { tab: 'h', filter: 'aandacht' })],
    [t.tickets, n => `${n} ${n === 1 ? 'ticket' : 'tickets'} met een nieuw bericht van een klant`, 'oranje', open('M2G_TWIKEY_DLG', { tab: 't' })],
    [t.binnen, n => `${n} ${n === 1 ? 'wagen' : 'wagens'} met een lopend contract binnengekomen: einde contract of tijdelijk?`, 'rood', () => { document.getElementById('m2gWerk')?.remove(); binnenDlg(); }],
    [t.bbt_contract, n => `${n} ${n === 1 ? 'contract' : 'contracten'} in BBT te stoppen of te verwijderen na een einde contract`, 'rood', () => { document.getElementById('m2gWerk')?.remove(); rrBbtDlg(); }],
    [t.rr_bbt, n => `${n} ${n === 1 ? 'nieuwe RentRight-prijs' : 'nieuwe RentRight-prijzen'} aan te passen in BBT`, 'oranje', () => { document.getElementById('m2gWerk')?.remove(); rrBbtDlg(); }],
    [t.innames, n => `${n} ${n === 1 ? 'inname' : 'innames'} te controleren`, 'oranje', open('M2G_INNAMES_DLG')],
    [t.bestuurders, n => `${n} ${n === 1 ? 'contract' : 'contracten'} met een bestuurder die aandacht vraagt`, 'oranje', open('M2G_BESTUURDERS_DLG')],
    [t.bedrijven, n => `${n} ${n === 1 ? 'bedrijf wacht' : 'bedrijven wachten'} op goedkeuring`, 'oranje', open('M2G_BEDRIJVEN_DLG')],
    [t.pauze, n => `${n} ${n === 1 ? 'post' : 'posten'} op pauze (in behandeling)`, 'grijs', open('M2G_TWIKEY_DLG', { tab: 'h', filter: 'aandacht' })],
    [t.vloot_oranje, n => `${n} ${n === 1 ? 'wagen' : 'wagens'} met een oranje melding (bv. keuring binnenkort)`, 'grijs', open('M2G_TWIKEY_DLG', { tab: 'v', vloot: 'alarm' })]
  ].filter(p => +p[0] > 0);
  async function fotosVerwerken() {
    document.getElementById('m2gWerk')?.remove();
    let ok = 0, fout = 0, rondes = 0;
    const st = document.createElement('div'); st.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147482000;background:#110F0D;color:#fff;padding:12px 18px;border-radius:999px;font:600 14px Inter,system-ui,sans-serif';
    st.textContent = "Foto's verwerken…"; document.body.appendChild(st);
    try {
      while (rondes++ < 200) {
        const { data, error } = await W().sb.functions.invoke('m2g-foto-import', { body: {} });
        if (error) throw error;
        const v = (data && data.verwerkt) || [];
        if (!v.length) break;
        ok += v.filter(x => x.ok).length; fout += v.filter(x => !x.ok).length;
        st.textContent = `Foto's verwerken… ${ok} klaar` + (fout ? `, ${fout} fout` : '');
        if (v.every(x => !x.ok)) break;
      }
      st.remove();
      M2G_UI.melding(fout ? `${ok} foto's verwerkt, ${fout} lukten niet. Probeer later opnieuw via het Werkoverzicht.` : `${ok} foto's zijn verwerkt. Ze zijn nu zichtbaar in de aflever- en innameformulieren.`, { titel: "Foto's verwerken", soort: fout ? 'let' : 'ok' });
    } catch (e) { st.remove(); M2G_UI.melding('Verwerken lukte niet: ' + (e.message || e), { titel: "Foto's verwerken", soort: 'fout' }); }
    window.M2G_WERK_BADGE && window.M2G_WERK_BADGE();
  }
  /* RentRight: nieuwe maandprijs na de jaarbeoordeling overzetten naar het contract in BBT.
     De BBT-API laat contracten niet wijzigen; na de synchronisatie controleert het platform zelf of het bedrag klopt. */
  async function rrBbtDlg() {
    const eur = n => '€ ' + Number(n).toLocaleString('nl-BE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const dnl = s => s ? String(s).slice(0, 10).split('-').reverse().join('/') : '';
    document.getElementById('m2gRrBbt')?.remove();
    const d = document.createElement('div'); d.id = 'm2gRrBbt'; d.className = 'm-dlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = '<div class="card" style="max-width:760px;width:100%;max-height:92vh;overflow:auto"><p class="note">Laden…</p></div>'; document.body.appendChild(d);
    const C = d.firstElementChild;
    const kop = (w, t) => `<button type="button" class="btn sm q" data-kp="${esc(w)}" style="padding:2px 8px;font-size:12px">${t || 'Kopieer'}</button>`;
    const fiche = (x, i) => `<div style="border:1px solid rgba(55,182,63,.5);border-radius:14px;padding:12px 14px;margin-top:12px">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>Nieuw contract aanmaken in BBT · ${esc(x.klant || '')}</b><span class="note">${esc(x.nummer || '')}</span></div>
        <p class="note" style="margin:4px 0 10px">Dit contract loopt in het platform maar staat nog niet in BBT. Neem het zo over in BBT › Contracten:</p>
        <div style="display:grid;grid-template-columns:auto 1fr auto;gap:6px 12px;align-items:center;font-size:14px">
          <span class="note">Klant</span><b>${esc(x.klant || '')}</b>${kop(x.klant || '')}
          <span class="note">Startdatum</span><b>${esc(dnl(x.start))}</b>${kop(dnl(x.start))}
          <span class="note">Einddatum</span><b>${esc(dnl(x.einde))}</b>${kop(dnl(x.einde))}
          <span class="note">Omschrijving</span><span>${esc(x.omschrijving || '')}</span>${kop(x.omschrijving || '')}
        </div>
        <table style="width:100%;border-collapse:collapse;margin:10px 0;font-size:13.5px"><thead><tr><th style="text-align:left;padding:4px">Lijn</th><th style="text-align:right;padding:4px">Bedrag excl.</th><th style="text-align:right;padding:4px">Btw</th><th style="padding:4px">Aanvinken</th><th></th></tr></thead><tbody>
        ${(x.lijnen || []).map(l => `<tr style="border-top:1px solid rgba(127,127,127,.25)"><td style="padding:4px">${esc(l.omschrijving)}</td><td style="text-align:right;padding:4px">${l.excl != null ? eur(l.excl) : '–'}</td><td style="text-align:right;padding:4px">${l.btw}%</td><td style="padding:4px">${l.eenmalig ? '<b>eenmalig</b>' : 'terugkerend'}</td><td style="padding:4px">${l.excl != null ? kop(String(l.excl).replace('.', ','), 'Bedrag') : ''}</td></tr>`).join('')}</tbody></table>
        <p class="note" style="margin:0 0 8px">Vink links onder de kalender <b>automatisch factureren</b> aan. Waarborg altijd aan 0% btw en eenmalig; op het einde volgt de waarborg als creditnota samen met de eindafrekening. Bij elke nieuwe jaargang krijg je hier een taak met de nieuwe lijn.</p>
        ${(x.kandidaten || []).length ? `<div class="fld" style="margin:0 0 8px"><label>Bestaat het contract al in BBT? Koppel het dan in plaats van een nieuw te maken</label><select data-fkand="${i}"><option value="">Kies het contract</option>${x.kandidaten.map(k => `<option value="${k.id}">${esc(k.nummer)}${k.plaat ? ' · ' + esc(k.plaat) : ''} · ${eur(k.bedrag)} · ${esc(dnl(k.start))} – ${esc(dnl(k.einde))}</option>`).join('')}</select></div>` : ''}
        <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">${(x.kandidaten || []).length ? `<button class="btn sm q" type="button" data-fkop="${i}">Koppelen</button>` : ''}<button class="btn sm p" type="button" data-fok="${i}">Aangemaakt in BBT</button></div></div>`;
    const laad = async () => {
      let L = [], K = []; try { [L, K] = await Promise.all([W().rpc('m2g_rr_bbt_taken'), W().rpc('m2g_bbt_contract_taken')]); L = L || []; K = K || []; } catch (e) { C.innerHTML = '<p>Kon de taken niet laden: ' + esc(e.message || e) + '</p><button class="btn q" data-x>Sluiten</button>'; return; }
      C.innerHTML = `<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div><h3 style="margin:0">Aan te passen in BBT</h3><p class="note" style="margin:2px 0 0">BBT laat contracten niet wijzigen via de koppeling. Doe de aanpassing in BBT: na de volgende synchronisatie (elk kwartier) controleert het platform dat zelf en verdwijnt de taak.</p></div><button class="btn q sm" type="button" data-x>Sluiten</button></div>
      ${L.length ? L.map((x, i) => `<div style="border:1px solid rgba(127,127,127,.3);border-radius:14px;padding:12px 14px;margin-top:12px">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${esc(x.klant)}</b><span class="note">${esc(x.nummer || '')} · ${esc(x.wagen || '')}${x.plaat ? ' · ' + esc(x.plaat) : ''}</span></div>
        <p style="margin:6px 0">Vanaf <b>${esc(dnl(x.vanaf))}</b> (huurjaar ${x.jaar}, beloning ${x.beloning}%${x.extraKorting ? ', extra korting ' + eur(x.extraKorting) : ''}):</p>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 8px"><span style="font:700 22px 'Space Grotesk',Inter,sans-serif;color:#3fae4a">${eur(x.incl)}</span><span class="note">incl. btw · ${eur(x.excl)} excl. btw</span><button class="btn sm q" type="button" data-kop="${x.incl}">Bedrag kopiëren</button></div>
        ${x.contract ? `<p class="note" style="margin:0 0 8px">BBT-contract <b>${esc(x.contract.nummer)}</b>${x.contract.plaat ? ' (' + esc(x.contract.plaat) + ')' : ''} staat nu op <b>${eur(x.contract.bedrag)}</b> incl. btw.</p>`
          : `<div class="fld" style="margin:0 0 8px"><label>Welk BBT-contract hoort bij dit RentRight-contract? <span class="note">(één keer kiezen, daarna gaat het vanzelf)</span></label><select data-kand="${i}"><option value="">Kies het contract</option>${(x.kandidaten || []).map(k => `<option value="${k.id}">${esc(k.nummer)}${k.plaat ? ' · ' + esc(k.plaat) : ''} · ${eur(k.bedrag)}${k.omschrijving ? ' · ' + esc(k.omschrijving) : ''}</option>`).join('')}</select>${(x.kandidaten || []).length ? '' : '<span class="note">Geen actief BBT-contract op naam van deze klant gevonden.</span>'}</div>`}
        <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">${x.contract ? '' : `<button class="btn sm q" type="button" data-koppel="${i}">Koppelen</button>`}<button class="btn sm p" type="button" data-ok="${i}">Aangepast in BBT</button></div></div>`).join('')
        : ''}
      ${K.map((x, i) => x.soort === 'aanmaak' ? fiche(x, i) : x.soort === 'omzetten' ? `<div style="border:1px solid rgba(232,161,59,.5);border-radius:14px;padding:12px 14px;margin-top:12px">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>Wagen omzetten naar klant · ${esc(x.klant || '')}</b><span class="note">${esc(x.nummer || '')} · ${esc(x.wagen || '')}${x.plaat ? ' · ' + esc(x.plaat) : ''}</span></div>
        <p style="margin:6px 0">De klant rijdt met deze wagen, maar in BBT staat hij nog in het wagenpark verhuur. Open hem in BBT › Wagenpark en klik op <b>omzetten naar klant</b>; kies daarna in het contract via <b>kies klant &amp; voertuig</b> dit voertuig.</p>
        <div style="display:grid;grid-template-columns:auto 1fr auto;gap:6px 12px;align-items:center;font-size:14px">${x.chassis ? `<span class="note">Chassisnummer</span><b>${esc(x.chassis)}</b>${kop(x.chassis)}` : ''}<span class="note">Klant</span><b>${esc(x.klant || '')}</b>${kop(x.klant || '')}</div>
        <p class="note" style="margin:8px 0 0">De taak verdwijnt vanzelf zodra BBT de wagen bij de klant toont (controle bij elke synchronisatie).</p></div>`
        : x.soort === 'spook' ? `<div style="border:1px solid rgba(229,83,75,.6);border-radius:14px;padding:12px 14px;margin-top:12px">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>Wagen niet meer terug te vinden in BBT</b><span class="note">${esc(x.wagen || '')}${x.plaat ? ' · ' + esc(x.plaat) : ''}</span></div>
        <p style="margin:6px 0">Deze wagen kwam uit het BBT-wagenpark, maar staat daar niet meer en ook bij geen enkele klant. Zoek hem op in BBT${x.chassis ? ' (chassis <b>' + esc(x.chassis) + '</b>)' : ''} en zet hem terug in het wagenpark of bij de juiste klant.</p></div>`
        : `<div style="border:1px solid ${x.soort === 'stop' ? 'rgba(229,83,75,.5)' : 'rgba(232,161,59,.5)'};border-radius:14px;padding:12px 14px;margin-top:12px">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${x.soort === 'stop' ? 'Facturatie stoppen' : 'Contract verwijderen'} · ${esc(x.klant || '')}</b><span class="note">${esc(x.nummer || '')} · ${esc(x.wagen || '')}${x.plaat ? ' · ' + esc(x.plaat) : ''}</span></div>
        <p style="margin:6px 0">${x.soort === 'stop' ? `Het contract is gestopt${x.vanaf ? ' vanaf <b>' + esc(dnl(x.vanaf)) + '</b>' : ''}. Pauzeer of stop het contract in BBT zodat er geen facturen meer vertrekken.` : 'De wagen staat terug in voorraad en de eindafrekening of waarborg is opgemaakt. Verwijder het contract nu in BBT.'}</p>
        <p class="note" style="margin:0 0 8px">${x.contract ? `BBT-contract <b>${esc(x.contract.nummer)}</b>${x.contract.plaat ? ' (' + esc(x.contract.plaat) + ')' : ''} · status ${esc(x.contract.status === 'active' ? 'actief' : x.contract.status === 'paused' ? 'op pauze' : x.contract.status)} · ${eur(x.contract.bedrag)}` : 'Geen BBT-contract gevonden voor deze wagen: zoek het in BBT op klantnaam.'}</p>
        <div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn sm p" type="button" data-kok="${i}">${x.soort === 'stop' ? 'Gestopt in BBT' : 'Verwijderd in BBT'}</button></div></div>`).join('')}
      ${!L.length && !K.length ? '<p class="note" style="margin-top:12px">Alles staat goed in BBT. Er is niets aan te passen.</p>' : ''}`;
      C.querySelectorAll('[data-kp]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.kp); const t = b.textContent; b.textContent = 'Gekopieerd'; setTimeout(() => b.textContent = t, 1200); } catch (e) { } });
      C.querySelectorAll('[data-fkop]').forEach(b => b.onclick = async () => { const x = K[+b.dataset.fkop], v = C.querySelector(`[data-fkand="${b.dataset.fkop}"]`).value; if (!v) { M2G_UI.melding('Kies eerst het BBT-contract.'); return; }
        try { await W().rpc('m2g_rr_bbt_koppel', { p_aanvraag: x.aanvraag, p_contract: +v }); laad(); } catch (e) { M2G_UI.melding('Koppelen lukte niet: ' + (e.message || e), { soort: 'fout' }); } });
      C.querySelectorAll('[data-fok]').forEach(b => b.onclick = async () => { const x = K[+b.dataset.fok];
        try { await W().rpc('m2g_bbt_aanmaak_bevestig', { p_aanvraag: x.aanvraag, p_contract: null }); laad(); window.M2G_WERK_BADGE && window.M2G_WERK_BADGE(); } catch (e) { M2G_UI.melding('Opslaan lukte niet: ' + (e.message || e), { soort: 'fout' }); } });
      C.querySelectorAll('[data-kok]').forEach(b => b.onclick = async () => { const x = K[+b.dataset.kok];
        try { await W().rpc('m2g_bbt_contract_bevestig', { p_aanvraag: x.aanvraag, p_soort: x.soort }); laad(); window.M2G_WERK_BADGE && window.M2G_WERK_BADGE(); } catch (e) { M2G_UI.melding('Opslaan lukte niet: ' + (e.message || e), { soort: 'fout' }); } });
      C.querySelectorAll('[data-kop]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(String(b.dataset.kop).replace('.', ',')); b.textContent = 'Gekopieerd'; } catch (e) { } });
      C.querySelectorAll('[data-koppel]').forEach(b => b.onclick = async () => { const x = L[+b.dataset.koppel], v = C.querySelector(`[data-kand="${b.dataset.koppel}"]`).value; if (!v) { M2G_UI.melding('Kies eerst het BBT-contract.'); return; }
        try { await W().rpc('m2g_rr_bbt_koppel', { p_aanvraag: x.aanvraag, p_contract: +v }); laad(); } catch (e) { M2G_UI.melding('Koppelen lukte niet: ' + (e.message || e), { soort: 'fout' }); } });
      C.querySelectorAll('[data-ok]').forEach(b => b.onclick = async () => { const x = L[+b.dataset.ok];
        try { await W().rpc('m2g_rr_bbt_bevestig', { p_aanvraag: x.aanvraag, p_jaar: x.jaar }); laad(); window.M2G_WERK_BADGE && window.M2G_WERK_BADGE(); } catch (e) { M2G_UI.melding('Opslaan lukte niet: ' + (e.message || e), { soort: 'fout' }); } });
    };
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) d.remove(); });
    laad();
  }
  window.M2G_RR_BBT_DLG = rrBbtDlg;
  /* BBT-wagenpark verhuur: BBT is de plaats waar een wagen eerst geregistreerd wordt. Van daar neem je hem over in de voorraad van het platform. */
  async function parkDlg() {
    document.getElementById('m2gPark')?.remove();
    const d = document.createElement('div'); d.id = 'm2gPark'; d.className = 'm-dlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = '<div class="card" style="max-width:820px;width:100%;max-height:92vh;overflow:auto"><p class="note">Laden…</p></div>'; document.body.appendChild(d);
    const C = d.firstElementChild;
    const laad = async () => {
      let L = []; try { L = (await W().rpc('m2g_bbt_wagenpark')) || []; } catch (e) { C.innerHTML = '<p>Kon het BBT-wagenpark niet laden: ' + esc(e.message || e) + '</p><button class="btn q" data-x>Sluiten</button>'; return; }
      const nieuw = L.filter(x => !x.platform), ok = L.filter(x => x.platform);
      const rij = x => `<tr style="border-top:1px solid rgba(127,127,127,.25)"><td style="padding:6px 4px"><b>${esc((x.merk || '').replace(/^./, c => c.toUpperCase()))} ${esc(x.model || '')}</b>${x.uitvoering ? '<br><span class="note">' + esc(x.uitvoering) + '</span>' : ''}</td>
        <td style="padding:6px 4px">${x.plaat ? esc(x.plaat) : '<span class="note">geen plaat</span>'}<br><span class="note">${esc(x.chassis || '')}</span></td>
        <td style="padding:6px 4px;text-align:right">${x.km != null ? Number(x.km).toLocaleString('nl-BE') + ' km' : ''}</td>
        <td style="padding:6px 4px">${x.reservering ? '<span class="note">gereserveerd: ' + esc(typeof x.reservering === 'string' ? x.reservering : (x.reservering.clientName || 'ja')) + '</span>' : ''}</td>
        <td style="padding:6px 4px;text-align:right">${x.platform ? '<span style="color:#3fae4a;font-weight:600">In voorraad platform</span>' : `<button class="btn sm p" type="button" data-imp="${x.id}">Overnemen in voorraad</button>`}</td></tr>`;
      C.innerHTML = `<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div><h3 style="margin:0">BBT-wagenpark verhuur</h3><p class="note" style="margin:2px 0 0">Een nieuwe huurwagen maak je één keer aan in BBT › Wagenpark verhuur. Neem hem hier over: hij komt in de voorraad, nog niet op de website, tot je prijzen en foto's hebt aangevuld. Bijgewerkt bij elke synchronisatie (elk kwartier).</p></div><button class="btn q sm" type="button" data-x>Sluiten</button></div>
        <h4 style="margin:16px 0 4px">Nog niet in het platform (${nieuw.length})</h4>
        ${nieuw.length ? `<table style="width:100%;border-collapse:collapse;font-size:14px"><tbody>${nieuw.map(rij).join('')}</tbody></table>` : '<p class="note">Alle wagens uit het BBT-wagenpark staan in het platform.</p>'}
        <h4 style="margin:18px 0 4px">Gekoppeld (${ok.length})</h4>
        ${ok.length ? `<table style="width:100%;border-collapse:collapse;font-size:14px"><tbody>${ok.map(rij).join('')}</tbody></table>` : '<p class="note">Nog geen.</p>'}`;
      C.querySelectorAll('[data-imp]').forEach(b => b.onclick = async () => {
        b.disabled = true; b.textContent = 'Bezig…';
        try { await W().rpc('m2g_bbt_stock_importeer', { p_id: +b.dataset.imp }); M2G_UI.melding('De wagen staat in de voorraad, nog niet gepubliceerd. Vul prijzen en foto\'s aan voor je hem op de website zet.', { titel: 'Overgenomen uit BBT', soort: 'ok' }); laad(); }
        catch (e) { b.disabled = false; b.textContent = 'Overnemen in voorraad'; M2G_UI.melding('Overnemen lukte niet: ' + (e.message || e), { soort: 'fout' }); }
      });
    };
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) d.remove(); });
    laad();
  }
  window.M2G_BBT_PARK_DLG = parkDlg;
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#bbtPark')) { e.preventDefault(); e.stopPropagation(); parkDlg(); } }, true);
  /* Wagen met een lopend contract komt binnen (inname-document of manuele stop): einde contract of tijdelijk binnen? */
  async function binnenDlg() {
    const dnl = s => s ? new Date(s).toLocaleDateString('nl-BE') : '';
    document.getElementById('m2gBinnen')?.remove();
    const d = document.createElement('div'); d.id = 'm2gBinnen'; d.className = 'm-dlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = '<div class="card" style="max-width:760px;width:100%;max-height:92vh;overflow:auto"><p class="note">Laden…</p></div>'; document.body.appendChild(d);
    const C = d.firstElementChild, F = { rentright: 'RentRight', renting: 'Renting', huurkoop: 'Huurkoop' };
    const laad = async () => {
      let L = []; try { L = await W().rpc('m2g_binnenkomsten') || []; } catch (e) { C.innerHTML = '<p>Kon de meldingen niet laden: ' + esc(e.message || e) + '</p><button class="btn q" data-x>Sluiten</button>'; return; }
      C.innerHTML = `<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div><h3 style="margin:0">Wagen binnengekomen</h3><p class="note" style="margin:2px 0 0">Deze wagens hebben een lopend contract. Kies per wagen wat er gebeurt.</p></div><button class="btn q sm" type="button" data-x>Sluiten</button></div>
      ${L.length ? L.map((x, i) => `<div style="border:1px solid rgba(127,127,127,.3);border-radius:14px;padding:12px 14px;margin-top:12px">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${esc(x.klant || '')}</b><span class="note">${esc(F[x.formule] || x.formule || '')} · ${esc(x.nummer || '')}</span></div>
        <p style="margin:4px 0 10px">${esc(x.wagen || '')}${x.plaat ? ' · ' + esc(x.plaat) : ''} · ${x.bron === 'inname' ? 'inname-document ' + esc(x.formNr || '') + (x.km ? ' · ' + Number(x.km).toLocaleString('nl-BE') + ' km' : '') : 'contract manueel gestopt' + (x.stop && x.stop.datum ? ' op ' + esc(String(x.stop.datum).split('-').reverse().join('/')) : '')} · ${esc(dnl(x.aangemaakt))}</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px">
          <div style="border:1px solid rgba(229,83,75,.45);border-radius:12px;padding:10px 12px"><b>Einde contract</b><p class="note" style="margin:4px 0 8px">De wagen gaat op voorraad, <b>niet</b> op de website. Hij komt ook in de BBT-voorraad, gereserveerd als "controle na inname" tot je hem vrijgeeft.${x.bron === 'inname' ? ' Registreer nadien de stop in het contract voor de eindafrekening.' : ''}</p><button class="btn sm p" type="button" data-einde="${i}">Binnennemen en op voorraad</button></div>
          <div style="border:1px solid rgba(55,182,63,.45);border-radius:12px;padding:10px 12px"><b>Tijdelijk binnen</b><p class="note" style="margin:4px 0 8px">Bv. 4-jaarlijkse keuring, onderhoud of schadeherstel. Het contract loopt door${x.bron === 'inname' ? ' en het inname-document geldt als schadedocument voor de bestuurder' : ''}.</p>
            <div class="fld" style="margin:0 0 8px"><label for="bnR${i}">Reden</label><input id="bnR${i}" list="bnRL" placeholder="bv. 4-jaarlijkse keuring"></div><button class="btn sm q" type="button" data-tijd="${i}">Contract loopt door</button></div>
        </div></div>`).join('') : '<p class="note" style="margin-top:12px">Geen wagens om te behandelen.</p>'}
      <datalist id="bnRL"><option value="4-jaarlijkse keuring"><option value="Onderhoud"><option value="Schadeherstel"><option value="Bandenwissel"><option value="Software-update"></datalist>`;
      const doe = async (x, keuze, reden) => { try { const r = await W().rpc('m2g_binnenkomst_beslis', { p_id: x.id, p_keuze: keuze, p_reden: reden || '' });
          M2G_UI.melding(keuze === 'einde' ? (r && r.wagen ? 'De wagen staat op voorraad (niet op de website) en gaat naar de BBT-voorraad.' : 'Contract gemarkeerd als beëindigd. Let op: de wagen kon niet automatisch gevonden worden in de voorraad; zet hem daar zelf op "voorraad".') + (r && r.stopNodig ? ' Registreer nog de stop in het contract voor de eindafrekening.' : '') : 'Genoteerd: het contract loopt door.', { soort: 'ok' });
          laad(); window.M2G_WERK_BADGE && window.M2G_WERK_BADGE(); } catch (e) { M2G_UI.melding(e.message || String(e), { soort: 'fout' }); } };
      C.querySelectorAll('[data-einde]').forEach(b => b.onclick = async () => { const x = L[+b.dataset.einde]; if (await M2G_UI.bevestig(`Einde contract voor ${x.wagen || 'deze wagen'} (${x.klant || ''})? De wagen gaat op voorraad, niet op de website, en ook in de BBT-voorraad.`, { titel: 'Einde contract', ok: 'Ja, binnennemen' })) doe(x, 'einde'); });
      C.querySelectorAll('[data-tijd]').forEach(b => b.onclick = () => { const x = L[+b.dataset.tijd], r = C.querySelector('#bnR' + b.dataset.tijd).value.trim(); if (r.length < 3) { M2G_UI.melding('Geef de reden (bv. 4-jaarlijkse keuring).'); return; } doe(x, 'tijdelijk', r); });
    };
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) d.remove(); });
    laad();
  }
  window.M2G_BINNEN_DLG = binnenDlg;
  /* Afstemming platform en BBT: blok [data-bbtafst="pad"] in het RentRight-venster en het dossier */
  async function afstemming(el) {
    el.dataset.geladen = '1';
    const eur = n => n == null ? '–' : '€ ' + Number(n).toLocaleString('nl-BE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const toon = (v, veld) => v == null || v === '' ? '–' : /datum/i.test(veld) ? String(v).slice(0, 10).split('-').reverse().join('/') : /bedrag/i.test(veld) ? eur(v) : esc(v);
    try {
      const r = await W().rpc('m2g_bbt_afstemming', { p_aanvraag: el.dataset.bbtafst });
      if (!r || !r.gekoppeld) { el.innerHTML = `<div class="bbtaf"><div class="bbtaf-k"><b>Platform en BBT</b><span class="bbtaf-s nok">niet gekoppeld</span></div><span class="note">Dit contract is nog niet aan een BBT-contract gekoppeld. Doe dat via Werkoverzicht › Aan te passen in BBT.</span></div>`; return; }
      const sync = r.contract.gesynct ? new Date(r.contract.gesynct).toLocaleString('nl-BE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
      el.innerHTML = `<div class="bbtaf"><div class="bbtaf-k"><b>Platform en BBT</b><span class="bbtaf-s ${r.ok ? 'ok' : 'nok'}">${r.ok ? 'komen overeen' : 'wijken af'}</span><span class="note">BBT-contract ${esc(r.contract.nummer)} · gecontroleerd ${esc(sync)}</span></div>
        <table><thead><tr><th></th><th>Platform</th><th>BBT</th><th></th></tr></thead><tbody>${r.rijen.map(x => `<tr class="${x.ok ? '' : 'nok'}"><td>${esc(x.veld)}</td><td>${toon(x.platform, x.veld)}${x.uitleg ? '<br><span class="note">' + esc(x.uitleg) + '</span>' : ''}</td><td>${toon(x.bbt, x.veld)}</td><td>${x.ok ? '✓' : '✕'}</td></tr>`).join('')}</tbody></table>
        <span class="note">Elke wijziging die BBT doorgeeft, staat met datum in het logboek van dit contract.</span></div>`;
    } catch (e) { el.innerHTML = '<span class="note">Afstemming met BBT kon niet geladen worden: ' + esc(e.message || e) + '</span>'; }
  }
  new MutationObserver(() => document.querySelectorAll('[data-bbtafst]:not([data-geladen])').forEach(afstemming)).observe(document.documentElement, { childList: true, subtree: true });
  { const c = document.createElement('style'); c.textContent = `.bbtaf{border:1px solid rgba(127,127,127,.3);border-radius:14px;padding:12px 14px;margin:12px 0;display:flex;flex-direction:column;gap:8px}
    .bbtaf-k{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}.bbtaf-s{font-size:12px;font-weight:700;border-radius:999px;padding:2px 10px}.bbtaf-s.ok{background:rgba(55,182,63,.16);color:#3fae4a}.bbtaf-s.nok{background:rgba(229,83,75,.16);color:#ef6b5b}
    .bbtaf table{width:100%;border-collapse:collapse;font-size:13.5px}.bbtaf th{text-align:left;font-weight:600;opacity:.7;padding:4px 6px}.bbtaf td{padding:5px 6px;border-top:1px solid rgba(127,127,127,.2);vertical-align:top}.bbtaf td:last-child{text-align:center;font-weight:700;color:#3fae4a}.bbtaf tr.nok td{color:#ef6b5b}.bbtaf tr.nok td:last-child{color:#ef6b5b}`; document.head.appendChild(c); }
  const KL = { rood: ['#B3261E', '#FDECEA'], oranje: ['#B26A00', '#FFF4E0'], grijs: ['#55504B', '#F1EFEC'] };

  async function dlg() {
    document.getElementById('m2gWerk')?.remove();
    const st = W().st || {}, admin = !!st.admin;
    const d = document.createElement('div'); d.id = 'm2gWerk'; d.className = 'm-dlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = '<div class="card" style="max-width:820px;width:100%;max-height:92vh;overflow:auto"><p class="note">Laden…</p></div>';
    document.body.appendChild(d);
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) d.remove(); });
    const C = d.firstElementChild; let t = { ok: true, laden: true }, P = [];
    const teken = () => {
    const nu = new Date(), dag = nu.toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'long' });
    const sync = t.bbt_sync ? new Date(t.bbt_sync).toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' }) : null;
    C.innerHTML = `<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div><h3 style="margin:0">Werkoverzicht</h3><p class="note" style="margin:2px 0 0">${esc(dag.charAt(0).toUpperCase() + dag.slice(1))}${sync ? ' · BBT bijgewerkt om ' + sync : ''}${t.twikey_aan ? '' : ' · automatische betaalverzoeken staan uit'}</p></div><button class="btn q sm" type="button" data-x="1">Sluiten</button></div>
      <h4 style="margin:16px 0 8px;font-size:13px;letter-spacing:.04em;text-transform:uppercase;color:#6b6661">Vraagt aandacht</h4>
      ${t.laden ? '<p class="note" style="margin:0">Tellen wat aandacht vraagt…</p>' : !t.ok ? '<p class="note">Het overzicht kon niet geladen worden. De onderdelen hieronder werken wel.</p>' : P.length ? `<div style="display:grid;gap:6px">${P.map((p, i) => { const k = KL[p[2]]; return `<button type="button" data-p="${i}" style="display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:1px solid ${k[1]};background:${k[1]};color:${k[0]};border-radius:12px;padding:10px 12px;font:inherit;font-size:14.5px;cursor:pointer"><b style="flex:0 0 auto;min-width:30px;text-align:center;font-size:17px">${+p[0]}</b><span style="flex:1">${esc(p[1](+p[0]).replace(/^\d+ /, ''))}</span><span aria-hidden="true">›</span></button>`; }).join('')}</div>` : '<p style="margin:0;padding:10px 12px;border-radius:12px;background:#E6F5E8;color:#1E7B2E">Niets dringends. Alles is in orde.</p>'}
      ${GROEPEN.map(([g, items]) => { const I = items.filter(x => x[4] !== 'admin' || admin); if (!I.length) return '';
        return `<h4 style="margin:18px 0 8px;font-size:13px;letter-spacing:.04em;text-transform:uppercase;color:#6b6661">${esc(g)}</h4>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px">${I.map(x => `<button type="button" data-g="${esc(g)}|${esc(x[1])}" style="display:flex;gap:10px;align-items:flex-start;text-align:left;border:1px solid #EAE7E4;background:#fff;border-radius:12px;padding:10px 12px;font:inherit;cursor:pointer;color:#110F0D"><span style="font-size:20px;line-height:1.2" aria-hidden="true">${x[0]}</span><span><b style="font-size:14.5px">${esc(x[1])}</b><br><span style="font-size:12.5px;color:#6b6661">${esc(x[2])}</span></span></button>`).join('')}</div>`; }).join('')}`;
    C.querySelectorAll('[data-p]').forEach(b => b.onclick = P[+b.dataset.p][3]);
    C.querySelectorAll('[data-g]').forEach(b => { const [g, n] = b.dataset.g.split('|'); const x = GROEPEN.find(y => y[0] === g)[1].find(y => y[1] === n); b.onclick = x[3]; });
    };
    teken();
    t = await tellen(); P = PUNTEN(t); if (document.body.contains(d)) teken();
  }
  async function badge() {
    const b = document.querySelectorAll('[data-xwerk] [data-n]'); if (!b.length) return;
    const t = await tellen(); const n = PUNTEN(t).filter(p => p[2] !== 'grijs').reduce((s, p) => s + (+p[0] || 0), 0);
    b.forEach(x => { x.textContent = n ? n : ''; x.style.display = n ? 'inline-block' : 'none'; });
  }
  window.M2G_WERK_DLG = dlg; window.M2G_WERK_BADGE = badge;
})();
