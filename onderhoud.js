/* Beheer › Werkplaats › Onderhoud en banden: beurten, bandenwissels en wat binnenkort moet gebeuren.
   Banden: Wetterse Bandencentrale (Euro-tyre), zoals in het huurcontract. Zelfde recht als Keuringen.
   window.M2G_ONDERHOUD_DLG({ vin, tab }) · gegevens: m2g_onderhoud_overzicht */
(function () {
  if (window.M2G_ONDERHOUD_DLG) return;
  const W = () => window.M2G_WEB;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = t => { if (typeof window.toast === 'function') window.toast(t, 3500); else if (window.M2G_UI) M2G_UI.melding(t); };
  const bevestig = (t, o) => window.M2G_UI ? M2G_UI.bevestig(t, o) : Promise.resolve(false);
  const fout = e => String((e && e.message) || e).replace(/^Error:\s*/, '');
  const PARTNER = 'Wetterse Bandencentrale (Euro-tyre)';
  const SOORT = { onderhoud: 'Onderhoudsbeurt', banden: 'Banden', herstelling: 'Herstelling', andere: 'Andere' };
  const TYPE = { '': 'Niet ingevuld', allseason: 'Allseason', zomer_winter: 'Zomer- en winterbanden' };
  const GEM = { '': 'Niet ingevuld', zomer: 'Zomerbanden', winter: 'Winterbanden', allseason: 'Allseason' };
  const dag = s => { if (!s) return ''; const [j, m, d] = String(s).slice(0, 10).split('-'); return d ? `${d}/${m}/${j}` : ''; };
  const km = n => n == null || n === '' ? '' : Number(n).toLocaleString('nl-BE') + ' km';
  const komma = n => String(n).replace('.', ',');
  const plus = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

  /* wat vraagt aandacht bij deze wagen: [{k:'rood'|'oranje', t}] */
  function stand(w, vandaag, seizoen) {
    const r = [];
    for (const o of w.items || []) {
      const naam = o.titel || SOORT[o.soort] || 'Afspraak';
      const laatDag = o.op && o.op < vandaag, laatKm = o.km != null && w.km != null && w.km >= o.km;
      const bijDag = o.op && o.op <= plus(vandaag, 30), bijKm = o.km != null && w.km != null && w.km >= o.km - 1500;
      if (laatDag || laatKm) r.push({ k: 'rood', t: `${naam}: te laat (${laatDag ? dag(o.op) : km(o.km)})` });
      else if (bijDag || bijKm) r.push({ k: 'oranje', t: `${naam}: ${bijDag ? 'op ' + dag(o.op) : 'bij ' + km(o.km)}` });
    }
    const b = w.banden;
    if (b) {
      if (b.type === 'zomer_winter' && seizoen && b.gemonteerd && b.gemonteerd !== seizoen) r.push({ k: 'oranje', t: `Wisselen naar ${seizoen === 'winter' ? 'winterbanden' : 'zomerbanden'}` });
      if (b.profiel_mm != null && +b.profiel_mm <= 1.6) r.push({ k: 'rood', t: `Profiel ${komma(b.profiel_mm)} mm: onder het wettelijke minimum` });
      else if (b.profiel_mm != null && +b.profiel_mm <= 3) r.push({ k: 'oranje', t: `Profiel ${komma(b.profiel_mm)} mm` });
    }
    if (w.keuring && w.keuring < vandaag) r.push({ k: 'rood', t: `Keuringsdatum voorbij (${dag(w.keuring)})` });
    else if (w.keuring && w.keuring <= plus(vandaag, 60)) r.push({ k: 'oranje', t: `Keuren vóór ${dag(w.keuring)}` });
    return r;
  }

  function css() {
    if (document.getElementById('ohCss')) return;
    const s = document.createElement('style'); s.id = 'ohCss';
    s.textContent = `.m-dlg.oh-dlg{padding:2vh 10px;z-index:55}.m-dlg.oh-dlg>.card.oh-card{width:min(1040px,100%);margin:0}
.oh-kop{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}.oh-kop h3{margin:0;font-size:22px}.oh-kop .note{margin:4px 0 0}
.oh-chips{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 10px}
.oh-chip{min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:none;color:var(--ink);font:600 14px Inter,system-ui,sans-serif;cursor:pointer}.oh-chip.on{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.oh-balk{display:flex;gap:10px;margin:0 0 6px}.oh-balk input{flex:1;min-width:0}
.oh-dlg input,.oh-dlg select,.oh-dlg textarea{font:16px Inter,system-ui,sans-serif;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;min-height:44px;width:100%;box-sizing:border-box}
.oh-dlg textarea{min-height:72px;resize:vertical}
.oh-rij{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,.9fr) minmax(0,1.4fr);gap:10px;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--line);padding:12px 2px;color:var(--ink);font:14px Inter,system-ui,sans-serif;cursor:pointer}
.oh-rij:hover{background:rgba(127,127,127,.08)}
.oh-rij>span{display:flex;flex-direction:column;gap:2px;min-width:0}.oh-rij b{font-size:15px}.oh-sub{color:var(--mut);font-size:13px;overflow-wrap:anywhere}
.oh-badges{align-items:flex-start}
.oh-pil{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12.5px;font-weight:600;background:rgba(127,127,127,.18);overflow-wrap:anywhere}
.oh-pil.rood{color:#E5534B;background:rgba(229,83,75,.16)}.oh-pil.oranje{color:#E8A13B;background:rgba(232,161,59,.16)}
.oh-sec{border-top:1px solid var(--line);margin-top:16px;padding-top:12px}.oh-sec h4{margin:0 0 10px;font-size:16px}
.oh-item{border:1px solid var(--line);border-radius:14px;padding:12px;margin:0 0 10px}
.oh-item .oh-knoppen{margin-top:8px}
.oh-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 14px}
.oh-f{display:flex;flex-direction:column;gap:5px;min-width:0}.oh-f>span{font-size:13px;color:var(--mut);font-weight:500}.oh-f.vol{grid-column:1/-1}
.oh-knoppen{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.oh-mis{color:#E5534B;font-size:13.5px;margin:8px 0 0}
.oh-partner{border-top:1px solid var(--line);margin-top:14px;padding-top:12px}
@media (max-width:700px){.oh-rij{grid-template-columns:1fr}.oh-grid{grid-template-columns:1fr}}`;
    document.head.appendChild(s);
  }

  async function open(opts = {}) {
    css();
    document.getElementById('ohDlg')?.remove();
    const d = document.createElement('div'); d.id = 'ohDlg'; d.className = 'm-dlg oh-dlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Onderhoud en banden');
    d.innerHTML = '<div class="card oh-card"><p class="note">Laden…</p></div>'; document.body.appendChild(d);
    const C = d.firstElementChild;
    const S = { data: null, tab: opts.tab || 'aandacht', vin: opts.vin ? String(opts.vin).toUpperCase() : '', zoek: '', bewerk: null, klaar: null, bezig: false };
    const laad = async () => {
      const x = await W().rpc('m2g_onderhoud_overzicht');
      for (const w of x.wagens) w.aandacht = stand(w, x.vandaag, x.seizoen);
      S.data = x;
    };
    const wagen = () => S.data.wagens.find(w => w.vin === S.vin);
    const sorteer = L => L.slice().sort((a, b) => {
      const g = w => w.aandacht.some(x => x.k === 'rood') ? 0 : w.aandacht.length ? 1 : 2;
      return g(a) - g(b) || String(a.plaat || a.vin).localeCompare(String(b.plaat || b.vin), 'nl');
    });
    function lijst() {
      const q = S.zoek.trim().toLowerCase().replace(/[^a-z0-9 ]/g, '');
      let L = S.data.wagens;
      if (S.tab === 'aandacht') L = L.filter(w => w.aandacht.length);
      else if (S.tab === 'gepland') L = L.filter(w => w.items.length);
      else if (S.tab === 'banden') L = L.filter(w => w.banden);
      if (q) L = L.filter(w => `${w.plaat} ${String(w.plaat || '').replace(/[^A-Za-z0-9]/g, '')} ${w.merk} ${w.model} ${w.klant || ''} ${w.vin}`.toLowerCase().replace(/[^a-z0-9 ]/g, '').includes(q));
      return sorteer(L);
    }
    const pil = x => `<span class="oh-pil ${x.k}">${esc(x.t)}</span>`;
    const banden = b => !b || !b.type ? '' : b.type === 'allseason' ? 'Allseason' : b.gemonteerd ? GEM[b.gemonteerd] + ' gemonteerd' : 'Zomer en winter';

    function rijen() {
      const L = lijst();
      if (!L.length) return `<p class="note" style="padding:14px 2px">${S.zoek ? 'Niets gevonden.' : { aandacht: 'Niets dringends. Kies “Alle wagens” om een beurt in te plannen of de banden in te vullen.', gepland: 'Nog geen afspraken ingepland.', banden: 'Nog bij geen enkele wagen banden ingevuld.', alle: 'Geen wagens gevonden.' }[S.tab]}</p>`;
      return L.map(w => `<button type="button" class="oh-rij" data-vin="${esc(w.vin)}">
        <span><b>${esc(w.plaat || w.vin)}</b><span>${esc(`${w.merk} ${w.model}`.trim())}</span><span class="oh-sub">${esc(w.klant || 'Geen huurder bekend')}</span></span>
        <span><span>${w.km != null ? esc(km(w.km)) : '<span class="oh-sub">km onbekend</span>'}</span><span class="oh-sub">${w.keuring ? 'Keuring ' + esc(dag(w.keuring)) : 'Keuring onbekend'}</span><span class="oh-sub">${esc(banden(w.banden))}</span></span>
        <span class="oh-badges">${w.aandacht.map(pil).join('') || (w.items.length ? `<span class="oh-pil">${esc((w.items[0].titel || SOORT[w.items[0].soort]) + (w.items[0].op ? ' · ' + dag(w.items[0].op) : w.items[0].km != null ? ' · ' + km(w.items[0].km) : ''))}</span>` : '')}</span></button>`).join('');
    }
    function tekenLijst() {
      const n = { aandacht: S.data.wagens.filter(w => w.aandacht.length).length, alle: S.data.wagens.length, gepland: S.data.wagens.filter(w => w.items.length).length, banden: S.data.wagens.filter(w => w.banden).length };
      C.innerHTML = `<div class="oh-kop"><div><h3>Onderhoud en banden</h3><p class="note">Beurten, bandenwissels en keuringsdata van je eigen wagens.</p></div><button class="btn q" type="button" data-a="sluit">Sluiten</button></div>
        <div class="oh-chips">${[['aandacht', 'Aandacht'], ['alle', 'Alle wagens'], ['gepland', 'Gepland'], ['banden', 'Banden']].map(([k, t]) => `<button type="button" class="oh-chip${S.tab === k ? ' on' : ''}" data-tab="${k}">${t} (${n[k]})</button>`).join('')}</div>
        <div class="oh-balk"><input type="search" id="ohZoek" placeholder="Zoek op plaat, merk of huurder" aria-label="Zoek een wagen" value="${esc(S.zoek)}"><button class="btn q" type="button" data-a="excel">Excel</button></div>
        <div id="ohRijen">${rijen()}</div>
        <p class="note oh-partner">Banden: ${esc(PARTNER)}, Kwatrechtsteenweg 146, 9230 Wetteren, <a href="tel:+3292336060">09 233 60 60</a>. Lekke band onderweg: elk Eurotyre-center (eurotyre.be).</p>`;
    }

    const v = x => x == null ? '' : esc(x);
    const kies = (naam, opties, waarde) => `<select name="${naam}">${Object.entries(opties).map(([k, t]) => `<option value="${k}"${k === (waarde ?? '') ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    function formAfspraak(w) {
      const o = (S.bewerk && w.items.find(x => x.id === S.bewerk)) || null;
      return `<div class="oh-sec"><h4>${o ? 'Afspraak aanpassen' : 'Nieuwe afspraak'}</h4>
        <form data-f="afspraak" data-id="${v(o && o.id)}" novalidate><div class="oh-grid">
          <label class="oh-f"><span>Soort</span>${kies('soort', SOORT, o ? o.soort : 'onderhoud')}</label>
          <label class="oh-f"><span>Wat (optioneel)</span><input name="titel" maxlength="200" placeholder="bv. jaarlijkse beurt" value="${v(o && o.titel)}"></label>
          <label class="oh-f"><span>Datum</span><input type="date" name="op" value="${v(o && o.op)}"></label>
          <label class="oh-f"><span>Of bij kilometerstand</span><input type="number" name="km" min="0" step="1" inputmode="numeric" value="${v(o && o.km)}"></label>
          <label class="oh-f vol"><span>Uitvoerder</span><input name="uitvoerder" list="ohUit" maxlength="200" value="${v(o && o.uitvoerder)}"><datalist id="ohUit"><option value="${esc(PARTNER)}"></option></datalist></label>
          <label class="oh-f"><span>Daarna telkens om de (maanden)</span><input type="number" name="elke_maanden" min="1" max="60" step="1" inputmode="numeric" value="${v(o && o.elke_maanden)}"></label>
          <label class="oh-f"><span>Of telkens om de (km)</span><input type="number" name="elke_km" min="1000" max="200000" step="1000" inputmode="numeric" value="${v(o && o.elke_km)}"></label>
          <label class="oh-f vol"><span>Nota</span><textarea name="nota" maxlength="2000">${v(o && o.nota)}</textarea></label>
        </div><p class="oh-mis" hidden></p>
        <div class="oh-knoppen"><button class="btn p" type="submit">${o ? 'Opslaan' : 'Inplannen'}</button>${o ? '<button class="btn q" type="button" data-a="stopbewerk">Annuleren</button>' : ''}</div></form></div>`;
    }
    function formBanden(w) {
      const b = w.banden || {};
      return `<div class="oh-sec"><h4>Banden</h4><form data-f="banden" novalidate><div class="oh-grid">
          <label class="oh-f"><span>Soort banden</span>${kies('type', TYPE, b.type)}</label>
          <label class="oh-f" data-gem${b.type === 'zomer_winter' ? '' : ' hidden'}><span>Nu gemonteerd</span>${kies('gemonteerd', { '': GEM[''], zomer: GEM.zomer, winter: GEM.winter }, b.gemonteerd)}</label>
          <label class="oh-f"><span>Maat</span><input name="maat" maxlength="60" placeholder="bv. 235/45 R18" value="${v(b.maat)}"></label>
          <label class="oh-f"><span>Opslag van de andere set</span><input name="opslag" maxlength="200" list="ohUit" value="${v(b.opslag)}"></label>
          <label class="oh-f"><span>Laagste profiel (mm)</span><input name="profiel_mm" inputmode="decimal" value="${b.profiel_mm != null ? esc(komma(b.profiel_mm)) : ''}"></label>
          <label class="oh-f"><span>Gemeten op</span><input type="date" name="gemeten_op" value="${v(b.gemeten_op)}"></label>
          <label class="oh-f vol"><span>Nota</span><textarea name="nota" maxlength="2000">${v(b.nota)}</textarea></label>
        </div><p class="oh-mis" hidden></p><div class="oh-knoppen"><button class="btn p" type="submit">Banden opslaan</button></div></form></div>`;
    }
    function tekenWagen() {
      const w = wagen();
      if (!w) { S.vin = ''; return tekenLijst(); }
      const items = w.items.map(o => `<div class="oh-item"><b>${esc(o.titel || SOORT[o.soort])}</b>
          <div class="oh-sub">${esc([SOORT[o.soort], o.op && dag(o.op), o.km != null && 'bij ' + km(o.km), o.uitvoerder, o.elke_maanden && 'herhaalt om de ' + o.elke_maanden + ' maanden', o.elke_km && 'herhaalt om de ' + km(o.elke_km)].filter(Boolean).join(' · '))}</div>
          ${o.nota ? `<div class="oh-sub" style="white-space:pre-wrap">${esc(o.nota)}</div>` : ''}
          ${S.klaar === o.id ? `<form data-f="klaar" data-id="${esc(o.id)}" novalidate><div class="oh-grid" style="margin-top:10px">
              <label class="oh-f"><span>Gedaan op</span><input type="date" name="op" max="${esc(S.data.vandaag)}" value="${esc(S.data.vandaag)}"></label>
              <label class="oh-f"><span>Kilometerstand</span><input type="number" name="km" min="0" step="1" inputmode="numeric" value="${v(w.km)}"></label>
              <label class="oh-f vol"><span>Nota (optioneel)</span><input name="nota" maxlength="500"></label></div>
              <p class="oh-mis" hidden></p><div class="oh-knoppen"><button class="btn p" type="submit">Bevestigen</button><button class="btn q" type="button" data-a="stopklaar">Annuleren</button></div></form>`
            : `<div class="oh-knoppen"><button class="btn p sm" type="button" data-klaar="${esc(o.id)}">Gedaan</button><button class="btn q sm" type="button" data-bewerk="${esc(o.id)}">Aanpassen</button><button class="btn q sm" type="button" data-schrap="${esc(o.id)}">Schrappen</button></div>`}</div>`).join('');
      C.innerHTML = `<div class="oh-kop"><div><h3>${esc(w.plaat || w.vin)} · ${esc(`${w.merk} ${w.model}`.trim())}</h3>
          <p class="note">${esc(w.klant ? 'Huurder: ' + w.klant : 'Geen huurder bekend')} · chassisnummer ${esc(w.vin)}</p>
          <p class="note">${esc([w.km != null ? 'Km-stand ' + km(w.km) + (w.km_dag ? ' (' + dag(w.km_dag) + ')' : '') : 'Km-stand onbekend', w.keuring ? 'keuring ' + dag(w.keuring) : 'keuringsdatum onbekend', w.bbt_onderhoud && 'onderhoudsdatum in BBT: ' + dag(w.bbt_onderhoud)].filter(Boolean).join(' · '))}</p></div>
          <button class="btn q" type="button" data-a="sluit">Sluiten</button></div>
        <div class="oh-knoppen"><button class="btn q sm" type="button" data-a="terug">‹ Alle wagens</button></div>
        ${w.aandacht.length ? `<div class="oh-knoppen">${w.aandacht.map(pil).join('')}</div>` : ''}
        ${w.items.length ? `<div class="oh-sec"><h4>Ingepland</h4>${items}</div>` : ''}
        ${formAfspraak(w)}${formBanden(w)}
        ${w.gedaan.length ? `<div class="oh-sec"><h4>Laatst gedaan</h4>${w.gedaan.map(o => `<p class="oh-sub" style="margin:0 0 6px">${esc([dag(o.gedaan_op), o.titel || SOORT[o.soort], o.gedaan_km != null && km(o.gedaan_km), o.uitvoerder].filter(Boolean).join(' · '))}</p>`).join('')}</div>` : ''}`;
    }
    const teken = () => S.vin ? tekenWagen() : tekenLijst();
    const boven = () => { d.scrollTop = 0; };

    async function excel() {
      const K = [
        { t: 'Nummerplaat', x: w => w.plaat }, { t: 'Merk', x: w => w.merk }, { t: 'Model', x: w => w.model }, { t: 'Chassisnummer', x: w => w.vin },
        { t: 'Huurder', x: w => w.klant || '' }, { t: 'Km', x: w => w.km ?? '' }, { t: 'Km gemeten op', x: w => dag(w.km_dag) },
        { t: 'Keuring geldig tot', x: w => dag(w.keuring) }, { t: 'Onderhoudsdatum in BBT', x: w => dag(w.bbt_onderhoud) },
        { t: 'Soort banden', x: w => w.banden ? TYPE[w.banden.type] : '' }, { t: 'Gemonteerd', x: w => w.banden && w.banden.gemonteerd ? GEM[w.banden.gemonteerd] : '' },
        { t: 'Bandenmaat', x: w => (w.banden && w.banden.maat) || '' }, { t: 'Opslag banden', x: w => (w.banden && w.banden.opslag) || '' },
        { t: 'Profiel (mm)', x: w => w.banden && w.banden.profiel_mm != null ? +w.banden.profiel_mm : '' },
        { t: 'Ingepland', x: w => w.items.map(o => [o.titel || SOORT[o.soort], dag(o.op), o.km != null ? km(o.km) : '', o.uitvoerder].filter(Boolean).join(' ')).join('; ') },
        { t: 'Aandacht', x: w => w.aandacht.map(a => a.t).join('; ') }];
      if (window.M2G_EXCEL) await M2G_EXCEL('Onderhoud en banden', K, lijst());
    }
    async function bewaar(form, rpc, p, klaarTekst) {
      if (S.bezig) return;
      S.bezig = true; const knop = form.querySelector('[type=submit]'); knop.disabled = true;
      try { await W().rpc(rpc, p); await laad(); S.bewerk = null; S.klaar = null; teken(); toast(klaarTekst); }
      catch (e) { const m = form.querySelector('.oh-mis'); m.textContent = 'Dat lukte niet: ' + fout(e); m.hidden = false; knop.disabled = false; }
      finally { S.bezig = false; }
    }
    const mis = (form, t) => { const m = form.querySelector('.oh-mis'); m.textContent = t; m.hidden = false; };

    C.onsubmit = e => {
      e.preventDefault();
      const f = e.target, x = Object.fromEntries(new FormData(f).entries());
      if (f.dataset.f === 'afspraak') {
        if (!x.op && !x.km) return mis(f, 'Vul een datum of een kilometerstand in, anders kan ik je niet herinneren.');
        return bewaar(f, 'm2g_onderhoud_bewaar', { p: { ...x, vin: S.vin, id: f.dataset.id || '' } }, f.dataset.id ? 'Aangepast.' : 'Ingepland.');
      }
      if (f.dataset.f === 'klaar') {
        if (x.op > S.data.vandaag) return mis(f, 'Die datum ligt in de toekomst.');
        return bewaar(f, 'm2g_onderhoud_klaar', { p_id: f.dataset.id, p_op: x.op || null, p_km: x.km ? +x.km : null, p_nota: x.nota || null }, 'Afgewerkt.');
      }
      if (f.dataset.f === 'banden') {
        const p = String(x.profiel_mm || '').trim().replace(',', '.');
        if (p && !(+p >= 0 && +p <= 15)) return mis(f, 'Het profiel is een getal tussen 0 en 15 mm.');
        return bewaar(f, 'm2g_banden_bewaar', { p: { ...x, vin: S.vin, profiel_mm: p } }, 'Banden opgeslagen.');
      }
    };
    C.onchange = e => {
      const f = e.target.closest('form'); if (!f) return;
      if (e.target.name === 'type' && f.dataset.f === 'banden') f.querySelector('[data-gem]').hidden = e.target.value !== 'zomer_winter';
      if (e.target.name === 'soort' && e.target.value === 'banden') { const u = f.querySelector('[name=uitvoerder]'); if (!u.value) u.value = PARTNER; }
    };
    C.oninput = e => { if (e.target.id === 'ohZoek') { S.zoek = e.target.value; C.querySelector('#ohRijen').innerHTML = rijen(); } };
    C.onclick = async e => {
      const t = e.target.closest('[data-a],[data-tab],[data-vin],[data-klaar],[data-bewerk],[data-schrap]'); if (!t) return;
      if (t.dataset.a === 'sluit') return d.remove();
      if (!S.data) return;
      if (t.dataset.a === 'terug') { S.vin = ''; S.bewerk = null; S.klaar = null; teken(); return boven(); }
      if (t.dataset.a === 'excel') return excel();
      if (t.dataset.a === 'stopbewerk') { S.bewerk = null; return teken(); }
      if (t.dataset.a === 'stopklaar') { S.klaar = null; return teken(); }
      if (t.dataset.tab) { S.tab = t.dataset.tab; return teken(); }
      if (t.dataset.vin) { S.vin = t.dataset.vin; S.bewerk = null; S.klaar = null; teken(); return boven(); }
      if (t.dataset.klaar) { S.klaar = t.dataset.klaar; S.bewerk = null; return teken(); }
      if (t.dataset.bewerk) { S.bewerk = t.dataset.bewerk; S.klaar = null; teken(); return C.querySelector('form[data-f=afspraak]')?.scrollIntoView({ block: 'center' }); }
      if (t.dataset.schrap) {
        const o = wagen().items.find(x => x.id === t.dataset.schrap);
        if (!await bevestig(`“${o.titel || SOORT[o.soort]}” schrappen? Het blijft bewaard in het logboek.`, { titel: 'Afspraak schrappen', ok: 'Schrappen', gevaar: true })) return;
        try { await W().rpc('m2g_onderhoud_schrap', { p_id: o.id }); await laad(); teken(); toast('Geschrapt.'); } catch (x) { window.M2G_UI && M2G_UI.melding('Dat lukte niet: ' + fout(x)); }
      }
    };

    try { await laad(); teken(); }
    catch (e) { C.innerHTML = `<p>Het onderhoud kon niet geladen worden: ${esc(fout(e))}</p><button class="btn q" type="button" data-a="sluit">Sluiten</button>`; }
  }

  window.M2G_ONDERHOUD_DLG = open;
})();
