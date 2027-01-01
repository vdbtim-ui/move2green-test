/* Aanvragen: alles wat binnenkomt op één plek, met de categorie groot erboven, een rode teller
   en drie mappen: Te behandelen, Opvolging en Afgesloten (vraag Tim 1/1).
   De map per aanvraag staat apart in 'inbox/<sleutel>' (enkel de beheerder): het contract zelf verandert niet. */
(function () {
  if (window.__m2gAanv) return; window.__m2gAanv = 1;
  const W = () => window.M2G_WEB || {}, S = () => window.M2G_S || {}, X = () => window.M2G_AANV_CTX || {};
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eur = (v, d) => (X().eur ? X().eur(v, d) : '€ ' + Number(v || 0).toLocaleString('nl-BE'));
  const CAT = { kort: ['Korte termijn', '#2468B0'], rentright: ['RentRight', '#23803A'], buy2rent: ['Buy2Rent', '#A9590B'], kopen: ['Kopen', '#6C48B8'], overig: ['Andere', '#666666'] };
  const VAN = { kort: 'kort', maand: 'kort', rentright: 'rentright', renting: 'rentright', huurkoop: 'rentright', verkoop: 'kopen', kopen: 'kopen', buy2rent: 'buy2rent', huurkorting: 'buy2rent' };
  const SUB = { maand: 'per maand', renting: 'vaste prijs', huurkoop: 'met koopoptie' };
  const CONTRACT = ['getekend', 'goedgekeurd', 'actief', 'afgesloten'];
  const REDEN = { rond: 'Rond: staat in een dossier', niets: 'Niets voor nu', koud: 'Koude lead', geweigerd: 'Niet weerhouden', geannuleerd: 'Geannuleerd', ingetrokken: 'Ingetrokken', afgehandeld: 'Afgehandeld' };
  let tab = 'nieuw', cat = '', sluit = '';
  let cfg = [], cfgOp = 0, cfgBezig = false, inbox = {}, inboxAan = false;

  const mag = () => window.M2G_ROL === 'beheerder' || !!(W().st || {}).admin;
  const herteken = () => { if (location.hash.startsWith('#beheer') && S().btab === 'aanvragen' && X().render) X().render(); tekenFiche(); };

  /* ---------- gegevens: keuzes uit de configurator en de mappen ---------- */
  async function api(body) {
    const w = W(); await w.ready;
    const s = (await w.sb.auth.getSession()).data.session;
    if (!s) return null;
    const r = await fetch(w.SB + '/functions/v1/m2g-config', { method: 'POST', headers: { apikey: w.KEY, authorization: 'Bearer ' + s.access_token, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return r.ok ? r.json() : null;
  }
  async function laadCfg() {
    if (cfgBezig || !mag() || !W().sb) return;
    cfgBezig = true; cfgOp = Date.now();
    try {
      const j = await api({ actie: 'lijst' });
      if (j && Array.isArray(j.lijst) && JSON.stringify(j.lijst) !== JSON.stringify(cfg)) { cfg = j.lijst; herteken(); }
    } catch (e) { /* volgende ronde opnieuw */ } finally { cfgBezig = false; }
  }
  async function volgInbox() {
    if (inboxAan || !mag() || !window.claude) return;
    inboxAan = true;
    try {
      const db = await window.claude.use('db');
      db.collection('inbox').onSnapshot(q => { inbox = Object.fromEntries(q.docs.map(d => [d.id, d.data()])); herteken(); }, () => {});
    } catch (e) { inboxAan = false; }
  }
  const ronde = () => { if (document.hidden || !mag()) return; volgInbox(); if (Date.now() - cfgOp > 60000 && !(window.M2G_RUSTIG && window.M2G_RUSTIG(cfgOp))) laadCfg(); };
  setInterval(ronde, 3000);
  addEventListener('hashchange', () => { if (location.hash.startsWith('#beheer') && Date.now() - cfgOp > 10000) laadCfg(); });

  /* ---------- van aanvraag tot rond: de offerte bij de keuze en de stappen ---------- */
  const mailadres = v => String(v || '').trim().toLowerCase();
  const rang = o => ((o.omgezet || []).length ? 4 : o.status === 'ondertekend' ? 3 : o.status === 'verzonden' ? 2 : 1);
  function offerteVan(r, k) {
    const F = window.M2G_offertes ? window.M2G_offertes() || [] : [];
    let L = F.filter(o => o.cfgId === r.id);
    const mail = mailadres((r.klant || {}).email);
    /* offertes van vóór deze koppeling: zelfde klant, uit de Tesla-configurator, niet ouder dan de keuze */
    if (!L.length && mail) L = F.filter(o => !o.cfgId && o.bron === 'tesla' && mailadres((o.klant || {}).email) === mail && String(o.datum || '') >= String(k.op || '').slice(0, 10));
    return L.sort((x, y) => rang(y) - rang(x))[0] || null;
  }
  /* de omschrijving uit de configurator is een object: model, versie, kleur, velgen, interieur, opties, winterset, toebehoren */
  const wagenNaam = o => (typeof o === 'string' ? o : [o && o.model, o && o.versie].filter(Boolean).join(' ')) || 'Tesla';
  const wagenDetails = o => (o && typeof o === 'object' ? [o.kleur, o.velgen, o.interieur, ...(o.opties || []), o.winterset, ...(o.toebehoren || [])].filter(Boolean).join(' · ') : '');
  const dossierNaam = (f, huurt) => (f === 'kopen' ? 'Bestelbon' : f === 'buy2rent' && !huurt ? 'Buy2Rent-dossier' : 'Contract');

  /* ---------- alles wat binnenkomt, als één lijst ---------- */
  function items() {
    const L = [];
    const zet = (it, sig, standaard) => {
      const r = inbox[it.key];
      it.sig = sig;
      if (r && r.sig === sig) { it.staat = r.staat; it.reden = r.reden || ''; } else { it.staat = standaard; it.reden = ''; }
      L.push(it);
    };
    for (const a of (window.M2G_ALLE ? window.M2G_ALLE() : [])) {
      if (CONTRACT.includes(a.status)) continue;
      const k = a.klant || {}, dicht = a.status === 'geweigerd' || a.status === 'geannuleerd', verkoop = a.formule === 'verkoop';
      const bedrag = verkoop ? a.prijsIncl : a.prijs;
      const it = {
        key: 'a-' + a.uid + '-' + a.id, soort: 'a', ref: a.uid + '|' + a.id, a, cat: a.b2r ? 'buy2rent' : VAN[a.formule] || 'overig',
        extra: a.b2r ? 'huren ' + a.looptijd + ' maanden' : SUB[a.formule] || (VAN[a.formule] === 'kort' ? a.periode || '' : ''),
        naam: [k.voornaam, k.naam].filter(Boolean).join(' ') || k.bedrijf || '', bedrijf: k.bedrijf, email: k.email, tel: k.tel,
        wagen: X().ontdubbel ? X().ontdubbel(a.wagen) : a.wagen,
        prijs: bedrag ? eur(bedrag, 0) + (['maand', 'rentright', 'renting', 'huurkoop'].includes(a.formule) ? ' p/m' : '') : '',
        nr: a.nummer, op: a.aangemaakt, test: !!(window.M2G_TEST && window.M2G_TEST(a))
      };
      zet(it, a.status + '|' + (a.betaald ? 1 : 0), dicht ? 'dicht' : a.status === 'voorstel' ? 'opv' : 'nieuw');
      if (dicht) { it.staat = 'dicht'; it.reden = a.status; }
      else if (a.boeking && a.boeking.online && a.betaald && a.status !== 'voorstel') { it.staat = 'nieuw'; it.moet = 'Betaald: boeking nog bevestigen'; }
      try { const L2 = !dicht && X().klantStappen ? X().klantStappen(a) : null; if (L2 && L2.length) { it.stappen = L2.map(x => [x.n, !!x.done]); const v = L2.find(x => !x.done); it.volgende = v ? v.n : 'Rond'; } } catch (e) { /* zonder stappenbalk */ }
    }
    for (const r of cfg) {
      const ks = (r.keuzes || []).filter(k => k.status === 'ingediend');
      if (!ks.length) continue;
      const k = ks.reduce((x, y) => (String(y.op) > String(x.op) ? y : x)), f = (k.keuze && k.keuze.formule) || k.formule, kl = r.klant || {};
      const huurt = f === 'buy2rent' && k.wens === 'huren', maandelijks = huurt || ['renting', 'rentright', 'huurkoop'].includes(f);
      const it = {
        key: 'c-' + r.id, soort: 'c', r, k, cat: VAN[f] || 'overig',
        extra: f === 'buy2rent' ? (huurt ? 'huren' + (k.termijn ? ' ' + k.termijn + ' maanden' : '') : 'kopen')
          : f === 'kopen' ? '' : [SUB[f], k.looptijd ? k.looptijd + ' maanden' : '', k.km ? Number(k.km).toLocaleString('nl-BE') + ' km/jaar' : ''].filter(Boolean).join(' · '),
        naam: [kl.voornaam, kl.naam].filter(Boolean).join(' ') || kl.bedrijf || kl.email || '', bedrijf: kl.bedrijf, email: kl.email, tel: kl.tel,
        wagen: wagenNaam(k.omschrijving), details: wagenDetails(k.omschrijving), prijs: k.prijs != null ? eur(k.prijs, 0) + (maandelijks ? ' p/m' : '') + ' excl. btw' : '',
        opm: k.opmerking, nr: r.nr, op: k.op
      };
      const o = offerteVan(r, k), hc = huurt ? (window.M2G_ALLE ? window.M2G_ALLE() : []).find(a => a.cfgId === r.id && a.b2r && !['geweigerd', 'geannuleerd'].includes(a.status)) : null;
      const om = !!(o && (o.omgezet || []).length) || !!hc, getekend = !!(o && o.status === 'ondertekend'), verstuurd = !!(o && (o.status === 'verzonden' || getekend));
      const contact = (inbox[it.key] || {}).contact || null, dossier = dossierNaam(f, huurt);
      zet(it, k.op + '|' + (om ? 'rond' : getekend ? 'getekend' : verstuurd ? 'verstuurd' : 'open'), om ? 'dicht' : verstuurd && !getekend ? 'opv' : 'nieuw');
      if (om && it.staat === 'dicht' && !it.reden) it.reden = 'rond';
      if (getekend && !om) { it.staat = 'nieuw'; it.moet = 'De klant tekende: zet de offerte om'; }
      it.hc = hc; it.off = o; it.om = om; it.getekend = getekend; it.verstuurd = verstuurd; it.contact = contact; it.f = f; it.huurt = huurt;
      it.stappen = [['Binnen', true], ['Contact', !!(contact || verstuurd || om)], ['Offerte', verstuurd || om], ['Getekend', getekend || om], [dossier, om]];
      it.volgende = om ? 'Rond' : getekend ? 'Omzetten naar ' + dossier.toLowerCase() : verstuurd ? 'Wacht op de handtekening van de klant' : o ? 'Offerte afwerken en versturen' : contact ? 'Offerte maken' : 'Klant contacteren en offerte maken';
      if (f === 'buy2rent' && !huurt) {
        it.stappen = [['Aanvraag', true], ['Bellen', !!(contact || verstuurd || om)], ['Overeenkomst', getekend || om], ['10% voorschot', false], ['Huurder gevonden', false], ['Levering', false]];
        it.volgende = om ? 'Verder in het Buy2Rent-dossier' : getekend ? 'Omzetten: 10% voorschot en huurder zoeken' : verstuurd ? 'Wacht op het akkoord van de koper' : o ? 'Overeenkomst versturen' : contact ? 'Overeenkomst maken' : 'Bellen en overeenkomst maken';
      } else if (huurt) {
        const st = hc ? hc.status : '';
        it.stappen = [['Aanvraag', true], ['Bellen', !!(contact || om)], ['Huurcontract', om], ['Start huur', st === 'actief' || st === 'afgesloten']];
        it.volgende = hc ? (st === 'actief' ? 'Rond' : 'Verder in het huurcontract ' + (hc.nummer || '')) : om ? 'Verder in het Buy2Rent-dossier' : contact ? 'Huurcontract maken' : 'Bellen';
      }
      if (r.status === 'ingetrokken') { it.staat = 'dicht'; it.reden = 'ingetrokken'; it.moet = ''; }
    }
    for (const [u, V] of Object.entries(S().hkfInt || {})) for (const x of V) {
      const it = {
        key: 'i-' + u + '-' + x.id, soort: 'i', ref: u + '|' + x.id, x, cat: 'buy2rent',
        extra: (x.soort === 'koop' ? 'kopen' : 'huren') + (x.termijn ? ' ' + x.termijn + ' maanden' : ''),
        naam: x.naam, bedrijf: x.bedrijf, email: x.email, tel: x.tel, wagen: x.wagen, prijs: x.huur ? eur(x.huur) + ' p/m incl. btw' : '',
        opm: x.opmerking, op: x.aangemaakt
      };
      zet(it, x.aangemaakt + '|' + x.status, x.status === 'nieuw' ? 'nieuw' : 'dicht');
      it.contact = (inbox[it.key] || {}).contact || null;
      it.stappen = [['Binnen', true], ['Contact', !!it.contact || x.status !== 'nieuw'], [x.soort === 'koop' ? 'Koper geregistreerd' : 'Huurder geregistreerd', x.status !== 'nieuw']];
      it.volgende = x.status !== 'nieuw' ? 'Rond' : x.soort === 'koop' ? 'Koper registreren' : 'Huurder registreren';
      if (it.staat === 'dicht' && !it.reden) it.reden = 'afgehandeld';
    }
    return L.sort((p, q) => String(q.op || '').localeCompare(String(p.op || '')));
  }
  const tel = () => items().filter(i => i.staat === 'nieuw').length;

  /* ---------- Buy2Rent: pas goed als koper en huurder er allebei zijn, en geen van beide wil lang wachten ---------- */
  const b2rRegels = () => { const s = (X().hkSet && X().hkSet()) || {}; return { voorschot: +s.voorschotKoper || 10, zoek: +s.zoekDagen || 14 }; };
  const model = i => (i.k && i.k.omschrijving && i.k.omschrijving.model) || '';
  const andereKant = (it, A) => A.filter(i => i.soort === 'c' && i.cat === 'buy2rent' && i.key !== it.key && i.staat !== 'dicht' && i.huurt !== it.huurt && model(i) === model(it));
  const dagen = iso => { const d = new Date(iso || ''); return isNaN(d) ? 0 : Math.max(0, Math.floor((Date.now() - d.getTime()) / 864e5)); };
  function wachtRegel(it, A) {
    if (it.cat !== 'buy2rent' || it.staat === 'dicht') return '';
    const n = dagen(it.op), wacht = n === 0 ? 'wacht sinds vandaag' : 'wacht al ' + n + (n === 1 ? ' dag' : ' dagen');
    let kant = '';
    if (it.soort === 'c' && !it.om) {
      const L = andereKant(it, A || items()), wie = it.huurt ? 'koper' : 'huurder';
      kant = L.length ? 'mogelijke ' + wie + ': ' + L.map(x => x.naam).join(', ') : it.huurt ? 'kan starten zonder koper' : 'wacht op een huurder';
    }
    const laat = n >= (it.huurt ? 2 : 7);
    return `<div class="av-wacht${laat ? ' laat' : ''}">${[wacht, esc(kant)].filter(Boolean).join(' · ')}${laat ? ' · laat iets horen' : ''}</div>`;
  }

  /* ---------- het scherm ---------- */
  const wanneer = iso => {
    const d = new Date(iso || ''); if (!iso || isNaN(d)) return '';
    const dag = x => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels' }).format(x);
    const uur = new Intl.DateTimeFormat('nl-BE', { timeZone: 'Europe/Brussels', hour: '2-digit', minute: '2-digit' }).format(d);
    if (dag(d) === dag(new Date())) return 'vandaag ' + uur;
    if (dag(d) === dag(new Date(Date.now() - 864e5))) return 'gisteren ' + uur;
    return new Intl.DateTimeFormat('nl-BE', { timeZone: 'Europe/Brussels', day: '2-digit', month: '2-digit', year: '2-digit' }).format(d);
  };
  const statusRegel = it => {
    if (it.soort === 'c') return it.r.bron === 'buy2rent' ? 'Keuze ingediend op de website' : 'Keuze ingediend via persoonlijke link';
    if (it.soort === 'i') return 'Interesse via de website';
    const a = it.a, STAT = X().STAT || {}, uit = [STAT[a.status] || a.status];
    if (a.boeking && a.boeking.online && !a.betaald && ['aangevraagd', 'in_beoordeling'].includes(a.status)) uit.push('online boeking, nog niet betaald');
    if (a.wijziging && !a.wijziging.bevestigd) uit.push('wijziging niet bevestigd');
    if (X().docAlarm && X().docAlarm(a)) uit.push('documenten onvolledig');
    return uit.join(' · ');
  };
  const knop = (tekst, attr, soort) => `<button type="button" class="btn sm ${soort || 'q'}" ${attr}>${tekst}</button>`;
  const voornaam = it => String((it.soort === 'c' ? (it.r.klant || {}).voornaam : it.soort === 'i' ? String(it.naam || '').split(' ')[0] : (it.a.klant || {}).voornaam) || '').trim();
  function mailLink(it, herinnering) {
    if (!it.email) return '';
    const dag = 'Dag ' + (voornaam(it) || '') + ',\n\n', groet = '\n\nMet vriendelijke groeten,\nMove2Green\n0498 54 65 06';
    let onderwerp, tekst;
    if (herinnering) {
      onderwerp = 'Je offerte van Move2Green' + (it.off && it.off.nr ? ' ' + it.off.nr : '');
      tekst = dag + 'We stuurden je onze offerte' + (it.off && it.off.nr ? ' ' + it.off.nr : '') + '. Heb je ze goed ontvangen? Heb je vragen of wil je iets aanpassen, laat het gerust weten.' + groet;
    } else if (it.soort === 'c' && it.f === 'buy2rent') {
      const R = b2rRegels(), n = it.k.termijn, wagen = [it.wagen, it.details].filter(Boolean).join('\n');
      const keuze = (it.huurt ? 'Huren' + (n ? ' voor ' + n + ' maanden' : '') : 'Kopen' + (n ? ' na ' + n + ' maanden verhuur' : '')) + (it.prijs ? ' · ' + it.prijs : '');
      const verder = it.huurt ? ['We bellen je even om alles te overlopen.',
        'We maken je huurcontract klaar. Je tekent het en we spreken samen de startdatum af.'] : ['We bellen je even om alles te overlopen.',
        'Bij je akkoord betaal je ' + R.voorschot + '% voorschot. Dat krijg je volledig terug zolang er geen huurder is gevonden.',
        'Wij zoeken een huurder: zijn huur maakt jouw korting mogelijk. Is er na ' + R.zoek + ' dagen nog niemand, dan kies jij: verder wachten of je voorschot terug.',
        'Zodra er een huurder is, krijg je het chassisnummer van je wagen. De termijn start wanneer de wagen vertrekt voor verhuur.',
        'Na de verhuur kijken we de wagen na. De rest betaal je pas bij de levering.'];
      onderwerp = 'Je Buy2Rent-aanvraag bij Move2Green' + (it.nr ? ' (' + it.nr + ')' : '');
      tekst = dag + 'Bedankt voor je Buy2Rent-aanvraag. Dit koos je:\n\n' + wagen + '\n' + keuze + '\n\nZo gaat het verder:\n' + verder.map((v, i) => (i + 1) + '. ' + v).join('\n') + '\n\nWanneer bellen we je best?' + groet;
    } else {
      const wat = it.soort === 'c' ? [it.wagen, it.details, it.f === 'buy2rent' ? 'Buy2Rent: ' + (it.huurt ? 'huren' + (it.k.termijn ? ' voor ' + it.k.termijn + ' maanden' : '') : 'kopen' + (it.k.termijn ? ' na ' + it.k.termijn + ' maanden' : '')) : [CAT[it.cat][0], it.extra].filter(Boolean).join(', '), it.prijs].filter(Boolean).join('\n') : [it.wagen, it.extra, it.prijs].filter(Boolean).join('\n');
      onderwerp = 'Je aanvraag bij Move2Green' + (it.nr ? ' (' + it.nr + ')' : '');
      tekst = dag + 'Bedankt voor je aanvraag. Dit hebben we van je ontvangen:\n\n' + wat + '\n\nWe maken je offerte op. Heb je al vragen, of bel ik je liever even? Laat gerust weten wanneer het past.' + groet;
    }
    return 'mailto:' + encodeURIComponent(it.email).replace(/%40/g, '@') + '?subject=' + encodeURIComponent(onderwerp) + '&body=' + encodeURIComponent(tekst);
  }
  const link = (tekst, href, key, hoe) => `<a class="btn sm q" href="${esc(href)}" data-avcontact="${esc(key)}|${hoe}">${tekst}</a>`;
  function knoppen(it) {
    const K = [], z = (staat, reden) => `data-avzet="${esc(it.key)}|${staat}|${reden || ''}"`;
    if (it.soort === 'a') K.push(knop('Klantfiche', `data-adm="${esc(it.ref)}"`, 'p'));
    else K.push(knop('Klantfiche', `data-avfiche="${esc(it.key)}"`, 'p'));
    return K.join('') + mappen(it);
  }
  /* in welke map: opvolging of afgesloten (en terug) */
  function mappen(it) {
    const K = [], z = (staat, reden) => `data-avzet="${esc(it.key)}|${staat}|${reden || ''}"`;
    if (sluit === it.key) {
      K.push('<span class="av-vraag">Afsluiten als:</span>', knop('Niets voor nu', z('dicht', 'niets')), knop('Koude lead', z('dicht', 'koud')), knop('Annuleer', 'data-avsluit=""'));
    } else if (!it.moet) {
      if (it.staat === 'nieuw') K.push(knop('Naar opvolging', z('opv')), knop('Afsluiten', `data-avsluit="${esc(it.key)}"`));
      else if (it.staat === 'opv') K.push(knop('Afsluiten', `data-avsluit="${esc(it.key)}"`), knop('Terug naar te behandelen', z('nieuw')));
      else if (it.reden === 'niets' || it.reden === 'koud') K.push(knop('Heropenen', z('nieuw')));
    }
    return K.join('');
  }
  function stappenBalk(it) {
    const n = it.stappen.length, nu = it.stappen.findIndex(x => !x[1]);
    return `<div class="av-st" aria-hidden="true">${it.stappen.map((x, i) => `<i class="${x[1] ? 'ok' : i === nu ? 'nu' : ''}" title="${esc(x[0])}"></i>`).join('')}</div>
      <div class="av-volg">${nu < 0 ? 'Alle stappen klaar' : `Stap ${nu + 1} van ${n} · <b>${esc(it.volgende)}</b>`}${it.contact ? ` <span class="av-info">· ${it.contact.hoe === 'bel' ? 'gebeld' : 'antwoord klaargezet'} ${esc(wanneer(it.contact.op))}</span>` : ''}</div>`;
  }
  function kaart(it) {
    const [naamCat, kleur] = CAT[it.cat] || CAT.overig;
    const contact = [it.tel ? `<a href="tel:${esc(String(it.tel).replace(/[^+0-9]/g, ''))}">${esc(it.tel)}</a>` : '', it.email ? `<a href="mailto:${esc(it.email)}">${esc(it.email)}</a>` : ''].filter(Boolean).join(' · ');
    return `<article class="av-k" style="--c:${kleur}">
      <div class="av-kop"><span class="av-cat">${naamCat}</span><span class="av-tijd">${esc(wanneer(it.op))}</span></div>
      <div class="av-naam">${esc(it.naam || 'Onbekend')}${it.test ? ' <span class="m-tag warn">TEST</span>' : ''}${it.bedrijf && it.bedrijf !== it.naam ? ` <small>${esc(it.bedrijf)}</small>` : ''}</div>
      <div class="av-wagen">${esc(it.wagen || '')}</div>
      ${it.details ? `<div class="av-info">${esc(it.details)}</div>` : ''}
      <div class="av-prijs">${[esc(it.extra), esc(it.prijs)].filter(Boolean).join(' · ')}</div>
      ${it.opm ? `<div class="av-opm">“${esc(it.opm)}”</div>` : ''}
      ${contact ? `<div class="av-info">${contact}</div>` : ''}
      ${it.stappen && it.staat !== 'dicht' ? stappenBalk(it) : ''}
      ${wachtRegel(it)}
      <div class="av-info">${esc(statusRegel(it))}${it.nr ? ' · ' + esc(it.nr) : ''}${it.staat === 'dicht' && it.reden ? ' · <b>' + esc(REDEN[it.reden] || it.reden) + '</b>' : ''}</div>
      ${it.moet ? `<div class="av-moet">${esc(it.moet)}</div>` : ''}
      <div class="av-acts">${knoppen(it)}</div>
    </article>`;
  }
  function html() {
    volgInbox(); if (Date.now() - cfgOp > 15000) laadCfg();
    const A = items(), per = s => A.filter(i => i.staat === s), lijst = per(tab);
    const cats = ['kort', 'rentright', 'buy2rent', 'kopen'].concat(A.some(i => i.cat === 'overig') ? ['overig'] : []);
    const toon = cat ? lijst.filter(i => i.cat === cat) : lijst;
    const nc = (window.M2G_ALLE ? window.M2G_ALLE() : []).filter(a => CONTRACT.includes(a.status)).length;
    return `<div class="av">
      <div class="av-boven"><div class="av-tabs" role="tablist">${[['nieuw', 'Te behandelen'], ['opv', 'Opvolging'], ['dicht', 'Afgesloten']].map(([k, t]) => `<button type="button" role="tab" aria-selected="${tab === k}" class="av-tab${tab === k ? ' aan' : ''}" data-avtab="${k}">${t}<span class="av-n${k === 'nieuw' && per(k).length ? ' rood' : ''}">${per(k).length}</span></button>`).join('')}</div>
        ${mag() ? '<button type="button" class="btn q sm" data-avbeheer="1">Tesla-configurator sturen of beheren</button>' : ''}</div>
      <div class="av-cats">${[''].concat(cats).map(c => `<button type="button" class="av-chip${cat === c ? ' aan' : ''}" data-avcat="${c}" style="--c:${c ? CAT[c][1] : '#888888'}">${c ? '<i></i>' : ''}${c ? CAT[c][0] : 'Alle'} (${c ? lijst.filter(i => i.cat === c).length : lijst.length})</button>`).join('')}</div>
      ${toon.length ? `<div class="av-lijst">${toon.map(kaart).join('')}</div>` : `<p class="av-leeg">${tab === 'nieuw' ? 'Niets meer te behandelen.' : tab === 'opv' ? 'Niets in opvolging.' : 'Nog niets afgesloten.'}</p>`}
      <p class="note">Getekende contracten staan in <button type="button" class="btn q sm" data-bt="contracten">Lopende contracten (${nc})</button></p>
    </div>`;
  }

  /* ---------- klantfiche van een aanvraag: wat de klant koos en wat er nu moet gebeuren ---------- */
  let fiche = '';
  const rij = (l, v, html) => `<div class="kf-r"><span>${l}</span><span>${html != null ? html : v ? esc(v) : '<span class="kf-leeg">—</span>'}</span></div>`;
  function formuleTekst(it) {
    if (it.soort === 'i') return 'Buy2Rent: ' + it.extra;
    const k = it.k;
    if (it.f === 'buy2rent') return 'Buy2Rent: ' + (it.huurt ? 'huren' + (k.termijn ? ' voor ' + k.termijn + ' maanden' : '') : 'kopen' + (k.termijn ? ' na ' + k.termijn + ' maanden' : ''));
    return [CAT[it.cat][0], it.extra].filter(Boolean).join(': ');
  }
  function offerteKnoppen(it) {
    const K = [];
    if (it.soort === 'c') {
      if (it.hc) K.push(knop('Open het huurcontract', `data-avhc="${esc(it.hc.uid + '|' + it.hc.id)}"`, 'p'));
      else if (it.om) K.push(knop('Open de offerte', `data-avopen="${esc(it.off.id)}"`, 'p'));
      else if (it.getekend) K.push(knop('Offerte omzetten in een dossier', `data-avomzet="${esc(it.off.id)}"`, 'p'));
      else if (it.off) K.push(knop(it.verstuurd ? 'Open de offerte' : 'Offerte afwerken en versturen', `data-avopen="${esc(it.off.id)}"`, 'p'));
      else if (it.huurt) K.push(...huurKnoppen(it));
      else K.push(knop('Offerte voor deze keuze', `data-avoff="${esc(it.key)}"`, 'p'));
      if (!it.om && !it.getekend && !it.huurt) K.push(knop('Alle formules aanbieden', `data-avalle="${esc(it.key)}"`));
    } else if (it.soort === 'i') {
      const d = X().hkfD ? X().hkfD(it.x.dealId) : null, st = d && X().hkSt ? X().hkSt(d) : '';
      if (it.x.status === 'nieuw' && d && (it.x.soort === 'koop' ? st === 'aanbod' : st === 'tehuur')) K.push(knop(it.x.soort === 'koop' ? 'Koper registreren' : 'Huurder registreren', `data-hkx="neem|${esc(it.ref)}"`, 'p'));
      const H = window.M2G_B2RH, dl = H && it.x.soort !== 'koop' && it.x.status === 'nieuw' ? H.deal(it.x.dealId) : null;
      if (dl && dl.car && !dl.contract && ['aanbod', 'koper'].includes(dl.status)) K.push(knop('Huurcontract maken (nog geen koper)', `data-avzk="${esc(it.key)}"`, 'p'));
      K.push(knop('Bekijk in Buy2Rent', 'data-avb2r="1"'));
    }
    return K.join('');
  }
  /* een huurder: bij een koper die wacht, of meteen een huurcontract als er nog geen koper is */
  function huurKnoppen(it) {
    const H = window.M2G_B2RH;
    if (!H) return [knop('Naar Buy2Rent', 'data-avb2r="1"')];
    const L = H.deals(model(it));
    return L.map(d => knop('Huurder bij koper ' + esc(d.koper || d.naam) + (d.n !== +it.k.termijn ? ' (' + d.n + ' mnd)' : ''), `data-avneem="${esc(it.key)}|${esc(d.id)}"`, d.n === +it.k.termijn ? 'p' : 'q'))
      .concat(knop(L.length ? 'Apart huurcontract (zonder koper)' : 'Huurcontract maken (nog geen koper)', `data-avzk="${esc(it.key)}"`, L.length ? 'q' : 'p'));
  }
  /* de andere kant van de match: wie er al is voor dezelfde wagen */
  function andereKantHtml(it) {
    if (it.soort !== 'c' || it.cat !== 'buy2rent' || it.om) return '';
    const L = andereKant(it, items()), wie = it.huurt ? 'koper' : 'huurder';
    return `<h4>De andere kant: de ${wie}</h4>` + (L.length
      ? L.map(x => `<div class="kf-r"><span>${esc(x.naam)}</span><span>${esc([formuleTekst(x).replace('Buy2Rent: ', ''), x.prijs].filter(Boolean).join(' · '))} ${knop('Fiche', `data-avfiche="${esc(x.key)}"`)}</span></div>`).join('')
      : `<div class="kf-r"><span>${it.huurt ? 'Koper' : 'Huurder'}</span><span>nog niemand voor ${esc(model(it) || 'deze wagen')}${it.huurt ? '; niet nodig om te starten' : '; de korting kan pas met een huurder'}</span></div>`);
  }
  function ficheHtml(it) {
    const kl = it.soort === 'c' ? it.r.klant || {} : { bedrijf: it.bedrijf, email: it.email, tel: it.tel };
    const tel = it.tel ? `<a href="tel:${esc(String(it.tel).replace(/[^+0-9]/g, ''))}">${esc(it.tel)}</a>` : '<span class="kf-leeg">—</span>';
    const mail = it.email ? `<a href="mailto:${esc(it.email)}">${esc(it.email)}</a>` : '<span class="kf-leeg">—</span>';
    const snel = [it.tel ? link('Bellen', 'tel:' + String(it.tel).replace(/[^+0-9]/g, ''), it.key, 'bel') : '', it.email ? link(it.verstuurd ? 'Herinnering klaarzetten' : 'Antwoord klaarzetten', mailLink(it, it.verstuurd), it.key, 'mail') : ''].join('');
    const off = it.off ? `${it.off.nr || ''} · ${it.off.status === 'ondertekend' ? 'getekend door de klant' : it.off.status === 'verzonden' ? 'verzonden' : 'nog niet verzonden'}` : '';
    return `<div class="card av-fk">
      <div class="av-fkop"><div><h2>Klantfiche</h2><span class="av-cat" style="background:${CAT[it.cat][1]}">${CAT[it.cat][0]}</span> <span class="av-info">${it.nr ? esc(it.nr) + ' · ' : ''}${esc(wanneer(it.op))}</span></div><button type="button" class="btn q sm" data-avdicht="1">Sluiten</button></div>
      <h3 class="av-fnaam">${esc(it.naam || 'Onbekend')}${it.test ? ' <span class="m-tag warn">TEST</span>' : ''}</h3>
      <div class="av-acts">${snel}</div>
      <div class="kf">
        <h4>Wat de klant koos</h4>
        ${rij('Wagen', it.wagen)}
        ${it.details ? rij('Uitvoering', it.details) : ''}
        ${rij('Formule', formuleTekst(it))}
        ${rij('Prijs', it.prijs)}
        ${it.opm ? rij('Opmerking van de klant', it.opm) : ''}
        <h4>Klant</h4>
        ${kl.bedrijf ? rij('Bedrijf', kl.bedrijf) : ''}
        ${kl.btw ? rij('Btw-nummer', kl.btw) : ''}
        ${rij('E-mail', '', mail)}
        ${rij('Gsm', '', tel)}
        ${it.soort === 'c' ? rij('Adres', [kl.straat, [kl.postcode, kl.gemeente].filter(Boolean).join(' ')].filter(Boolean).join(', ')) : ''}
        ${andereKantHtml(it)}
        <h4>Stand van de aanvraag</h4>
      </div>
      ${it.stappen ? stappenBalk(it) : ''}
      ${wachtRegel(it)}
      <ul class="av-lst">${(it.stappen || []).map(x => `<li class="${x[1] ? 'ok' : ''}">${esc(x[0])}</li>`).join('')}</ul>
      ${off ? `<div class="av-info">Offerte ${esc(off)}</div>` : ''}
      ${it.moet ? `<div class="av-moet">${esc(it.moet)}</div>` : ''}
      <div class="av-acts av-fdoe">${offerteKnoppen(it)}</div>
      <div class="av-acts">${it.staat === 'dicht' ? '' : mappen(it)}</div>
    </div>`;
  }
  function tekenFiche() {
    let d = document.getElementById('avFiche');
    const it = fiche ? items().find(i => i.key === fiche) : null;
    if (!it) { if (d) d.remove(); return; }
    if (!d) {
      d = document.createElement('div'); d.id = 'avFiche'; d.className = 'm-dlg av-dlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Klantfiche');
      document.body.appendChild(d);
    }
    const y = d.scrollTop;
    d.innerHTML = ficheHtml(it); d.scrollTop = y;
  }
  const sluitFiche = () => { fiche = ''; sluit = ''; tekenFiche(); };
  addEventListener('hashchange', () => { if (fiche) sluitFiche(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && fiche) sluitFiche(); });

  async function bewaar(key, rec, oud) {
    try { const db = await window.claude.use('db'); await db.doc('inbox/' + key).set(rec); }
    catch (e) {
      if (oud) inbox[key] = oud; else delete inbox[key]; herteken();
      window.M2G_UI && window.M2G_UI.melding('Opslaan mislukt. Probeer opnieuw.', { soort: 'fout' });
    }
  }
  /* gebeld of antwoord klaargezet: onthouden, de map verandert niet */
  function zetContact(key, hoe) {
    const oud = inbox[key], rec = { ...(oud || {}), contact: { hoe, op: new Date().toISOString(), door: S().myName || '' } };
    inbox = { ...inbox, [key]: rec }; setTimeout(herteken, 600); bewaar(key, rec, oud);
  }
  async function zetStaat(it, staat, reden) {
    const oud = inbox[it.key], rec = { staat, reden, sig: it.sig, op: new Date().toISOString(), door: S().myName || '', ...(oud && oud.contact ? { contact: oud.contact } : {}) };
    inbox = { ...inbox, [it.key]: rec }; sluit = ''; herteken();
    await bewaar(it.key, rec, oud);
  }

  document.addEventListener('click', async e => {
    const c = e.target.closest && e.target.closest('[data-avcontact]');
    if (c) { const [key, hoe] = c.dataset.avcontact.split('|'); zetContact(key, hoe); return; } // de link zelf gaat gewoon door
    if (e.target.id === 'avFiche') { sluitFiche(); return; }
    if (e.target.closest && e.target.closest('#avFiche [data-hkx]')) { sluitFiche(); return; }
    const b = e.target.closest && e.target.closest('[data-avtab],[data-avcat],[data-avsluit],[data-avzet],[data-avfiche],[data-avdicht],[data-avoff],[data-avalle],[data-avopen],[data-avomzet],[data-avb2r],[data-avbeheer],[data-avhc],[data-avneem],[data-avzk]');
    if (!b) return;
    e.preventDefault();
    const d = b.dataset;
    if (d.avtab !== undefined) { tab = d.avtab; cat = ''; sluit = ''; herteken(); return; }
    if (d.avcat !== undefined) { cat = d.avcat; herteken(); return; }
    if (d.avsluit !== undefined) { sluit = d.avsluit; herteken(); return; }
    if (d.avbeheer) { window.M2G_TCFG && window.M2G_TCFG.lijst(); return; }
    if (d.avhc) { sluitFiche(); const [u, id] = d.avhc.split('|'); window.M2G_B2RH && window.M2G_B2RH.open(u, id); return; }
    if (d.avneem) { const [key, dealId] = d.avneem.split('|'), it = items().find(i => i.key === key); if (it && window.M2G_B2RH) { sluitFiche(); zetContact(key, 'bel'); window.M2G_B2RH.neem(dealId, it.r.klant || {}, it.k.termijn); } return; }
    if (d.avzk) {
      const it = items().find(i => i.key === d.avzk), H = window.M2G_B2RH; if (!it || !H) return;
      const dl = it.soort === 'i' ? H.deal(it.x.dealId) : null, kl = it.soort === 'c' ? it.r.klant || {} : { voornaam: String(it.naam || '').split(' ')[0], naam: String(it.naam || '').split(' ').slice(1).join(' '), bedrijf: it.bedrijf, btw: (it.x && it.x.btw) || '', email: it.email, tel: it.tel };
      sluitFiche();
      const res = await H.zonderKoper({ klant: kl, n: +(it.soort === 'c' ? it.k.termijn : it.x.termijn) || 6, huur: it.soort === 'c' ? +it.k.prijs || 0 : 0, gezien: it.soort === 'i' ? +it.x.huur || 0 : 0, model: it.soort === 'c' ? model(it) : dl && dl.model, dealId: it.soort === 'i' ? it.x.dealId : '', uid: it.soort === 'i' ? String(it.ref).split('|')[0] : '', cfgId: it.soort === 'c' ? it.r.id : '', start: it.soort === 'i' ? it.x.start : '' });
      if (res) { if (it.soort === 'i') await zetStaat(it, 'dicht', 'rond'); H.open(res.uid, res.id); }
      return;
    }
    if (d.avfiche) { fiche = d.avfiche; sluit = ''; tekenFiche(); return; }
    if (d.avdicht) { sluitFiche(); return; }
    if (d.avb2r) { sluitFiche(); const st = S(); st.btab = 'huurkorting'; if (location.hash !== '#beheer') location.hash = '#beheer'; else X().render && X().render(); return; }
    if (d.avoff || d.avalle) {
      const it = items().find(i => i.key === (d.avoff || d.avalle));
      if (it && window.M2G_TSL_OFFERTE) {
        const f = it.f, koop = f === 'kopen' || f === 'buy2rent';
        sluitFiche();
        window.M2G_TSL_OFFERTE({
          cfgId: it.r.id, klant: it.r.klant, keuze: it.k.keuze, korting: it.r.korting || 0, looptijd: koop ? 0 : it.k.looptijd, km: koop ? 0 : it.k.km,
          focus: d.avoff ? { f, wens: it.huurt ? 'huren' : 'kopen', termijn: it.k.termijn || 0 } : null
        });
      }
      return;
    }
    if (d.avopen || d.avomzet) {
      sluitFiche();
      if (window.M2G_openOfferte) window.M2G_openOfferte(d.avopen || d.avomzet);
      /* het omzetvenster van de offerte zelf (bestaande knop op de offertepagina) */
      if (d.avomzet) { let n = 0; const t = setInterval(() => { const k = document.getElementById('dOmzet'); if (k && k.offsetParent) { clearInterval(t); k.click(); } else if (++n > 30) clearInterval(t); }, 150); }
      return;
    }
    const [key, staat, reden] = d.avzet.split('|'), it = items().find(i => i.key === key);
    if (it) { const inFiche = !!b.closest('#avFiche'); if (inFiche) sluitFiche(); await zetStaat(it, staat, reden); }
  });

  const css = document.createElement('style');
  css.textContent = `
  .av-boven{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center;margin:0 0 10px}
  .av-tabs{display:flex;gap:6px;flex-wrap:wrap}
  .av .av-tab{display:inline-flex;align-items:center;gap:8px;border:1px solid var(--line);background:var(--card);color:inherit;border-radius:999px;padding:8px 14px;font:600 14px Inter,sans-serif;cursor:pointer}
  .av .av-tab.aan{border-color:var(--g);box-shadow:0 0 0 1px var(--g) inset}
  .av-n{display:inline-block;min-width:20px;height:20px;padding:0 6px;border-radius:999px;background:rgba(127,127,127,.25);font:700 11.5px/20px Inter,sans-serif;text-align:center}
  .av-n.rood{background:#D23B2F;color:#fff}
  .av-cats{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 14px}
  .av .av-chip{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);background:transparent;color:inherit;border-radius:999px;padding:5px 11px;font:600 12.5px Inter,sans-serif;cursor:pointer}
  .av-chip i{width:9px;height:9px;border-radius:50%;background:var(--c)}
  .av .av-chip.aan{border-color:var(--c);box-shadow:0 0 0 1px var(--c) inset}
  .av-lijst{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));margin:0 0 14px}
  .av-k{background:var(--card);border:1px solid var(--line);border-left:6px solid var(--c);border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:5px;min-width:0;overflow-wrap:anywhere}
  .av-kop{display:flex;justify-content:space-between;gap:8px;align-items:center}
  .av-cat{background:var(--c);color:#fff;border-radius:8px;padding:5px 11px;font:800 14px/1.2 Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase}
  .av-tijd{font-size:12px;color:var(--mut);white-space:nowrap}
  .av-naam{font-weight:700;font-size:16px}
  .av-naam small{font-weight:500;color:var(--mut);margin-left:4px}
  .av-wagen{font-size:14px}
  .av-prijs{font-weight:700;font-size:14px}
  .av-opm{font-size:13px;font-style:italic}
  .av-info{font-size:12.5px;color:var(--mut)}
  .av-info a{color:inherit}
  .av-moet{color:#E5534B;font-weight:700;font-size:13px}
  .av-st{display:flex;gap:4px;margin-top:3px}
  .av-st i{flex:1;height:6px;border-radius:3px;background:rgba(127,127,127,.28)}
  .av-st i.ok{background:#37B63F}
  .av-st i.nu{background:#FBC719}
  .av-volg{font-size:13px}
  .av-wacht{font-size:13px;font-weight:600;color:var(--mut)}
  .av-wacht.laat{color:#D9480F}
  .av-dlg{align-items:flex-start;overflow:auto;padding:16px 10px}
  .av-fk{width:min(720px,100%);margin:auto;display:flex;flex-direction:column;gap:8px}
  .av-fkop{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}
  .av-fkop h2{margin:0 0 6px;font-size:24px}
  .av-fkop .av-cat{display:inline-block;color:#fff}
  .av-fnaam{margin:4px 0 0;font-size:20px}
  .av-fk .kf h4{padding-top:14px}
  .av-lst{list-style:none;margin:2px 0;padding:0;display:flex;flex-wrap:wrap;gap:4px 14px;font-size:13px;color:var(--mut)}
  .av-lst li::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:rgba(127,127,127,.35);margin-right:6px}
  .av-lst li.ok{color:inherit}.av-lst li.ok::before{background:#37B63F}
  .av-fdoe{margin-top:8px}
  .av .av-acts a.btn{text-decoration:none}
  .av-acts{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:5px}
  .av-vraag{font-size:12.5px;font-weight:700}
  .av-leeg{padding:22px 4px;color:var(--mut)}`;
  document.head.appendChild(css);

  window.M2G_AANV = { html, tel, laad: laadCfg };
  setTimeout(herteken, 0);
})();
