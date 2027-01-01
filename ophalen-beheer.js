/* Beheer: ophaalopdrachten (wagen niet terug). Uitschrijven, link delen, live volgen en het bewijsdossier.
   Alles loopt via de databankfuncties m2g_ophaal_*; die laten enkel de beheerder toe. */
(function () {
  'use strict';
  if (window.M2G_OPHAAL_DLG) return;
  const W = () => window.M2G_WEB, UI = () => window.M2G_UI;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eur = v => '€ ' + Number(v || 0).toLocaleString('nl-BE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dt = iso => iso ? new Date(iso).toLocaleString('nl-BE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Brussels' }) : '';
  const meter = m => m == null ? '–' : m < 950 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toLocaleString('nl-BE', { maximumFractionDigits: 1 }) + ' km';
  const geleden = iso => { if (!iso) return ''; const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 1 ? 'zonet' : m < 60 ? m + ' min geleden' : Math.round(m / 60) + ' u geleden'; };
  const STATUS = { open: ['Verzonden', 'grijs'], aanvaard: ['Aanvaard', 'blauw'], vertrokken: ['Onderweg naar wagen', 'blauw'], aangekomen: ['Aangekomen', 'oranje'],
    bij_wagen: ['Bij de wagen', 'oranje'], geverifieerd: ['Inname bezig', 'oranje'], ingenomen: ['Wagen ingenomen', 'groen'], onderweg_terug: ['Onderweg terug', 'groen'],
    afgeleverd: ['Afgeleverd', 'groen'], afgebroken: ['Afgebroken', 'rood'], geannuleerd: ['Ingetrokken', 'grijs'] };
  const NAAM = { aangemaakt: 'Opdracht uitgeschreven', link_geopend: 'Link geopend', aanvaard: 'Opdracht aanvaard en getekend', vertrek: 'Vertrokken', positie: 'Positie onderweg',
    aankomst: 'Aangekomen', bij_wagen: 'Bij de wagen (speld gezet)', foto: 'Foto', foto_weg: 'Foto uit de lijst gehaald', plaat_ok: 'Nummerplaat klopt', plaat_nok: 'Nummerplaat niet herkend',
    plaat_goedgekeurd: 'Nummerplaat goedgekeurd door kantoor', ingenomen: 'Wagen ingenomen', terug: 'Onderweg terug', afgeleverd: 'Afgeleverd', kostenvoorstel: 'Kostenvoorstel',
    probleem: 'Probleem gemeld', afbreken: 'Opdracht afgebroken', geannuleerd: 'Opdracht ingetrokken', gewijzigd: 'Opdracht aangepast', nieuwe_link: 'Nieuwe link gemaakt' };
  const SLOT = { handtekening: 'Handtekening', plaat: 'Nummerplaat', voor: 'Voorkant', achter: 'Achterkant', links: 'Links', rechts: 'Rechts', int_voor: 'Interieur voor',
    int_achter: 'Interieur achter', koffer: 'Koffer', dashboard: 'Dashboard', schade: 'Schade', extra: 'Extra', aankomst_dashboard: 'Dashboard bij aankomst', probleem: 'Probleem' };
  const naamWagen = w => !w ? '' : w.model && w.merk && w.model.toLowerCase().startsWith(w.merk.toLowerCase()) ? w.model : [w.merk, w.model].filter(Boolean).join(' ');
  const REDEN = { niet_ingeleverd: 'Niet ingeleverd', wanbetaling: 'Wanbetaling', ontbonden: 'Contract ontbonden', verboden_gebruik: 'Verboden gebruik', andere: 'Andere' };

  function stijl() {
    if (document.getElementById('oph-css')) return;
    const s = document.createElement('style'); s.id = 'oph-css';
    s.textContent = `.oph-dlg .om-kaart{max-width:920px}
.oph-rij{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:center;border-top:1px solid var(--line);padding:11px 0}
.oph-rij small{display:block;color:var(--mut);font-size:13px;line-height:1.45}
.oph-st{display:inline-block;font-size:11.5px;font-weight:700;border-radius:999px;padding:2px 9px;border:1px solid currentColor;margin-left:6px;vertical-align:1px}
.oph-st.grijs{color:var(--mut)}.oph-st.blauw{color:#1E6FD9}.oph-st.oranje{color:#B26A00}.oph-st.groen{color:#1F7A27}.oph-st.rood{color:#B3261E}
.oph-kaart{height:360px;border-radius:14px;overflow:hidden;border:1px solid var(--line);margin:10px 0 0}
.oph-cijfers{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:10px 0 0}
.oph-cijfer{border:1px solid var(--line);border-radius:14px;padding:9px 12px}.oph-cijfer small{display:block;color:var(--mut);font-size:12px}.oph-cijfer b{font-size:17px}
.oph-log{list-style:none;padding:0;margin:8px 0 0;max-height:340px;overflow:auto;border:1px solid var(--line);border-radius:14px}
.oph-log li{display:grid;grid-template-columns:92px 1fr auto;gap:8px;padding:7px 10px;border-top:1px solid var(--line);font-size:13.5px;align-items:center}.oph-log li:first-child{border-top:0}
.oph-log time{color:var(--mut);font-variant-numeric:tabular-nums}
.oph-log img{width:44px;height:44px;object-fit:cover;border-radius:8px;display:block}
.oph-fotos{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;margin:8px 0 0}
.oph-fotos figure{margin:0}.oph-fotos img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px;display:block}.oph-fotos figcaption{font-size:12px;color:var(--mut)}
.oph-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px}
.oph-knoppen{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0 0}
.oph-keten{font-weight:700}.oph-keten.ok{color:#1F7A27}.oph-keten.nok{color:#B3261E}
.oph-pin{width:28px;height:28px;border-radius:50% 50% 50% 0;background:#B3261E;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35)}
.oph-doel{width:22px;height:22px;border-radius:6px;background:#1F7A27;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35)}
.oph-man{width:18px;height:18px;border-radius:50%;background:#1E6FD9;border:3px solid #fff;box-shadow:0 0 0 7px rgba(30,111,217,.25)}
@media (max-width:600px){.oph-log li{grid-template-columns:72px 1fr}.oph-log li>span:last-child{grid-column:2}.oph-kaart{height:260px}}`;
    document.head.appendChild(s);
  }
  let leaflet;
  const laadKaart = () => leaflet || (leaflet = new Promise((ok, nok) => {
    if (window.L) return ok();
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'vendor/leaflet/leaflet.css'; document.head.appendChild(l);
    const s = document.createElement('script'); s.src = 'vendor/leaflet/leaflet.js'; s.onload = () => ok(); s.onerror = () => { leaflet = null; nok(new Error('De kaart kon niet laden.')); }; document.head.appendChild(s);
  }));
  const icoon = (cls, w, h, ax, ay) => window.L.divIcon({ className: '', html: `<div class="${cls}"></div>`, iconSize: [w, h], iconAnchor: [ax, ay] });
  const tegels = k => window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(k);

  function venster(titel, klasse) {
    stijl();
    document.getElementById('m2gWerk')?.remove();
    document.querySelectorAll('.' + klasse).forEach(n => n.remove());
    const d = document.createElement('div');
    d.className = 'm-dlg om-dlg kl-dlg oph-dlg ' + klasse;
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', titel);
    d.innerHTML = `<div class="card om-kaart"><div class="om-kop"><h2>${esc(titel)}</h2><button type="button" class="btn q sm" data-tcx>Sluiten</button></div><div data-in></div></div>`;
    document.body.appendChild(d);
    d.addEventListener('click', e => { if (e.target.closest('[data-tcx]')) d.remove(); });
    return d;
  }
  const rpc = async (fn, args) => { const w = W(); await w.ready; return w.rpc(fn, args); };
  const meld = (t, soort) => UI().melding(t, { soort: soort || 'ok' });
  const fouttekst = e => String((e && e.message) || e);

  /* ---------- overzicht ---------- */
  async function lijst() {
    const d = venster('Ophaalopdrachten', 'oph-lijst'), box = d.querySelector('[data-in]');
    box.innerHTML = '<p class="note">Laden…</p>';
    const teken = async () => {
      let L; try { L = await rpc('m2g_ophaal_lijst'); } catch (e) { box.innerHTML = `<p class="note">${esc(fouttekst(e))}</p>`; return; }
      box.innerHTML = `<div class="oph-knoppen" style="margin-top:0"><button type="button" class="btn p sm" data-nieuw>Nieuwe opdracht</button></div>
        ${L.length ? L.map(o => { const [t, c] = STATUS[o.status] || [o.status, 'grijs']; const actief = !['afgeleverd', 'geannuleerd', 'afgebroken'].includes(o.status);
          const waar = actief && o.laatste_op ? (['ingenomen', 'onderweg_terug'].includes(o.status) ? 'nog ' + meter(o.naar_bestemming_m) + ' tot Destelbergen' : 'nog ' + meter(o.naar_wagen_m) + ' tot de wagen') + ' · ' + geleden(o.laatste_op) : '';
          return `<div class="oph-rij"><div><b>${esc(o.nummer)} · ${esc(o.plaat)}</b><span class="oph-st ${c}">${esc(t)}</span>
            <small>${esc([o.huurder, o.wagen, REDEN[o.reden]].filter(Boolean).join(' · '))}<br>${o.ophaler ? 'Ophaler: ' + esc(o.ophaler) : 'Nog geen ophaler'}${waar ? ' · ' + esc(waar) : ''}</small></div>
            <button type="button" class="btn ${actief ? 'p' : 'q'} sm" data-volg="${esc(o.id)}">${actief ? 'Volg' : 'Bekijk'}</button></div>`; }).join('') : '<p class="note">Nog geen ophaalopdrachten.</p>'}`;
    };
    box.addEventListener('click', e => {
      const v = e.target.closest('[data-volg]'); if (v) detail(v.dataset.volg);
      if (e.target.closest('[data-nieuw]')) nieuw(teken);
    });
    await teken();
  }

  /* ---------- nieuwe opdracht ---------- */
  async function nieuw(na) {
    const d = venster('Nieuwe ophaalopdracht', 'oph-nieuw'), box = d.querySelector('[data-in]');
    let C = []; try { C = await rpc('m2g_bestuurders_overzicht'); } catch (e) { C = []; }
    box.innerHTML = `<div class="oph-form"><div class="fld"><label for="oph_c">Lopend contract</label><select id="oph_c"><option value="">Kies…</option>${C.map(c => `<option value="${esc(c.path)}">${esc([c.plaat, c.klant, c.nummer].filter(Boolean).join(' · '))}</option>`).join('')}</select></div>
      <div class="fld"><label for="oph_p">Of: nummerplaat (ook verhuur in BBT)</label><div style="display:flex;gap:6px"><input id="oph_p" placeholder="1-ABC-123" style="flex:1"><button type="button" class="btn q sm" data-zoek>Zoek</button></div></div></div><div data-rest></div>`;
    const rest = box.querySelector('[data-rest]');
    let V = null, kaart = null, speld = null, plek = null;
    const vul = async (pad, plaat) => {
      rest.innerHTML = '<p class="note">Gegevens ophalen…</p>';
      try { V = await rpc('m2g_ophaal_voorstel', { p_aanvraag: pad || null, p_plaat: plaat || null }); } catch (e) { rest.innerHTML = `<p class="note">${esc(fouttekst(e))}</p>`; return; }
      const h = V.huurder || {}, w = V.wagen || {};
      if (V.lopend) { rest.innerHTML = `<p class="note">Voor deze wagen loopt al opdracht ${esc(V.lopend.nummer)}.</p>`; return; }
      rest.innerHTML = `<p class="note">Gegevens uit: ${esc(V.bron)}${V.nummer ? ' · ' + esc(V.nummer) : ''}. Kijk ze na; de ophaler ziet dit, zonder bedragen of ID-kaarten.</p>
        <div class="oph-form">
          <div class="fld"><label for="oph_r">Reden</label><select id="oph_r">${Object.entries(REDEN).map(([k, t]) => `<option value="${k}" ${V.reden === k ? 'selected' : ''}>${esc(t)}${k === 'andere' ? ' (bv. op vraag van de huurder)' : ''}</option>`).join('')}</select></div>
          <div class="fld" data-weiger style="${V.reden === 'niet_ingeleverd' ? '' : 'display:none'}"><label for="oph_vw">Verlenging per mail geweigerd op</label><input type="date" id="oph_vw"><small class="note" style="margin:0">Minstens 14 dagen vóór de inleverdatum (art. 3.5).</small></div>
          <div class="fld"><label for="oph_i">Ingebrekestelling verstuurd op</label><input type="date" id="oph_i" value="${esc(V.ingebrekestelling || '')}"></div>
          <div class="fld"><label for="oph_hn">Huurder</label><input id="oph_hn" value="${esc(h.naam || h.bestuurder || '')}"></div>
          <div class="fld"><label for="oph_hg">Gsm huurder</label><input id="oph_hg" value="${esc(h.gsm || '')}"></div>
          <div class="fld"><label for="oph_ha">Adres huurder</label><input id="oph_ha" value="${esc(h.adres || '')}"></div>
          <div class="fld"><label for="oph_wm">Wagen</label><input id="oph_wm" value="${esc(naamWagen(w))}"></div>
          <div class="fld"><label for="oph_sl">Sleutel</label><input id="oph_sl" placeholder="Reservesleutel: sleutelkast, haakje … of digitale sleutel"></div>
          <div class="fld"><label for="oph_to">Toelichting voor de ophaler</label><input id="oph_to" placeholder="kort, zonder bedragen"></div>
        </div>
        <div class="fld"><label for="oph_in">Instructies</label><textarea id="oph_in" rows="2">Bel eerst de huurder. Staat de wagen in een gesloten parking of op privéterrein, bel Move2Green.</textarea></div>
        <div class="fld"><label for="oph_co">Waar staat de wagen? Plak de coördinaten uit Traxgo of tik op de kaart</label>
          <div style="display:flex;gap:6px;flex-wrap:wrap"><input id="oph_co" placeholder="51.0359, 3.7107" style="flex:1 1 180px"><input id="oph_ad" placeholder="Adres of plaats (optioneel)" style="flex:2 1 220px">
          <select id="oph_bron" style="flex:0 1 130px"><option value="traxgo">Traxgo</option><option value="tesla">Tesla-app</option><option value="manueel">Manueel</option></select></div></div>
        <div class="oph-kaart" data-kaart></div>
        <p class="note" data-fout role="alert" style="color:#B3261E"></p>
        <div class="oph-knoppen"><button type="button" class="btn p" data-maak>Opdracht uitschrijven</button></div>`;
      try { await laadKaart(); const el = rest.querySelector('[data-kaart]');
        kaart = window.L.map(el).setView([V.bestemming.lat, V.bestemming.lon], 11); tegels(kaart);
        window.L.marker([V.bestemming.lat, V.bestemming.lon], { icon: icoon('oph-doel', 22, 22, 11, 11) }).addTo(kaart);
        kaart.on('click', e => zetPlek(e.latlng.lat, e.latlng.lng, true)); } catch (e) { rest.querySelector('[data-kaart]').textContent = fouttekst(e); }
      rest.querySelector('#oph_r').addEventListener('change', e => { rest.querySelector('[data-weiger]').style.display = e.target.value === 'niet_ingeleverd' ? '' : 'none'; });
      rest.querySelector('#oph_co').addEventListener('input', e => { const m = e.target.value.match(/(-?\d{1,2}[.,]\d{3,})\s*[,;\s]\s*(-?\d{1,3}[.,]\d{3,})/); if (m) zetPlek(+m[1].replace(',', '.'), +m[2].replace(',', '.'), false); else if (!e.target.value.trim()) plek = null; });
    };
    const zetPlek = (lat, lon, invullen) => {
      plek = { lat: +lat.toFixed(6), lon: +lon.toFixed(6) };
      if (invullen) rest.querySelector('#oph_co').value = plek.lat + ', ' + plek.lon;
      if (!kaart) return;
      if (!speld) speld = window.L.marker([plek.lat, plek.lon], { icon: icoon('oph-pin', 28, 28, 14, 32), draggable: true }).addTo(kaart).on('dragend', () => { const p = speld.getLatLng(); zetPlek(p.lat, p.lng, true); });
      speld.setLatLng([plek.lat, plek.lon]); kaart.setView([plek.lat, plek.lon], Math.max(kaart.getZoom(), 16));
    };
    box.querySelector('#oph_c').addEventListener('change', e => { if (e.target.value) vul(e.target.value); });
    box.addEventListener('click', async e => {
      if (e.target.closest('[data-zoek]')) { const p = box.querySelector('#oph_p').value.trim(); if (p) { box.querySelector('#oph_c').value = ''; vul(null, p); } return; }
      const b = e.target.closest('[data-maak]'); if (!b) return;
      const val = id => (rest.querySelector('#' + id)?.value || '').trim(), fout = rest.querySelector('[data-fout]');
      fout.textContent = '';
      if (!val('oph_sl')) { fout.textContent = 'Vul in waar de sleutel is.'; return; }
      const p = { aanvraag: V.aanvraag, car_path: V.car_path, plaat: V.plaat, reden: val('oph_r'), verlenging_geweigerd: val('oph_r') === 'niet_ingeleverd' ? val('oph_vw') : '', ingebrekestelling: val('oph_i'), toelichting: val('oph_to'), sleutel: val('oph_sl'), instructies: val('oph_in'),
        huurder: { naam: val('oph_hn'), gsm: val('oph_hg'), adres: val('oph_ha') }, wagen: Object.assign({}, V.wagen, { model: val('oph_wm'), merk: '' }),
        locatie: plek ? Object.assign({}, plek, { adres: val('oph_ad'), bron: val('oph_bron') }) : null };
      if (p.reden === 'niet_ingeleverd' && !p.verlenging_geweigerd) { fout.textContent = 'Vul in wanneer je de verlenging geweigerd hebt (art. 3.5).'; return; }
      if (!await UI().bevestig(`Ophaalopdracht uitschrijven voor ${V.plaat}?\nReden: ${REDEN[p.reden]}${p.verlenging_geweigerd ? ' · verlenging geweigerd ' + p.verlenging_geweigerd.split('-').reverse().join('/') : ''}${p.ingebrekestelling ? ' · ingebrekestelling ' + p.ingebrekestelling.split('-').reverse().join('/') : ''}\n\nKosten voor de huurder volgens art. 13 en 14 van de huurvoorwaarden.`, { titel: 'Opdracht uitschrijven', ok: 'Uitschrijven' })) return;
      b.disabled = true;
      try { const r = await rpc('m2g_ophaal_maak', { p }); d.remove(); deel(r.nummer, r.link, na); if (na) na(); }
      catch (x) { b.disabled = false; fout.textContent = fouttekst(x); }
    });
  }

  /* ---------- link delen (er wordt niets vanzelf verstuurd) ---------- */
  function deel(nummer, link) {
    const url = new URL(link, location.origin + location.pathname.replace(/[^/]*$/, '')).href;
    const tekst = `Dag, hierbij de ophaalopdracht ${nummer} van Move2Green. Open de link en volg de stappen: ${url}\nDe link is 72 uur geldig. Vragen? Bel 0498 54 65 06.`;
    const d = venster('Link voor de ophaler', 'oph-deel'), box = d.querySelector('[data-in]');
    box.innerHTML = `<p class="note">Stuur de link naar de ophaler. Ze wordt niet bewaard: nadien kan je enkel een nieuwe link maken (de oude werkt dan niet meer).</p>
      <div class="fld"><label for="oph_url">Link</label><input id="oph_url" readonly value="${esc(url)}"></div>
      <div class="fld"><label for="oph_msg">Bericht</label><textarea id="oph_msg" rows="4">${esc(tekst)}</textarea></div>
      <div class="oph-knoppen"><a class="btn p" data-wa target="_blank" rel="noopener">WhatsApp</a><a class="btn q" data-sms>SMS</a><a class="btn q" data-mail>E-mail</a><button type="button" class="btn q" data-kopie>Kopieer link</button></div>`;
    const msg = box.querySelector('#oph_msg');
    const zet = () => { const t = encodeURIComponent(msg.value); box.querySelector('[data-wa]').href = 'https://wa.me/?text=' + t; box.querySelector('[data-sms]').href = 'sms:?&body=' + t; box.querySelector('[data-mail]').href = 'mailto:?subject=' + encodeURIComponent('Ophaalopdracht ' + nummer) + '&body=' + t; };
    zet(); msg.addEventListener('input', zet);
    box.querySelector('[data-kopie]').addEventListener('click', async e => { try { await navigator.clipboard.writeText(url); e.target.textContent = 'Gekopieerd'; } catch (x) { box.querySelector('#oph_url').select(); } });
  }

  /* ---------- volgen ---------- */
  async function signed(paden) {
    if (!paden.length) return {};
    const { data } = await W().sb.storage.from('m2g-documenten').createSignedUrls(paden, 3600);
    return Object.fromEntries((data || []).map((x, i) => [paden[i], x.signedUrl]));
  }
  async function detail(id) {
    const d = venster('Ophaalopdracht', 'oph-detail'), box = d.querySelector('[data-in]');
    box.innerHTML = '<p class="note">Laden…</p>';
    let kaart = null, lagen = null, timer = null, D = null, urls = {};
    const teken = async stil => {
      if (!document.body.contains(d)) { clearInterval(timer); return; }
      try { D = await rpc('m2g_ophaal_detail', { p_id: id }); } catch (e) { if (!stil) box.innerHTML = `<p class="note">${esc(fouttekst(e))}</p>`; return; }
      const nieuwePaden = D.log.filter(l => l.soort === 'foto' && !urls[l.data.pad]).map(l => l.data.pad);
      Object.assign(urls, await signed(nieuwePaden));
      const [st, kl] = STATUS[D.status] || [D.status, 'grijs'], S = D.samenvatting || {}, T = S.tijden || {};
      const actief = !['afgeleverd', 'geannuleerd', 'afgebroken'].includes(D.status);
      const duur = (a, b) => T[a] && (T[b] || actief) ? Math.round(((T[b] ? new Date(T[b]) : Date.now()) - new Date(T[a])) / 60000) + ' min' : '–';
      const km = D.km || {};
      d.querySelector('h2').textContent = D.nummer + ' · ' + D.plaat;
      if (!box.querySelector('[data-kop]')) box.innerHTML = '<div data-kop></div><div class="oph-kaart" data-kaart></div><p class="note" data-legende style="margin:6px 0 0"></p><div data-onder></div>';
      box.querySelector('[data-kop]').innerHTML = `<p style="margin:0">${esc([D.wagen?.model, D.huurder?.naam || D.huurder?.bestuurder, REDEN[D.reden]].filter(Boolean).join(' · '))}<span class="oph-st ${kl}">${esc(st)}</span></p>
        <p class="note" style="margin:4px 0 0">${D.ophaler ? 'Ophaler: <b>' + esc(D.ophaler.naam) + '</b> · <a href="tel:' + esc(D.ophaler.gsm) + '">' + esc(D.ophaler.gsm) + '</a>' : 'Nog niet aanvaard'} ·
          <span class="oph-keten ${D.controle.ok ? 'ok' : 'nok'}">${D.controle.ok ? 'Bewijslog in orde (' + D.controle.aantal + ' regels)' : 'Bewijslog aangepast vanaf regel ' + D.controle.fout_bij + '!'}</span></p>
        <div class="oph-cijfers">
          <div class="oph-cijfer"><small>${['ingenomen', 'onderweg_terug', 'afgeleverd'].includes(D.status) ? 'Nog tot Destelbergen' : 'Nog tot de wagen'}</small><b>${D.status === 'afgeleverd' ? '–' : meter(['ingenomen', 'onderweg_terug'].includes(D.status) ? S.naar_bestemming_m : S.naar_wagen_m)}</b></div>
          <div class="oph-cijfer"><small>Laatste positie</small><b>${S.laatste_op ? esc(geleden(S.laatste_op)) : '–'}</b></div>
          <div class="oph-cijfer"><small>Heenweg</small><b>${duur('vertrek', 'aankomst')}</b></div>
          <div class="oph-cijfer"><small>Bij de wagen</small><b>${duur('aankomst', 'terug')}</b></div>
          <div class="oph-cijfer"><small>Terugrit</small><b>${duur('terug', 'afgeleverd')}${km.bij_wagen && km.bij_aankomst ? ' · ' + (km.bij_aankomst - km.bij_wagen) + ' km' : ''}</b></div></div>`;
      const fotos = D.log.filter(l => l.soort === 'foto' && !D.log.some(w => w.soort === 'foto_weg' && w.data.pad === l.data.pad));
      box.querySelector('[data-onder]').innerHTML = `
        <div class="oph-knoppen">
          ${actief ? '<button type="button" class="btn q sm" data-link>Nieuwe link</button><button type="button" class="btn q sm" data-plek>Locatie wagen bijwerken</button>' : ''}
          ${actief && D.tesla ? '<button type="button" class="btn q sm" data-tesla>Locatie uit Tesla halen</button>' : ''}
          ${D.status === 'bij_wagen' && fotos.some(f => f.data.slot === 'plaat') ? '<button type="button" class="btn p sm" data-plaatok>Plaat toch goedkeuren</button>' : ''}
          ${actief && !['ingenomen', 'onderweg_terug'].includes(D.status) ? '<button type="button" class="btn q sm" data-stop>Opdracht intrekken</button>' : ''}
          <button type="button" class="btn q sm" data-dossier>Bewijsdossier</button></div>
        ${D.kosten ? `<h3 style="margin:14px 0 4px">Kostenvoorstel (excl. btw, nog goed te keuren)</h3><ul class="oph-log">${D.kosten.lijnen.map(l => `<li><span></span><span>${esc(l.naam)}</span><span>${l.aantal} × ${eur(l.prijs)}</span></li>`).join('')}<li><span></span><b>Totaal</b><b>${eur(D.kosten.totaal)}</b></li></ul><p class="note">Kilometers: ${esc(D.kosten.km)} (${esc(D.kosten.km_bron)}).</p>` : ''}
        ${fotos.length ? `<h3 style="margin:14px 0 4px">Foto's</h3><div class="oph-fotos">${fotos.map(f => `<figure><a href="${esc(urls[f.data.pad] || '')}" target="_blank" rel="noopener"><img src="${esc(urls[f.data.pad] || '')}" alt=""></a><figcaption>${esc(SLOT[f.data.slot] || f.data.slot)} · ${dt(f.op)}</figcaption></figure>`).join('')}</div>` : ''}
        <h3 style="margin:14px 0 4px">Tijdlijn</h3><ul class="oph-log">${D.log.slice().reverse().filter(l => l.soort !== 'positie').map(l => `<li><time>${dt(l.op)}</time>
          <span>${esc(NAAM[l.soort] || l.soort)}${l.soort === 'foto' ? ': ' + esc(SLOT[l.data.slot] || '') : ''}${l.data.gelezen !== undefined ? ' (gelezen: ' + esc(l.data.gelezen || 'niets') + ')' : ''}${l.data.tekst ? ': ' + esc(l.data.tekst) : ''}${l.data.toelichting ? ': ' + esc(l.data.toelichting) : ''}${l.data.andere_plaats ? ': ' + esc(l.data.andere_plaats) : ''}${l.data.zonder_locatie ? ' (zonder locatie)' : ''}</span>
          <span>${l.plek ? '<a href="https://www.google.com/maps?q=' + l.plek.lat + ',' + l.plek.lon + '" target="_blank" rel="noopener">plaats' + (l.plek.nauwkeurig ? ' ±' + l.plek.nauwkeurig + ' m' : '') + '</a>' : ''}</span></li>`).join('')}</ul>`;
      await tekenKaart();
    };
    const tekenKaart = async () => {
      const el = box.querySelector('[data-kaart]'); if (!el) return;
      try { await laadKaart(); } catch (e) { el.textContent = fouttekst(e); return; }
      const L = window.L, spoor = D.log.filter(l => l.plek && l.wie === 'ophaler'), punten = spoor.map(l => [l.plek.lat, l.plek.lon]);
      if (!kaart) { kaart = L.map(el); tegels(kaart); lagen = L.layerGroup().addTo(kaart); }
      lagen.clearLayers();
      const alle = [[D.bestemming.lat, D.bestemming.lon]];
      L.marker([D.bestemming.lat, D.bestemming.lon], { icon: icoon('oph-doel', 22, 22, 11, 11), title: 'Move2Green' }).addTo(lagen);
      if (D.locatie) { L.marker([D.locatie.lat, D.locatie.lon], { icon: icoon('oph-pin', 28, 28, 14, 32), title: 'Wagen' }).addTo(lagen); alle.push([D.locatie.lat, D.locatie.lon]); }
      /* meer dan 3 minuten én meer dan 200 m tussen twee metingen: de weg daartussen is niet gemeten (scherm uit of andere app) */
      let gaten = false;
      if (punten.length) {
        for (let i = 1; i < punten.length; i++) {
          const gat = new Date(spoor[i].op) - new Date(spoor[i - 1].op) > 180000 && kaart.distance(punten[i - 1], punten[i]) > 200;
          if (gat) gaten = true;
          L.polyline([punten[i - 1], punten[i]], gat ? { color: '#1E6FD9', weight: 3, opacity: .6, dashArray: '3 9' } : { color: '#1E6FD9', weight: 4, opacity: .8 }).addTo(lagen);
        }
        punten.forEach(p => L.circleMarker(p, { radius: 3, color: '#1E6FD9' }).addTo(lagen));
        L.marker(punten.at(-1), { icon: icoon('oph-man', 18, 18, 9, 9), title: 'Ophaler' }).addTo(lagen); alle.push(...punten);
      }
      const leg = box.querySelector('[data-legende]');
      if (leg) leg.textContent = !punten.length ? 'Rood: plek van de wagen · groen: Move2Green · nog geen positie van de ophaler.'
        : 'Blauw: weg van de ophaler · rood: plek van de wagen · groen: Move2Green' + (gaten ? ' · stippellijn: niet gemeten (scherm uit of andere app)' : '');
      if (!kaart._gezet) { kaart.fitBounds(L.latLngBounds(alle).pad(.2), { maxZoom: 16 }); kaart._gezet = true; }
    };
    box.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      try {
        if (b.hasAttribute('data-link')) { if (!await UI().bevestig('De vorige link werkt dan niet meer. Doorgaan?', { titel: 'Nieuwe link', ok: 'Nieuwe link' })) return; const r = await rpc('m2g_ophaal_link', { p_id: id }); deel(D.nummer, r.link); await teken(true); }
        if (b.hasAttribute('data-plek')) { const t = await UI().invoer('Plak de coördinaten uit Traxgo of de Tesla-app (bv. 51.0359, 3.7107).', '', { titel: 'Locatie van de wagen' }); if (!t) return;
          const m = t.match(/(-?\d{1,2}[.,]\d{3,})\s*[,;\s]\s*(-?\d{1,3}[.,]\d{3,})/); if (!m) return meld('Geen coördinaten herkend.', 'fout');
          await rpc('m2g_ophaal_wijzig', { p_id: id, p: { locatie: { lat: +m[1].replace(',', '.'), lon: +m[2].replace(',', '.'), bron: 'traxgo' } } }); await teken(true); }
        if (b.hasAttribute('data-plaatok')) { const t = await UI().invoer('Waarom is dit toch de juiste wagen? (wordt gelogd)', '', { titel: 'Plaat goedkeuren' }); if (!t) return; await rpc('m2g_ophaal_plaat_akkoord', { p_id: id, p_reden: t }); await teken(true); }
        if (b.hasAttribute('data-stop')) { const t = await UI().invoer('Reden om de opdracht in te trekken?', '', { titel: 'Opdracht intrekken' }); if (!t) return; await rpc('m2g_ophaal_annuleer', { p_id: id, p_reden: t }); await teken(true); }
        if (b.hasAttribute('data-dossier')) dossier(D, urls);
        if (b.hasAttribute('data-tesla')) {
          if (!await UI().bevestig('De plek wordt bij Tesla opgevraagd. Slaapt de wagen, dan wordt ze gewekt.', { titel: 'Locatie uit Tesla', ok: 'Opvragen' })) return;
          b.disabled = true; b.textContent = 'Bezig…';
          const w = W(), sessie = (await w.sb.auth.getSession()).data.session;
          const r = await fetch(w.SB + '/functions/v1/m2g-huur', { method: 'POST', headers: { apikey: w.KEY, authorization: 'Bearer ' + sessie.access_token, 'content-type': 'application/json' }, body: JSON.stringify({ actie: 'waar', opdracht: id, bevestig: true }) });
          const j = await r.json().catch(() => null);
          if (!j || !j.ok) meld((j && j.fout) || 'Tesla gaf geen locatie.', 'fout'); else if (kaart) kaart._gezet = false;
          await teken(true);
        }
      } catch (x) { meld(fouttekst(x), 'fout'); }
    });
    await teken();
    timer = setInterval(() => teken(true), 15000);
  }

  /* ---------- bewijsdossier (afdrukken of als PDF bewaren) ---------- */
  function dossier(D, urls) {
    const km = D.km || {}, T = (D.samenvatting || {}).tijden || {};
    const rij = l => `<tr><td>${l.volg}</td><td>${new Date(l.op).toLocaleString('nl-BE', { timeZone: 'Europe/Brussels' })}</td><td>${esc(l.wie === 'ophaler' ? 'ophaler' : l.wie === 'systeem' ? 'systeem' : 'kantoor')}</td>
      <td>${esc(NAAM[l.soort] || l.soort)}${l.data.slot ? ' · ' + esc(SLOT[l.data.slot] || l.data.slot) : ''}${l.data.gelezen !== undefined ? ' · gelezen ' + esc(l.data.gelezen || 'niets') : ''}${l.data.reden ? ' · ' + esc(l.data.reden) : ''}${l.data.tekst ? ' · ' + esc(l.data.tekst) : ''}${l.data.toelichting ? ' · ' + esc(l.data.toelichting) : ''}</td>
      <td>${l.plek ? l.plek.lat + ', ' + l.plek.lon + (l.plek.nauwkeurig ? ' (±' + l.plek.nauwkeurig + ' m)' : '') : ''}</td><td class="h">${esc(l.hash.slice(0, 16))}</td></tr>`;
    const fotos = D.log.filter(l => l.soort === 'foto');
    const html = `<!doctype html><html lang="nl"><meta charset="utf-8"><title>Bewijsdossier ${esc(D.nummer)}</title>
      <style>body{font:12px/1.45 Arial,sans-serif;color:#111;margin:24px}h1{font-size:19px;margin:0 0 4px}h2{font-size:14px;margin:18px 0 6px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:4px 6px;vertical-align:top;text-align:left}
      .h{font-family:monospace;font-size:10px}.f{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.f figure{margin:0;break-inside:avoid}.f img{width:100%;border:1px solid #ccc}.f figcaption{font-size:10px;word-break:break-all}@media print{button{display:none}}</style>
      <button id="print" onclick="print()" disabled>Foto's laden…</button>
      <h1>Bewijsdossier ophaalopdracht ${esc(D.nummer)}</h1><p>Move2Green (T-electro bv) · opgemaakt op ${new Date().toLocaleString('nl-BE', { timeZone: 'Europe/Brussels' })}</p>
      <table><tr><th>Wagen</th><td>${esc([D.wagen?.model, D.plaat, D.vin].filter(Boolean).join(' · '))}</td></tr>
      <tr><th>Huurder</th><td>${esc([D.huurder?.naam, D.huurder?.bestuurder, D.huurder?.gsm, D.huurder?.adres].filter(Boolean).join(' · '))}</td></tr>
      <tr><th>Grond</th><td>${esc(REDEN[D.reden])}${D.verlenging_geweigerd ? ' · verlenging geweigerd op ' + D.verlenging_geweigerd.split('-').reverse().join('/') : ''}${D.ingebrekestelling ? ' · ingebrekestelling van ' + D.ingebrekestelling.split('-').reverse().join('/') : ''} · art. 13.3 en 14 van de huurvoorwaarden</td></tr>
      <tr><th>Ophaler</th><td>${D.ophaler ? esc(D.ophaler.naam + ' · ' + D.ophaler.gsm + ' · aanvaard en getekend op ' + new Date(D.ophaler.aanvaard_op).toLocaleString('nl-BE', { timeZone: 'Europe/Brussels' })) : 'niet aanvaard'}</td></tr>
      <tr><th>Kilometerstand</th><td>${km.bij_wagen ? 'bij het ophalen ' + km.bij_wagen : '–'}${km.bij_aankomst ? ' · bij aankomst ' + km.bij_aankomst : ''}</td></tr>
      <tr><th>Controle bewijslog</th><td>${D.controle.ok ? 'In orde: ' + D.controle.aantal + ' regels, niet aangepast. Laatste controlegetal: <span class="h">' + esc(D.controle.laatste || '') + '</span>' : 'NIET in orde vanaf regel ' + D.controle.fout_bij}</td></tr></table>
      <h2>Tijdlijn (servertijd)</h2><table><tr><th>#</th><th>Tijd</th><th>Wie</th><th>Wat</th><th>Plaats</th><th>Controle</th></tr>${D.log.map(rij).join('')}</table>
      <h2>Foto's (met vingerafdruk SHA-256)</h2><div class="f">${fotos.map(f => `<figure><img src="${esc(urls[f.data.pad] || '')}" alt=""><figcaption><b>${esc(SLOT[f.data.slot] || f.data.slot)}</b> · ${new Date(f.op).toLocaleString('nl-BE', { timeZone: 'Europe/Brussels' })}<br>${esc(f.data.sha256)}</figcaption></figure>`).join('')}</div>
      <script>
      /* pas afdrukken als alle foto's geladen zijn, anders ontbreken ze in de PDF */
      const klaar = () => { const b = document.getElementById('print'); b.disabled = false; b.textContent = 'Afdrukken of bewaren als PDF'; };
      window.addEventListener('load', klaar); setTimeout(klaar, 45000);
      <\/script></html>`;
    // een echt document (blob), zodat de foto's gewoon laden
    const adres = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    if (!window.open(adres, '_blank')) meld('Sta pop-ups toe om het dossier te openen.', 'fout');
    setTimeout(() => URL.revokeObjectURL(adres), 60000);
  }

  window.M2G_OPHAAL_DLG = () => lijst();
})();
