/* Move2Green – testomgeving. Enkel op de testsite actief.
   Wisselen tussen klant (testaccount) en beheerder, lege velden invullen met testgegevens, zien wat er gebeurt,
   opnieuw beginnen en AI-hulp. De gegevens van de testpersoon komen uit de databank (enkel zichtbaar voor de
   beheerder en het testaccount); deze pagina bevat geen persoonsgegevens en geen geheimen. */
(function () {
  'use strict';
  const H = location.hostname;
  const AAN = (H === 'vdbtim-ui.github.io' && location.pathname.startsWith('/move2green-test/')) || H === 'localhost' || H === '127.0.0.1' || H === 'proef.lokaal';
  if (!AAN || window.M2G_TESTOMGEVING) return;
  window.M2G_TESTOMGEVING = true;

  const SB = 'https://yxqpvbtqcjikaqytugty.supabase.co', KEY = 'sb_publishable_8_k9ht3izXl8HrbF52LTqA_LwxwNGRj';
  const TKEY = 'm2g-testklant-auth';
  const qs = new URLSearchParams(location.search);
  let klant = false;
  try {
    if (qs.get('testklant') === '1') sessionStorage.setItem('m2gTestklant', '1');
    if (qs.get('testklant') === '0') sessionStorage.removeItem('m2gTestklant');
    klant = sessionStorage.getItem('m2gTestklant') === '1';
  } catch (e) { klant = qs.get('testklant') === '1'; }
  // vinkjes in het testpaneel; dezelfde stand als testklant en als beheerder (standaard aan)
  const AUTO_ID = 'm2g-testklant-auto-id', AUTO_VELD = 'm2g-testklant-auto-velden';
  const staatAan = k => { try { return localStorage.getItem(k) !== 'uit'; } catch (e) { return true; } };
  const zetAan = (k, aan) => { try { localStorage.setItem(k, aan ? 'aan' : 'uit'); } catch (e) { } };
  const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => x.toString(16).padStart(2, '0')).join('');
  const TESTFOTO = /-7e57[0-9a-f]{28}\.jpg$/; // herkenbaar als testbeeld

  // De testklant krijgt eigen instellingen in de browser, los van die van de beheerder.
  if (klant) try {
    const ls = window.localStorage, P = Storage.prototype, g = P.getItem, s = P.setItem, r = P.removeItem;
    const eigen = k => (/^m2g/i.test(k) && !/^(m2g-testklant|m2g_thema|m2gTestklant)/.test(k)) ? 'tk:' + k : k;
    P.getItem = function (k) { return g.call(this, this === ls ? eigen(String(k)) : k); };
    P.setItem = function (k, v) { return s.call(this, this === ls ? eigen(String(k)) : k, v); };
    P.removeItem = function (k) { return r.call(this, this === ls ? eigen(String(k)) : k); };
  } catch (e) { }

  // In het klant-tabblad gebruikt de hele site de aparte aanmelding van de testklant.
  const lib = window.supabase;
  const maak = lib && typeof lib.createClient === 'function' ? lib.createClient : null;
  if (maak) window.supabase = Object.assign({}, lib, {
    createClient: (url, key, opts) => {
      const o = Object.assign({}, opts || {});
      if (klant) o.auth = Object.assign({}, o.auth, { storageKey: TKEY, detectSessionInUrl: false });
      return maak(url, key, o);
    }
  });

  /* ---------- fouten onthouden (voor de hulp) ---------- */
  const fouten = [];
  const noteer = t => { t = String(t || '').replace(/[0-9a-f]{20,}/gi, '…').slice(0, 220); if (t) { fouten.push(t); if (fouten.length > 8) fouten.shift(); } };
  addEventListener('error', e => noteer((e.message || 'fout') + (e.filename ? ' (' + e.filename.split('/').pop().split('?')[0] + ':' + e.lineno + ')' : '')));
  addEventListener('unhandledrejection', e => noteer((e.reason && (e.reason.message || e.reason)) || 'onverwerkte fout'));
  const ce = console.error;
  console.error = function () { try { noteer([...arguments].map(a => (a && a.message) || a).join(' ')); } catch (x) { } return ce.apply(this, arguments); };

  /* ---------- aanmeldingen ---------- */
  let _b = null, _k = null;
  const beheer = () => _b || (_b = maak(SB, KEY, { auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false } }));
  const testk = () => _k || (_k = maak(SB, KEY, { auth: { storageKey: TKEY, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false } }));
  const sessie = async c => { try { return (await c.auth.getSession()).data.session; } catch (e) { return null; } };
  const rpc = async (c, fn, args) => { const { data, error } = await c.rpc(fn, args || {}); if (error) throw new Error(error.message); return data; };
  const functie = async (naam, sessieNu, body) => {
    const r = await fetch(SB + '/functions/v1/' + naam, { method: 'POST', headers: { apikey: KEY, authorization: 'Bearer ' + sessieNu.access_token, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.fout || j.error || 'Dat lukte niet (' + r.status + ').');
    return j;
  };

  async function meldTestklantAan() {
    if (await sessie(testk())) return 'al';
    const bs = await sessie(beheer());
    if (!bs) return 'geen-beheer';
    const j = await functie('m2g-account', bs, { actie: 'testlogin' });
    let v = await testk().auth.verifyOtp({ token_hash: j.token_hash, type: 'email' });
    if (v.error) v = await testk().auth.verifyOtp({ token_hash: j.token_hash, type: 'magiclink' });
    if (v.error) throw v.error;
    return 'nieuw';
  }

  /* ---------- gegevens ---------- */
  let INFO = null;
  // Er hoeft geen testaccount aan te staan (dat van Sara staat sinds 26/12 uit: zij is een echte klant). Dan vult de
  // beheerder met een verzonnen testpersoon; wie geen beheerder is, krijgt niets.
  const TESTPERSOON = { voornaam: 'Test', naam: 'Testklant', tel: '0400 00 00 00', straat: 'Teststraat 1', postcode: '9000', gemeente: 'Gent', land: 'België', bedrijf: 'TEST Testklant BV', btw: 'BE0000000097' };
  async function info(vers) {
    if (INFO && !vers) return INFO;
    try { INFO = await rpc(klant ? testk() : beheer(), 'm2g_test_info'); }
    catch (e) { if (!klant || !(await sessie(beheer()))) throw e; INFO = await rpc(beheer(), 'm2g_test_info'); }
    return INFO;
  }
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const plus = (dagen, werkdag) => { const d = new Date(); d.setDate(d.getDate() + dagen); if (werkdag) while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1); return iso(d); };
  const volgende = dag => { const d = new Date(); d.setDate(d.getDate() + 1); while (d.getDay() !== dag) d.setDate(d.getDate() + 1); return iso(d); };
  function profiel(soort) {
    const a = (INFO && INFO.accounts && INFO.accounts[0]) || (INFO && INFO.beheerder ? { email: 'test@move2green.be', profiel: TESTPERSOON } : null);
    if (!a) return null;
    const p = a.profiel || {}, straat = p.straat || '', m = straat.match(/^(.*?)\s+(\d+\s*[A-Za-z]?)$/);
    return Object.assign({}, p, { email: a.email, straatnaam: m ? m[1] : straat, huisnr: m ? m[2] : '', soort });
  }

  /* ---------- velden invullen (enkel lege velden) ---------- */
  const NIET = /wachtwoord|password|iban|rekening|rijksregister|\brrn\b|prijs|bedrag|waarborg|voorschot|korting|marge|inkoop|aankoop|plaat|kenteken|chassis|\bvin\b|code|\bpin\b|zoek|search|filter|opmerking|\bopm\b|notitie|reden|schade|klacht|km.?stand|kilometer|\bkm\b|batterij|\bsoc\b|nieuwsbrief|handtekening/;
  const hint = el => {
    const l = (el.labels && el.labels[0] && el.labels[0].textContent) || '';
    const om = !l && el.closest('.fld,label') ? el.closest('.fld,label').textContent : '';
    return [el.getAttribute('data-k'), el.id, el.name, el.getAttribute('autocomplete'), el.placeholder, el.getAttribute('aria-label'), (l || om).trim().slice(0, 60)].filter(Boolean).join(' | ').toLowerCase();
  };
  function waarde(h, el, p, huisnrApart) {
    const t = el.type;
    if (t === 'email' || /e-?mail/.test(h)) return p.email;
    if (t === 'tel' || /gsm|telefoon|\btel\b|mobiel/.test(h)) return p.tel;
    if (/geboorte/.test(h)) return t === 'date' ? '1990-01-01' : '01/01/1990';
    if (/rbsinds|rijbewijs sinds|behaald/.test(h)) return t === 'date' ? '2010-06-15' : '15/06/2010';
    if (/idgeldig|rbgeldig|geldig tot|vervaldatum|geldigheid/.test(h)) return t === 'date' ? plus(5 * 365) : null;
    if (/rbnr|rijbewijsnummer|rijbewijs ?nr|nummer (van )?(het )?rijbewijs/.test(h)) return 'TEST-RB-000001';
    if (/idnr|documentnummer|kaartnummer|identiteitskaart ?n(umme)?r|nummer (van )?(de )?identiteitskaart/.test(h)) return 'TEST-ID-000001';
    if (/rbcat|categorie/.test(h)) return 'B';
    if (/rbland|idland|uitgegeven in|nationaliteit|\bland\b/.test(h)) return p.land;
    if (/btw|ondernemingsnummer|\bkbo\b/.test(h)) return p.soort === 'bedrijf' ? p.btw : null;
    if (/bedrijfsnaam|firmanaam|naam van het bedrijf|\bbedrijf\b/.test(h)) return p.soort === 'bedrijf' ? p.bedrijf : null;
    if (/voornaam|given-name/.test(h)) return p.voornaam;
    if (/volledige naam|voor- en achternaam|naam en voornaam/.test(h)) return p.voornaam + ' ' + p.naam;
    if (/achternaam|familienaam|family-name|(^|[^a-z])naam([^a-z]|$)/.test(h)) return p.naam;
    if (/huisnr|huisnummer/.test(h)) return p.huisnr;
    if (/straat|adres/.test(h)) return huisnrApart ? p.straatnaam : p.straat;
    if (/postcode/.test(h)) return p.postcode;
    if (/gemeente|woonplaats|\bplaats\b|\bstad\b/.test(h)) return p.gemeente;
    if (t === 'date' && /start|ingang|vanaf/.test(h)) return plus(7, true);
    return null;
  }
  function zet(el, v) {
    const P = el.tagName === 'SELECT' ? HTMLSelectElement : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(P.prototype, 'value').set.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const zichtbaar = el => el.offsetParent !== null || (el.getClientRects && el.getClientRects().length > 0);
  function vulZichtbaar(p) {
    let n = 0;
    const lijst = [...document.querySelectorAll('input,select,textarea')].filter(el => zichtbaar(el) && !el.disabled && !el.readOnly
      && !['password', 'hidden', 'file', 'checkbox', 'radio', 'submit', 'button', 'range', 'search'].includes(el.type));
    const huisnrApart = lijst.some(el => /huisnr|huisnummer/.test(hint(el)));
    for (const el of lijst) {
      if (!el.isConnected || el.value) continue;
      const h = hint(el);
      if (!h || NIET.test(h)) continue;
      let v = waarde(h, el, p, huisnrApart);
      if (v == null || v === '') continue;
      if (el.tagName === 'SELECT') {
        const o = [...el.options].find(o => o.textContent.trim().toLowerCase() === String(v).toLowerCase() || o.value.toLowerCase() === String(v).toLowerCase());
        if (!o) continue;
        v = o.value;
      }
      zet(el, v); n++;
    }
    return n;
  }
  function testFoto(titel) {
    const c = document.createElement('canvas'); c.width = 856; c.height = 540;
    const x = c.getContext('2d');
    x.fillStyle = '#e9e9e9'; x.fillRect(0, 0, 856, 540);
    x.fillStyle = '#c62828'; x.font = 'bold 84px sans-serif'; x.fillText('TEST', 40, 130);
    x.fillStyle = '#222'; x.font = '38px sans-serif'; x.fillText(titel, 40, 220); x.fillText('Geen echt document', 40, 290);
    return new Promise(r => c.toBlob(b => r(new File([b], 'test-' + titel.replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '.jpg', { type: 'image/jpeg' })), 'image/jpeg', 0.85));
  }
  // gemerkte testbeelden van identiteitskaart en rijbewijs; een testklant kan zelf niet opladen, dus doet de beheerder dat
  let fotoProbleem = '';
  async function testFotos(k, meld) {
    let op = beheer();
    if (!(await sessie(op))) op = klant && INFO && INFO.beheerder ? testk() : null;
    if (!op) { fotoProbleem = 'Testbeelden van ID en rijbewijs niet ingeladen: meld je op dit toestel aan als beheerder.'; return 0; }
    let n = 0;
    for (const [sleutel, titel] of [['idvoor', 'identiteitskaart voorkant'], ['idachter', 'identiteitskaart achterkant'], ['rbvoor', 'rijbewijs voorkant'], ['rbachter', 'rijbewijs achterkant']]) {
      if (k[sleutel]) continue;
      meld('Testbeeld opladen: ' + titel + '…');
      const pad = 'klantdocs/aanvraag/' + new Date().toISOString().slice(0, 7) + '/' + sleutel + '-7e57' + hex(14) + '.jpg';
      const { error } = await op.storage.from('m2g-intern').upload(pad, await testFoto(titel), { contentType: 'image/jpeg', upsert: false });
      if (error) { noteer('testfoto: ' + error.message); fotoProbleem = 'Testbeeld niet opgeladen: ' + error.message; break; }
      k[sleutel] = 'intern:' + pad; n++;
    }
    return n;
  }
  // documenten na goedkeuring (lange termijn): zelfde testgegevens, Bewaren blijft jouw klik
  async function vulDocumenten(p, meld, wat) {
    const S = window.M2G_S, x = S.naDoc, a = (S.mine || []).find(y => y.id === x.id), k = x.klant;
    let n = 0; const z = (sleutel, v) => { if (!k[sleutel] && v) { k[sleutel] = v; n++; } };
    if (wat.velden && !((a && a.klant) || {}).geboorte) z('geboorte', '1990-01-01');
    if (wat.id) {
      z('idsoort', 'Identiteitskaart'); z('idnr', 'TEST-ID-000001'); z('idgeldig', plus(5 * 365)); z('idland', p.land);
      z('rbnr', 'TEST-RB-000001'); z('rbcat', 'B'); z('rbland', p.land); z('rbsinds', '2010-06-15'); z('rbgeldig', plus(5 * 365));
      n += await testFotos(k, meld);
    }
    window.M2G_RENDER && window.M2G_RENDER();
    return n;
  }
  // Is de boeking met testgegevens ingevuld? Dan wordt ze als TEST bewaard (index.html, aanvraagDoc).
  const TESTVELDEN = ['voornaam', 'naam', 'email', 'tel', 'geboorte', 'straat', 'postcode', 'bedrijf', 'btw'];
  window.M2G_TEST_DRAFT = d => {
    const k = d && d.klant; if (!k) return false;
    if (k.idnr === 'TEST-ID-000001' || k.rbnr === 'TEST-RB-000001') return true;
    if (['idvoor', 'idachter', 'rbvoor', 'rbachter'].some(v => TESTFOTO.test(k[v] || ''))) return true;
    const tv = d.testVelden || {};
    return TESTVELDEN.some(f => tv[f] && k[f] === tv[f]);
  };
  // testklant: elk scherm dat gegevens vraagt vult zichzelf, eenmaal per stap.
  // beheerder: enkel een boeking, en pas na de gegevens uit je eigen account; die aanvraag is dan een TEST.
  const gedaan = new Set();
  function zelfInvullen() {
    let bezig = false, wachtOp = null, sinds = 0;
    setInterval(async () => {
      const S = window.M2G_S;
      if (!S) return;
      const d = S.draft, wiz = d && d.klant && !d.sending && document.querySelector('#dNext,#dSend');
      if (!klant) testBalk(!!(wiz && window.M2G_TEST_DRAFT(d)));
      if (bezig) return;
      const nd = S.naDoc, doc = klant && nd && nd.klant && !nd.bezig && document.querySelector('[data-documentenpagina]');
      if (!wiz && !doc) return;
      if (wiz) { // eerst de gegevens uit het account, daarna pas de lege velden met testwaarden
        if (!klant && d.geenTest) return;
        if (!d.accKlaar) { if (wachtOp !== d) { wachtOp = d; sinds = Date.now(); } if (Date.now() - sinds < 6000) return; }
      }
      const wat = { velden: staatAan(AUTO_VELD), id: staatAan(AUTO_ID) };
      if (!wat.velden && !wat.id) return;
      const sleutel = doc ? 'doc|' + nd.id : ['w', d.testSleutel || (d.testSleutel = hex(4)), d.formule, d.periode || '', d.step, d.klant.type || ''].join('|');
      if (gedaan.has(sleutel)) return;
      bezig = true; gedaan.add(sleutel); fotoProbleem = '';
      try {
        await info();
        const p = profiel((doc ? nd : d).klant.type === 'bedrijf' ? 'bedrijf' : 'particulier');
        if (!p) return;
        const n = doc ? await vulDocumenten(p, flits, wat) : await vulAanvraag(p, flits, wat);
        const beeld = ['idvoor', 'rbvoor'].some(v => TESTFOTO.test(((doc ? nd : d).klant || {})[v] || ''));
        if (fotoProbleem) flits(fotoProbleem, true);
        else if (n) flits((!wat.velden ? 'Testbeelden van identiteitskaart en rijbewijs ingeladen.' : beeld ? 'Testgegevens ingevuld, met testbeelden van identiteitskaart en rijbewijs.' : 'Testgegevens ingevuld.')
          + (!klant && window.M2G_TEST_DRAFT(d) ? ' Deze aanvraag wordt als TEST bewaard.' : ''));
      } catch (e) { noteer(e.message || e); }
      finally { bezig = false; }
    }, 900);
  }
  // beheerder: zichtbare melding zolang de boeking testgegevens bevat, met een knop om ze weg te halen
  let BALK = null;
  function testBalk(aan) {
    if (!ROOT) return;
    if (!aan) { if (BALK) { BALK.remove(); BALK = null; } return; }
    if (BALK) return;
    BALK = el('div', { class: 'balk', role: 'status' }, [el('span', { tekst: 'TEST-aanvraag' }), el('button', { tekst: 'Toch echt', on: { click: tochEcht } })]);
    ROOT.append(BALK);
  }
  function tochEcht() {
    const S = window.M2G_S, d = S && S.draft; if (!d || !d.klant) return;
    const k = d.klant, tv = d.testVelden || {};
    for (const [f, v] of Object.entries(tv)) if (k[f] === v) delete k[f];
    delete d.testVelden; d.geenTest = true;
    testBalk(false);
    haalTestIdWeg();
    flits('Testgegevens verwijderd. Dit is nu een echte aanvraag.');
  }
  // de aanvraag van de klant: alle stappen in één keer, enkel wat nog leeg is (voorwaarden aanvinken blijft jouw klik)
  async function vulAanvraag(p, meld, wat) {
    const S = window.M2G_S, d = S && S.draft;
    if (!d || !d.klant || !document.querySelector('#dNext,#dSend')) return null;
    const k = d.klant, tv = d.testVelden || (d.testVelden = {}); let n = 0;
    const z = (sleutel, v) => { if (!k[sleutel] && v) { k[sleutel] = v; tv[sleutel] = v; n++; } };
    if (wat.velden) {
      k.type = p.soort;
      z('voornaam', p.voornaam); z('naam', p.naam); z('email', p.email); z('tel', p.tel); z('geboorte', '1990-01-01');
      z('straat', p.straat); z('postcode', p.postcode); z('gemeente', p.gemeente); z('land', p.land);
      if (p.soort === 'bedrijf') { z('bedrijf', p.bedrijf); z('btw', p.btw); }
    }
    const metId = wat.id && d.formule !== 'verkoop';
    if (metId) {
      z('idsoort', 'Identiteitskaart'); z('idnr', 'TEST-ID-000001'); z('idgeldig', plus(5 * 365)); z('idland', p.land);
      z('rbnr', 'TEST-RB-000001'); z('rbcat', 'B'); z('rbland', p.land); z('rbsinds', '2010-06-15'); z('rbgeldig', plus(5 * 365));
    }
    const per = String(d.periode || '');
    if (wat.velden) z('start', /weekend/i.test(per) ? volgende(5) : d.formule === 'kort' ? volgende(1) : plus(7, true));
    if (metId) n += await testFotos(k, meld);
    window.M2G_RENDER && window.M2G_RENDER();
    await new Promise(r => setTimeout(r, 350));
    const uur = document.getElementById('k_uur');
    if (wat.velden && uur && !uur.value) { // een vrij uur, geen dat al geboekt is
      const o = [...uur.options].find(o => o.value && !o.disabled && !(window.uurBezet && window.uurBezet(k.start, o.value)));
      if (o) { zet(uur, o.value); tv.uur = o.value; n++; } }
    window.boekBewaar && window.boekBewaar();
    return n;
  }
  // inname door de klant: testfoto's in elk leeg vak
  async function vulInname(meld) {
    const vakken = () => [...document.querySelectorAll('#slots [data-s]')];
    if (!vakken().length) return null;
    let n = 0;
    for (const s of vakken().map(v => v.dataset.s)) {
      const vak = document.querySelector('#slots [data-s="' + s + '"]');
      if (!vak || vak.querySelector('.th img')) continue;
      const inp = vak.querySelector('input[type=file]');
      if (!inp) continue;
      meld('Testfoto ' + (n + 1) + '…');
      const dt = new DataTransfer(); dt.items.add(await testFoto(s.replace(/_/g, ' ')));
      inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
      n++;
      for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 250)); if (document.querySelector('#slots [data-s="' + s + '"] .th img')) break; }
    }
    return n;
  }
  async function vul(soort, meld) {
    await info();
    const p = profiel(soort);
    if (!p) { meld('Er is nog geen testaccount ingesteld.'); return; }
    let n = 0; fotoProbleem = '';
    const S = window.M2G_S, doc = S && S.naDoc && S.naDoc.klant && document.querySelector('[data-documentenpagina]');
    const a = doc ? await vulDocumenten(p, meld, { velden: true, id: staatAan(AUTO_ID) }) : await vulAanvraag(p, meld, { velden: true, id: staatAan(AUTO_ID) });
    if (a != null) n += a;
    if (klant && /inname\.html$/.test(location.pathname)) { const i = await vulInname(meld); if (i != null) n += i; }
    if (a == null) { n += vulZichtbaar(p); await new Promise(r => setTimeout(r, 300)); n += vulZichtbaar(p); }
    if (fotoProbleem) { meld(fotoProbleem, true); return; }
    meld(n ? n + ' lege velden ingevuld met testgegevens. Controleer en bevestig zelf.' : 'Geen lege velden gevonden om in te vullen op dit scherm.');
  }

  function haalTestIdWeg() {
    const S = window.M2G_S; if (!S) return;
    for (const k of [S.draft && S.draft.klant, S.naDoc && S.naDoc.klant]) {
      if (!k) continue;
      for (const v of ['idvoor', 'idachter', 'rbvoor', 'rbachter']) if (TESTFOTO.test(k[v] || '')) delete k[v];
      if (k.idnr === 'TEST-ID-000001') for (const v of ['idsoort', 'idnr', 'idgeldig', 'idland']) delete k[v];
      if (k.rbnr === 'TEST-RB-000001') for (const v of ['rbnr', 'rbcat', 'rbland', 'rbsinds', 'rbgeldig']) delete k[v];
    }
    window.boekBewaar && window.boekBewaar();
    window.M2G_RENDER && window.M2G_RENDER();
  }
  function vinkGewijzigd(sleutel, aan) {
    zetAan(sleutel, aan);
    if (aan) { gedaan.clear(); const d = window.M2G_S && window.M2G_S.draft; if (d) delete d.geenTest; }
    else if (sleutel === AUTO_ID) haalTestIdWeg();
  }

  /* ---------- wat staat er op het scherm (voor de hulp) ---------- */
  function scherm() {
    const t = sel => [...document.querySelectorAll(sel)].filter(zichtbaar).map(e => e.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
    return {
      pagina: location.pathname.split('/').pop() + location.hash.replace(/[0-9a-f]{16,}/gi, '…').replace(/t=[^&]+/, 't=…').slice(0, 60),
      titels: t('h1,h2,h3').slice(0, 6).map(x => x.slice(0, 80)),
      meldingen: t('[role=alert],#m2gToast,div.msg,.m-errtxt,.m-tag.bad').slice(0, 6).map(x => x.slice(0, 160)),
      knoppen: t('button.btn.p,button.btn').slice(0, 14).map(x => x.slice(0, 40)),
      legeVelden: [...document.querySelectorAll('input,select,textarea')].filter(e => zichtbaar(e) && !e.value && e.labels && e.labels[0] && /\*\s*$/.test(e.labels[0].textContent.trim()))
        .slice(0, 12).map(e => e.labels[0].textContent.replace(/\s+/g, ' ').trim().slice(0, 50))
    };
  }

  /* ---------- het paneel ---------- */
  const el = (tag, attrs, kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) { if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn); else if (k === 'tekst') e.textContent = v; else e.setAttribute(k, v); }
    for (const c of [].concat(kids || [])) if (c != null) e.append(c);
    return e;
  };
  const CSS = `
  :host{all:initial}
  *{box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
  .pil{position:fixed;left:10px;bottom:calc(150px + env(safe-area-inset-bottom));z-index:2147483000;display:flex;align-items:center;gap:7px;height:38px;padding:0 13px;border-radius:999px;border:1px solid #3a3a3d;background:#161616;color:#f4f4f4;font-size:13px;font-weight:600;cursor:pointer;box-shadow:0 6px 22px rgba(0,0,0,.35)}
  .stip{width:9px;height:9px;border-radius:50%;background:#FBC719}
  .klant .stip{background:#4cc15a}
  .streep{position:fixed;left:0;right:0;top:0;height:3px;background:#4cc15a;z-index:2147483000;pointer-events:none}
  .lade{position:fixed;left:0;top:0;bottom:0;width:min(400px,100vw);z-index:2147483001;background:#121212;color:#ececec;border-right:1px solid #2c2c2e;display:flex;flex-direction:column;box-shadow:0 0 40px rgba(0,0,0,.45)}
  .kop{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:calc(12px + env(safe-area-inset-top)) 16px 10px;border-bottom:1px solid #262628}
  .kop b{font-size:15px}.kop small{display:block;color:#9a9a9e;font-size:12px;margin-top:2px}
  .inhoud{overflow-y:auto;padding:12px 16px calc(24px + env(safe-area-inset-bottom));-webkit-overflow-scrolling:touch}
  h4{margin:18px 0 8px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#8d8d92;font-weight:700}
  h4:first-child{margin-top:4px}
  .rij{display:flex;flex-wrap:wrap;gap:8px}
  button{font-size:13px;font-weight:600;min-height:38px;padding:0 13px;border-radius:10px;border:1px solid #3a3a3d;background:#1d1d1f;color:#f0f0f0;cursor:pointer}
  button.p{background:#2f8a3a;border-color:#2f8a3a;color:#fff}
  button.g{border-color:#6b2a2a;color:#ff9d94;background:transparent}
  button[disabled]{opacity:.55;cursor:default}
  button.aan{outline:2px solid #4cc15a;outline-offset:1px}
  button.x{min-height:34px;width:34px;padding:0;font-size:18px;line-height:1}
  .vak{border:1px solid #2a2a2c;border-radius:12px;padding:10px 12px;margin:0 0 8px;background:#18181a;font-size:13px;line-height:1.45}
  .stil{color:#9a9a9e;font-size:12px;line-height:1.45}
  .tijd{color:#8d8d92;font-size:11px;white-space:nowrap}
  .lijn{display:flex;gap:8px;align-items:flex-start;justify-content:space-between;padding:8px 0;border-bottom:1px solid #232325;font-size:12.5px;line-height:1.4}
  .lijn button{min-height:30px;padding:0 10px;font-size:12px;flex:none}
  .vink{display:flex;align-items:center;gap:10px;min-height:38px;font-size:13.5px;font-weight:600;cursor:pointer}
  .vink input{width:20px;height:20px;margin:0;accent-color:#2f8a3a;flex:none}
  select{min-height:40px;border-radius:10px;border:1px solid #3a3a3d;background:#0d0d0e;color:#f2f2f2;padding:0 10px;font-size:14px;flex:1;min-width:190px}
  textarea{width:100%;min-height:74px;border-radius:10px;border:1px solid #3a3a3d;background:#0d0d0e;color:#f2f2f2;padding:9px 10px;font-size:14px;resize:vertical}
  details{margin:0}summary{cursor:pointer;font-size:13px;font-weight:600;padding:6px 0}
  ol{margin:6px 0 0;padding-left:18px;font-size:12.5px;line-height:1.55;color:#d4d4d6}
  .status{font-size:12.5px;color:#cfe8d2;margin:8px 0 0;min-height:1em;white-space:pre-wrap}
  .flits{position:fixed;left:10px;right:10px;bottom:calc(130px + env(safe-area-inset-bottom));max-width:420px;z-index:2147483002;background:#161616;color:#e9f5ea;border:1px solid #3a3a3d;border-radius:12px;padding:10px 12px;font-size:13px;line-height:1.4;box-shadow:0 8px 30px rgba(0,0,0,.35)}
  .flits.fout{color:#ff9d94}
  .balk{position:fixed;left:98px;bottom:calc(150px + env(safe-area-inset-bottom));z-index:2147482999;display:flex;align-items:center;gap:9px;height:38px;padding:0 4px 0 12px;border-radius:999px;border:1px solid #FBC719;background:#161616;color:#FBC719;font-size:13px;font-weight:700;box-shadow:0 6px 22px rgba(0,0,0,.35)}
  .balk button{min-height:30px;height:30px;border-radius:999px;font-size:12px;padding:0 11px}
  .fout{color:#ff9d94}
  `;
  let ROOT = null, LADE = null, PIL = null;
  const open = (url, naam) => { const w = window.open(url, naam); if (!w) location.href = url; };
  const naarKlant = hash => open('index.html?testklant=1' + (hash || '#klantzone'), 'm2gklant');
  const naarBeheer = tab => open('index.html?testklant=0' + (tab ? '&testtab=' + tab : '') + '#beheer', 'm2gbeheer');

  /* het testaccount een andere rol geven (enkel de beheerder) en het in die rol openen */
  const ROLLEN = [['klant', 'Klant particulier'], ['bedrijf_beheerder', 'Bedrijf: beheerder'], ['bedrijf_wagenpark', 'Bedrijf: wagenparkbeheerder'],
    ['bedrijf_facturatie', 'Bedrijf: facturatie'], ['bedrijf_bestuurder', 'Bedrijf: bestuurder'], ['administratie', 'Administratie'], ['sales', 'Verkoop'],
    ['aftersales', 'Aftersales'], ['werkplaats', 'Werkplaats'], ['werkplaatsreceptie', 'Werkplaatsreceptie'], ['extern', 'Aflever en inname (hulp)']];
  const rolDoel = r => r === 'extern' ? 'aflever.html?testklant=1&t=' + Date.now()
    : 'index.html?testklant=1&t=' + Date.now() + (r === 'klant' || r.startsWith('bedrijf') ? '#klantzone' : '#beheer');
  async function alsRol(r, status) {
    const w = window.open('', 'm2gklant'); // meteen openen, anders blokkeert de browser het venster
    try {
      await rpc(beheer(), 'm2g_test_rol', { p_rol: r });
      if (w) w.location.href = new URL(rolDoel(r), location.href).href; else location.href = rolDoel(r);
    } catch (e) { if (w && w !== window) w.close(); meldIn(status, e.message || String(e), true); }
  }
  const FORMULE = { kort: 'korte termijn', maand: 'per maand', rentright: 'RentRight', renting: 'renting', huurkoop: 'huurkoop', verkoop: 'verkoop' };

  function volgendeStap(a) {
    if (!a) return ['Start als klant: kies een wagen en doe een aanvraag.', 'Naar het aanbod', () => naarKlant('#aanbod')];
    const s = a.status || '';
    if (s === 'aangevraagd') return ['Keur de aanvraag goed in Beheer, tabblad Aanvragen.', 'Naar Beheer', () => naarBeheer('aanvragen')];
    if (s === 'goedgekeurd' && !a.geleverd) return ['Teken en betaal als klant via de knoppen in de mails hieronder. Daarna in Beheer afleveren.', 'Naar de klantzone', () => naarKlant('#klantzone')];
    if (s === 'getekend' && !a.geleverd) return ['Lever de wagen af met Aflever & inname.', 'Aflever & inname', () => open('aflever.html?testklant=0', 'm2gbeheer')];
    if ((s === 'actief' || s === 'lopend' || a.geleverd) && (a.formule === 'kort' || a.formule === 'maand')) return ['Test de verlenging met “Verlengmail nu” hieronder, of laat de klant de wagen inleveren.', 'Naar de klantzone', () => naarKlant('#klantzone')];
    if (s === 'actief' || s === 'lopend') return ['Lopend contract: bekijk documenten en facturen in de klantzone.', 'Naar de klantzone', () => naarKlant('#klantzone')];
    return ['Dit contract heeft status “' + s + '”. Start gerust een nieuwe aanvraag.', 'Naar het aanbod', () => naarKlant('#aanbod')];
  }

  const PROCES = [
    'Account: de klant registreert zich zelf, of wij nodigen uit (Beheer, “Klant uitnodigen”).',
    'Aanvraag (klant): aanbod, wagen, formule, gegevens en documenten.',
    'Goedkeuren (beheer, Aanvragen): de klant krijgt een mail.',
    'Ondertekenen (klant): knop in de mail.',
    'Betalen (klant): betaallink, CCV of PayPal in testmodus. Opvolgen in Beheer bij Betalingen.',
    'Afleveren (beheer, Aflever & inname): de klant bevestigt binnen 3 of 12 uur.',
    'Korte of maandhuur: 7 dagen voor het einde mail “verlengen of inleveren” (hier: Verlengmail nu).',
    'Inname (klant) met foto’s, daarna controle en vrijgave (beheer).'
  ];

  function meldIn(box, t, fout) { box.textContent = t || ''; box.classList.toggle('fout', !!fout); }
  let BT = 0;
  async function kopieer(t, knop) {
    let ok = false;
    try { await navigator.clipboard.writeText(t); ok = true; } catch (e) {
      const a = el('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0';
      document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch (x) { } a.remove();
    }
    knop.textContent = ok ? 'Gekopieerd' : 'Niet gelukt'; setTimeout(() => { knop.textContent = 'Kopieer'; }, 1500);
  }
  function flits(t, fout) {
    let f = ROOT.querySelector('.flits');
    if (!f) { f = el('div', { class: 'flits', role: 'status' }); ROOT.append(f); }
    f.textContent = t; f.classList.toggle('fout', !!fout); clearTimeout(BT); BT = setTimeout(() => f.remove(), 6000);
  }
  // op een gsm sluit het paneel zodat je ziet wat er ingevuld werd
  async function invullen(soort, status, knop) {
    knop.disabled = true;
    const smal = window.innerWidth < 720;
    if (smal) sluit();
    const meld = (t, fout) => { if (smal) flits(t, fout); else meldIn(status, t, fout); };
    try { await vul(soort, meld); } catch (e) { meld(e.message || String(e), true); }
    knop.disabled = false;
  }

  async function teken() {
    const b = LADE.querySelector('.inhoud');
    b.replaceChildren(el('p', { class: 'stil', tekst: 'Gegevens ophalen…' }));
    let I = null, fout = '';
    try { I = await info(true); } catch (e) { fout = e.message || String(e); }
    b.replaceChildren();
    const status = el('p', { class: 'status', role: 'status' });
    b.append(el('h4', { tekst: 'Kijken als' }), el('div', { class: 'rij' }, [
      el('button', { class: klant ? 'aan' : '', tekst: 'Klant', on: { click: () => { if (!klant) naarKlant('#klantzone'); } } }),
      el('button', { class: klant ? '' : 'aan', tekst: 'Beheerder', on: { click: () => { if (klant) naarBeheer(); } } }),
      el('button', { tekst: 'Website', on: { click: () => { if (/(\/|index\.html)$/.test(location.pathname)) { location.hash = 'aanbod'; sluit(); } else location.href = 'index.html#aanbod'; } } })
    ]));
    const vink = (sleutel, tekst) => {
      const c = el('input', { type: 'checkbox' }); c.checked = staatAan(sleutel);
      c.addEventListener('change', () => vinkGewijzigd(sleutel, c.checked));
      return el('label', { class: 'vink' }, [c, el('span', { tekst: tekst })]);
    };
    b.append(el('h4', { tekst: 'Vanzelf invullen' }), vink(AUTO_ID, 'ID en rijbewijs inladen (testbeelden)'), vink(AUTO_VELD, 'Gegevens invullen (naam, adres, datum)'),
      el('p', { class: 'stil', tekst: (klant ? 'Gebeurt vanzelf tijdens het boeken.' : 'Werkt ook als je zelf boekt; die aanvraag wordt dan als TEST bewaard.') + ' Voorwaarden en handtekening blijven jouw klik.' }));
    // een vast voorbeeldnummer (het bekende Belgische voorbeeld-IBAN) om formulieren te testen
    const pr = I ? profiel('particulier') : null, houder = (pr && [pr.voornaam, pr.naam].filter(Boolean).join(' ')) || 'Jan Testklant', IBAN = 'BE68 5390 0754 7034';
    const regel = (kop, toon, waard) => el('div', { class: 'lijn' }, [el('div', {}, [el('div', { class: 'tijd', tekst: kop }), el('div', { tekst: toon })]), el('button', { tekst: 'Kopieer', on: { click: ev => kopieer(waard || toon, ev.target) } })]);
    b.append(el('h4', { tekst: 'Testrekening' }), el('div', { class: 'vak' }, [regel('Naam rekeninghouder', houder), regel('Rekeningnummer (IBAN)', IBAN, IBAN.replace(/ /g, '')),
      el('div', { class: 'stil', style: 'margin-top:6px', tekst: 'Voorbeeldnummer om formulieren te testen, niet om geld op te storten.' })]));
    const keuze = el('select', { 'aria-label': 'Rol van het testaccount' }, ROLLEN.map(([k, n]) => el('option', { value: k, tekst: n })));
    try { const v = sessionStorage.getItem('m2gTestRol'); if (v) keuze.value = v; } catch (e) { }
    let nu = '';
    if (klant) try { const ik = await rpc(testk(), 'm2g_ik'); nu = ik && ik.medewerker && ik.medewerker.status === 'actief' ? 'Sara is nu medewerker: ' + ik.medewerker.groepNaam + '.' : 'Sara is nu klant.'; } catch (e) { }
    b.append(el('h4', { tekst: 'Sara in een andere rol' }), el('div', { class: 'rij' }, [keuze,
      el('button', { class: 'p', tekst: 'Openen', on: { click: () => { try { sessionStorage.setItem('m2gTestRol', keuze.value); } catch (e) { } alsRol(keuze.value, status); } } })
    ]), el('p', { class: 'stil', tekst: (nu ? nu + ' ' : '') + 'Een medewerkersrol toont echte gegevens en vervalt om middernacht. Identiteitskaarten blijven verborgen.' }));
    if (!I) {
      b.append(el('p', { class: 'vak', tekst: klant ? 'De testklant is nog niet aangemeld. Meld je op dit toestel eerst aan als beheerder en open de testklant opnieuw.' : 'Het testpaneel kan de gegevens niet lezen' + (fout ? ': ' + fout : '.') }));
    }
    const a = I && I.aanvragen && I.aanvragen[0];
    if (I) {
      const [tekst, knop, doe] = volgendeStap(a);
      b.append(el('h4', { tekst: 'Volgende stap' }), el('div', { class: 'vak' }, [el('div', { tekst: tekst }), el('div', { class: 'rij', style: 'margin-top:8px' }, el('button', { class: 'p', tekst: knop, on: { click: doe } }))]));
    }
    b.append(el('h4', { tekst: 'Testgegevens' }), el('div', { class: 'rij' }, [
      el('button', { tekst: 'Invullen als particulier', on: { click: ev => invullen('particulier', status, ev.target) } }),
      el('button', { tekst: 'Invullen als bedrijf', on: { click: ev => invullen('bedrijf', status, ev.target) } })
    ]), el('p', { class: 'stil', tekst: 'Enkel lege velden op dit scherm. Prijzen, nummerplaat, wachtwoorden, akkoordvakjes en handtekeningen vult het nooit in.' }), status);
    if (I && I.aanvragen.length) {
      b.append(el('h4', { tekst: 'Testcontracten' }));
      for (const x of I.aanvragen.slice(0, 4)) {
        const knoppen = [el('button', { tekst: 'Klant', on: { click: () => naarKlant('#klantzone') } }), el('button', { tekst: 'Beheer', on: { click: () => naarBeheer('aanvragen') } })];
        if (x.formule === 'kort' || x.formule === 'maand') knoppen.push(el('button', { tekst: 'Verlengmail nu', on: { click: async ev => {
          ev.target.disabled = true;
          try {
            const r = await rpc(beheer(), 'm2g_test_verlengmail', { p_aanvraag: 'dossiers/' + x.uid + '/aanvragen/' + x.id });
            if (!r.ok) meldIn(status, r.fout, true); else { meldIn(status, 'Verlengmail verstuurd (naar info@, met [TEST]).'); open(r.link, 'm2gklant'); }
          } catch (e) { meldIn(status, e.message, true); }
          ev.target.disabled = false;
        } } }));
        b.append(el('div', { class: 'vak' }, [el('div', { tekst: [x.nummer, x.wagen, FORMULE[x.formule] || x.formule].filter(Boolean).join(' · ') }),
          el('div', { class: 'stil', tekst: 'Status: ' + (x.status || '-') + (x.geleverd ? ' · geleverd' : '') + (x.betaald ? ' · betaald' : '') + (x.bedrijf ? ' · bedrijf' : '') }),
          el('div', { class: 'rij', style: 'margin-top:8px' }, knoppen)]));
      }
    }
    if (I) {
      b.append(el('h4', { tekst: 'Wat gebeurde er' }));
      if (!I.gebeurd.length) b.append(el('p', { class: 'stil', tekst: 'Nog niets. Elke mail, elk document en elke betaling van het testaccount verschijnt hier.' }));
      for (const g of I.gebeurd.slice(0, 25)) {
        const d = new Date(g.t), tijd = isNaN(d) ? '' : d.toLocaleString('nl-BE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        const k = (g.knoppen || []).find(k => k && k.url);
        b.append(el('div', { class: 'lijn' }, [el('div', {}, [el('div', { class: 'tijd', tekst: tijd + ' · ' + g.soort }), el('div', { tekst: g.x || '' }), g.door ? el('div', { class: 'stil', tekst: g.door }) : null]),
          k ? el('button', { tekst: k.t || 'Openen', on: { click: () => open(k.url, /testklant=1/.test(k.url) ? 'm2gklant' : 'm2gbeheer') } }) : null]));
      }
      b.append(el('div', { class: 'rij', style: 'margin-top:8px' }, el('button', { tekst: 'Vernieuwen', on: { click: teken } })));
    }
    b.append(el('h4', { tekst: 'Betalen in testmodus' }), el('p', { class: 'stil', tekst: 'Testbetalingen gaan via CCV-test of PayPal-sandbox, nooit echt geld. CCV-testkaart: Bancontact 6703 2222 2222 2222 7 of Visa 4242 4242 4242 4242, vervaldatum in de toekomst, eender welke CVV. PayPal: meld je aan met je sandbox Personal-account.' }));
    b.append(el('details', {}, [el('summary', { tekst: 'Alle stappen: wat gebeurt waar' }), el('ol', {}, PROCES.map(t => el('li', { tekst: t })))]));
    // hulp en problemen melden
    const vraag = el('textarea', { placeholder: 'Waar loop je vast? Bv. “ik kan niet ondertekenen”' });
    const antwoord = el('div', { class: 'status', role: 'status' });
    b.append(el('h4', { tekst: 'Hulp' }), vraag, el('div', { class: 'rij', style: 'margin-top:8px' }, [
      el('button', { class: 'p', tekst: 'Vraag het', on: { click: async ev => {
        const q = vraag.value.trim(); if (!q) { meldIn(antwoord, 'Typ eerst je vraag.', true); return; }
        const bs = await sessie(beheer()); if (!bs) { meldIn(antwoord, 'Meld je eerst aan als beheerder op dit toestel.', true); return; }
        ev.target.disabled = true; meldIn(antwoord, 'Even nadenken…');
        try {
          const s = scherm();
          const prompt = 'Je bent de testbegeleider van het platform van Move2Green (elektrische wagens huren, leasen en kopen). De eigenaar test nu de processen in de testomgeving.\n'
            + 'Zo werkt het: ' + PROCES.join(' ') + ' Testmails komen op info@move2green.be met [TEST]. Testgegevens gaan niet naar de boekhouding (BBT) en veranderen geen echte wagens.\n'
            + 'Vanzelf invullen: in de testomgeving vult het platform identiteitskaart, rijbewijs (met testbeelden) en gegevens zelf in. In dit testpaneel staan daarvoor de vinkjes “ID en rijbewijs inladen” en “Gegevens invullen” en de knoppen “Invullen als particulier” en “Invullen als bedrijf” (enkel lege velden op dit scherm). Voorwaarden en handtekening klikt hij zelf aan.\n'
            + 'Hij kijkt nu als: ' + (klant ? 'klant (testaccount)' : 'beheerder') + '.\nScherm: ' + JSON.stringify(s) + '\nTechnische fouten: ' + JSON.stringify(fouten.slice(-5))
            + '\nLaatste testcontract: ' + JSON.stringify(a ? { formule: a.formule, status: a.status, geleverd: a.geleverd, betaald: a.betaald } : null)
            + '\nRecent gebeurd: ' + JSON.stringify((I && I.gebeurd || []).slice(0, 8).map(g => g.soort + ': ' + g.x + ' (' + (g.door || '') + ')'))
            + '\nVraag: ' + q.slice(0, 1500)
            + '\nAntwoord in het Nederlands, kort en concreet, als korte stappen. Verzin geen knoppen of functies. Lijkt het een fout in het platform, zeg dat dan eerlijk en raad “Meld probleem” aan. Geef JSON {"antwoord": "..."}.';
          let r = await functie('m2g-ai', bs, { prompt: prompt.slice(0, 11500), tier: 'default', max_tokens: 1600 });
          if (!(r.json && r.json.antwoord)) r = await functie('m2g-ai', bs, { prompt: prompt.slice(0, 11400) + '\nAntwoord in hoogstens vier korte zinnen.', tier: 'default', max_tokens: 2400 });
          meldIn(antwoord, (r.json && r.json.antwoord) || 'De hulp gaf geen bruikbaar antwoord. Tik op “Meld probleem”, dan wordt je vraag met dit scherm bewaard.');
        } catch (e) { meldIn(antwoord, 'De hulp is even niet bereikbaar: ' + e.message, true); }
        ev.target.disabled = false;
        // bij een vraag over ID, rijbewijs of lege velden: meteen zelf laten invullen
        if (/\bid\b|identiteit|rijbewijs|paspoort|invul|ingevuld|gegevens/i.test(q)) {
          const oud = antwoord.parentNode.querySelector('.nuinvullen'); if (oud) oud.remove();
          const soort = (window.M2G_S && window.M2G_S.draft && window.M2G_S.draft.klant && window.M2G_S.draft.klant.type) === 'bedrijf' ? 'bedrijf' : 'particulier';
          antwoord.after(el('div', { class: 'rij nuinvullen', style: 'margin-top:8px' }, el('button', { class: 'p', tekst: 'Vul dit scherm nu in', on: { click: e2 => invullen(soort, antwoord, e2.target) } })));
        }
      } } }),
      el('button', { tekst: 'Meld probleem', on: { click: async ev => {
        const q = vraag.value.trim(); if (!q) { meldIn(antwoord, 'Schrijf eerst wat er misliep.', true); return; }
        ev.target.disabled = true;
        try {
          const id = 't' + Date.now().toString(36);
          await rpc(beheer(), 'm2g_put', { p_path: 'testmeldingen/' + id, p_data: { tekst: q.slice(0, 2000), rol: klant ? 'klant' : 'beheerder', scherm: scherm(), fouten: fouten.slice(-5), op: new Date().toISOString(), status: 'open' } });
          meldIn(antwoord, 'Gemeld en bewaard. Vraag me later: “kijk de testmeldingen na”.'); vraag.value = '';
        } catch (e) { meldIn(antwoord, 'Melden lukte niet: ' + e.message, true); }
        ev.target.disabled = false;
      } } })
    ]), antwoord);
    // opnieuw beginnen (enkel testgegevens, met bevestiging)
    const bevestig = el('div', { class: 'vak', style: 'display:none' });
    bevestig.append(el('div', { tekst: 'Alle testcontracten, testdocumenten en testmails gaan naar de prullenbak (30 dagen). Echte gegevens blijven onaangeroerd.' }), el('div', { class: 'rij', style: 'margin-top:8px' }, [
      el('button', { class: 'g', tekst: 'Ja, opnieuw beginnen', on: { click: async ev => {
        ev.target.disabled = true;
        try {
          const r = await rpc(beheer(), 'm2g_test_reset');
          try { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && k.startsWith('tk:')) localStorage.removeItem(k); } sessionStorage.removeItem('m2gKzP'); } catch (e) { }
          try { sessionStorage.setItem('m2gTestMelding', 'Opnieuw begonnen: ' + r.documenten + ' testrecords naar de prullenbak.'); } catch (e) { }
          location.reload();
        } catch (e) { bevestig.append(el('p', { class: 'status fout', tekst: e.message })); }
      } } }),
      el('button', { tekst: 'Nee', on: { click: () => { bevestig.style.display = 'none'; } } })
    ]));
    b.append(el('h4', { tekst: 'Opnieuw beginnen' }), el('div', { class: 'rij' }, el('button', { class: 'g', tekst: 'Testgegevens wissen', on: { click: () => { bevestig.style.display = 'block'; bevestig.scrollIntoView({ block: 'nearest' }); } } })), bevestig);
  }
  function sluit() { if (LADE) { LADE.remove(); LADE = null; PIL.style.display = ''; } }
  function toonLade() {
    if (LADE) return;
    PIL.style.display = 'none';
    const x = el('button', { class: 'x', 'aria-label': 'Sluiten', tekst: '×', on: { click: sluit } });
    LADE = el('div', { class: 'lade', role: 'dialog', 'aria-label': 'Testomgeving' }, [
      el('div', { class: 'kop' }, [el('div', {}, [el('b', { tekst: 'Testomgeving' }), el('small', { tekst: klant ? 'Je kijkt als klant (testaccount)' : 'Je kijkt als beheerder' })]), x]),
      el('div', { class: 'inhoud' })
    ]);
    ROOT.append(LADE);
    teken();
  }
  function paneel() {
    if (PIL) return;
    // tekenen op ons toestel: geen testknop, de klant houdt het vast
    if (/ondertekenen\.html$/.test(location.pathname) && /[#&]p=1(&|$)/.test(location.hash)) return;
    const host = el('div', { id: 'm2gTestHost' });
    document.body.append(host);
    ROOT = host.attachShadow({ mode: 'open' });
    ROOT.append(el('style', { tekst: CSS }));
    if (klant) ROOT.append(el('div', { class: 'streep' }));
    PIL = el('button', { class: 'pil' + (klant ? ' klant' : ''), 'aria-label': 'Testomgeving openen', on: { click: toonLade } }, [el('span', { class: 'stip' }), el('span', { tekst: klant ? 'TEST · klant' : 'TEST' })]);
    ROOT.append(PIL);
    try { const m = sessionStorage.getItem('m2gTestMelding'); if (m) { sessionStorage.removeItem('m2gTestMelding'); flits(m); } } catch (e) { }
  }

  // Beheer openen op een bepaald tabblad vanuit het testpaneel
  function gaNaarTab() {
    const tab = qs.get('testtab');
    if (!tab || !/^[a-z]{3,20}$/.test(tab)) return;
    let n = 0;
    const t = setInterval(() => {
      n++;
      const S = window.M2G_S;
      if (S && S.rolBekend && S.owner) { S.btab = tab; window.M2G_RENDER && window.M2G_RENDER(); clearInterval(t); }
      else if (n > 60) clearInterval(t);
    }, 250);
  }

  async function start() {
    if (!maak || !document.body) return;
    if (klant) {
      paneel();
      try {
        const r = await meldTestklantAan();
        // herladen zodat de site de aanmelding meteen gebruikt (één keer)
        let al = false; try { al = sessionStorage.getItem('m2gTestHerladen') === '1'; sessionStorage.setItem('m2gTestHerladen', r === 'nieuw' ? '1' : ''); } catch (e) { }
        if (r === 'nieuw' && !al) { location.reload(); return; }
        if (r === 'geen-beheer') toonLade(); else zelfInvullen();
      } catch (e) {
        if (/geen testaccount/i.test(e.message || '')) flits('Meld je hier aan met je eigen account om als klant te testen. Lege velden worden vanzelf ingevuld.');
        else { noteer(e.message || e); toonLade(); }
        zelfInvullen();
      }
      return;
    }
    const bs = await sessie(beheer());
    if (!bs) return;
    try { const I = await info(); if (I && I.beheerder) { paneel(); gaNaarTab(); zelfInvullen(); } } catch (e) { }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0));
  else setTimeout(start, 0);
  window.M2G_TEST_PANEEL = { open: () => { paneel(); toonLade(); }, klant: () => klant, vul };
})();
