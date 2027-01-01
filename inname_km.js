/* Beheer › Geld › Kilometers bij inname (geld-rechten). Voorstel per inname; er wordt niets gefactureerd.
   window.M2G_INNAMEKM_DLG() · gegevens: m2g_inname_km(), m2g_inname_km_bewaar(p) */
(function () {
  if (window.M2G_INNAMEKM_DLG) return;
  const W = () => window.M2G_WEB;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fout = e => String((e && e.message) || e).replace(/^Error:\s*/, '');
  const dag = s => { if (!s) return ''; const [j, m, d] = String(s).slice(0, 10).split('-'); return d ? `${d}/${m}/${j}` : ''; };
  const kmt = n => Math.round(+n).toLocaleString('nl-BE') + ' km';
  const euro = n => '€\u00a0' + (+n).toLocaleString('nl-BE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const getal = v => { const s = String(v ?? '').trim().replace(/[€\s]/g, ''); if (!s) return null; const n = parseFloat(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s); return isNaN(n) ? NaN : n; };
  const km = v => { const s = String(v ?? '').replace(/[.\s]/g, '').trim(); if (!s) return null; return /^\d{1,7}$/.test(s) ? +s : NaN; };
  const STATUS = { open: 'Na te kijken', te_factureren: 'Te factureren', gefactureerd: 'Gefactureerd', niets: 'Niets aan te rekenen' };

  function css() {
    if (document.getElementById('ikCss')) return;
    const s = document.createElement('style'); s.id = 'ikCss';
    s.textContent = `.m-dlg.ik-dlg{padding:2vh 10px;z-index:55}.m-dlg.ik-dlg>.card.ik-card{width:min(860px,100%);margin:0}
.ik-kop{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}.ik-kop h3{margin:0;font-size:22px}.ik-kop .note{margin:4px 0 0}
.ik-chips{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 10px}
.ik-chip{min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:none;color:var(--ink);font:600 14px Inter,system-ui,sans-serif;cursor:pointer}.ik-chip.on{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.ik-balk{display:flex;gap:10px;margin:0 0 4px}.ik-balk input{flex:1;min-width:0}
.ik-dlg input,.ik-dlg select{font:16px Inter,system-ui,sans-serif;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:12px;padding:9px 12px;min-height:44px;box-sizing:border-box;width:100%}
.ik-rij{border:1px solid var(--line);border-radius:16px;padding:14px;margin-top:12px}
.ik-rij h4{margin:0;font-size:16px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}.ik-sub{color:var(--mut);font-size:13px;margin:3px 0 0;overflow-wrap:anywhere}
.ik-lbl{font-size:12px;border-radius:999px;padding:2px 10px;border:1px solid var(--line);white-space:nowrap}
.ik-velden{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin:10px 0 0}.ik-velden label{font-size:12.5px;color:var(--mut);display:block}.ik-velden input,.ik-velden select{margin-top:4px}
.ik-hint{font-size:13px;color:var(--mut);margin:8px 0 0;overflow-wrap:anywhere}.ik-hint button{font:inherit;background:none;border:0;color:inherit;text-decoration:underline;cursor:pointer;padding:0}
.ik-uit{margin:10px 0 0;padding:10px 12px;border-radius:12px;background:rgba(127,127,127,.12);font-size:14.5px}.ik-uit b{font-size:16px}
.ik-knop{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 0}.ik-knop input{flex:1 1 200px;width:auto}
@media (max-width:700px){.ik-velden{grid-template-columns:1fr 1fr}.ik-knop .btn{flex:1 1 40%}}`;
    document.head.appendChild(s);
  }

  // zelfde telling als op de server: begonnen maanden tussen aflevering en inname
  function maanden(van, tot) {
    const [y1, m1, d1] = van.split('-').map(Number), [y2, m2, d2] = tot.split('-').map(Number);
    return Math.max(1, (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0) + (d2 !== d1 ? 1 : 0));
  }
  function reken(r, e) {
    const uit = km(e.km_uit), inn = km(e.km_in), t = getal(e.toegelaten), p = getal(e.prijs);
    const gereden = uit != null && inn != null && !isNaN(uit) && !isNaN(inn) && inn >= uit ? inn - uit : null;
    let totaal = null;
    if (t != null && !isNaN(t) && e.eenheid) {
      if (e.eenheid === 'periode') totaal = t;
      else if (r.datum && r.datum_uit && r.datum >= r.datum_uit) totaal = e.eenheid === 'jaar' ? Math.round(t * Math.max(1, r.dagen || 1) / 365) : t * maanden(r.datum_uit, r.datum);
    }
    const extra = gereden != null && totaal != null ? Math.max(0, gereden - totaal) : null;
    return { uit, inn, gereden, totaal, extra, prijs: p != null && !isNaN(p) ? p : null };
  }
  const uitslag = (r, e) => {
    const x = reken(r, e);
    if (Number.isNaN(x.uit) || Number.isNaN(x.inn)) return 'Vul de kilometerstanden in als gewone getallen.';
    if (x.uit != null && x.inn != null && x.inn < x.uit) return 'De km-stand bij inname is lager dan bij aflevering: kijk ze na.';
    if (x.gereden == null) return 'Vul beide kilometerstanden in.';
    if (x.totaal == null) return `<b>${kmt(x.gereden)}</b> gereden. Vul de toegelaten kilometers uit het contract in.`;
    if (x.extra === 0) return `<b>${kmt(x.gereden)}</b> gereden, ${kmt(x.totaal)} toegelaten: <b>binnen de kilometers</b>.`;
    const b = x.prijs ? Math.round(x.extra * x.prijs * 100) / 100 : null;
    return `<b>${kmt(x.gereden)}</b> gereden, ${kmt(x.totaal)} toegelaten: <b>${kmt(x.extra)} te veel</b>` + (b == null ? '. Vul de prijs per km in.' : ` = <b>${euro(b)}</b> excl. btw (${euro(Math.round(b * 121) / 100)} incl.)`);
  };
  const velden = r => ({ km_uit: r.km_uit ?? '', km_in: r.km_in ?? '', toegelaten: r.toegelaten ?? '', eenheid: r.eenheid || '', prijs: r.prijs ?? '', nota: r.nota || '' });

  async function open() {
    css();
    document.getElementById('ikDlg')?.remove();
    const d = document.createElement('div'); d.id = 'ikDlg'; d.className = 'm-dlg ik-dlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Kilometers bij inname');
    d.innerHTML = '<div class="card ik-card"><p class="note">Laden…</p></div>'; document.body.appendChild(d);
    const C = d.firstElementChild;
    const S = { L: [], chip: 'open', zoek: '', E: {} };
    const laad = async () => { S.L = await W().rpc('m2g_inname_km') || []; };
    const klant = r => (r.platform && r.platform.klant) || (r.bbt && r.bbt.klant) || r.bestuurder || '';
    const lijst = () => {
      const q = S.zoek.trim().toLowerCase().replace(/[^a-z0-9 ]/g, '');
      return S.L.filter(r => (S.chip === 'alle' || r.status === S.chip) && (!q || `${r.plaat} ${String(r.plaat).replace(/[^A-Z0-9]/gi, '')} ${klant(r)} ${r.wagen} ${r.nr || ''}`.toLowerCase().replace(/[^a-z0-9 ]/g, '').includes(q)));
    };
    function kaart(r) {
      const e = S.E[r.form] || (S.E[r.form] = velden(r));
      const kop = `<h4><span>${esc(r.plaat || '?')} · ${esc(r.wagen || '')}</span><span class="ik-lbl">${esc(STATUS[r.status] || r.status)}</span></h4>
        <div class="ik-sub">${esc(klant(r))}</div>
        <div class="ik-sub">${esc(r.nr || 'Inname')} op ${esc(dag(r.datum))}${r.datum_uit ? ` · afgeleverd ${esc(dag(r.datum_uit))}${r.dagen ? ` (${r.dagen} ${r.dagen === 1 ? 'dag' : 'dagen'})` : ''}` : ' · afleverdatum onbekend'}</div>`;
      if (r.platform) {
        const x = reken(r, e);
        return `<div class="ik-rij" data-f="${esc(r.form)}">${kop}
          <p class="ik-hint">Platformcontract ${esc(r.platform.nummer || '')}${x.gereden != null ? ` · ${kmt(x.gereden)} gereden` : ''}. Extra kilometers en schade reken je af via de eindafrekening.</p>
          <div class="ik-knop">${r.platform.afrekening ? '<span class="ik-lbl">Al afgerekend of afgesloten</span>' : '<button type="button" class="btn p" data-a="afreken">Eindafrekening openen</button>'}${r.status === 'open' ? '<button type="button" class="btn q" data-st="niets">Niets aan te rekenen</button>' : '<button type="button" class="btn q" data-st="open">Terug openzetten</button>'}</div></div>`;
      }
      const i = (k, t, ph, mode) => `<label>${t}<input data-k="${k}" inputmode="${mode}" value="${esc(e[k])}" placeholder="${ph}"></label>`;
      return `<div class="ik-rij" data-f="${esc(r.form)}">${kop}
        <div class="ik-velden">${i('km_uit', 'Km bij aflevering', 'vul in', 'numeric')}${i('km_in', 'Km bij inname', 'vul in', 'numeric')}${i('toegelaten', 'Toegelaten km', 'uit het contract', 'numeric')}
          <label>Geldt<select data-k="eenheid"><option value="">kies</option>${[['periode', 'voor de hele periode'], ['jaar', 'per jaar'], ['maand', 'per maand']].map(([k, t]) => `<option value="${k}"${e.eenheid === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
          ${i('prijs', 'Prijs per extra km, excl. btw (€)', 'uit het contract', 'decimal')}</div>
        ${r.onthouden ? '<p class="ik-hint">Toegelaten km overgenomen van een vorige inname van dit contract.</p>' : ''}
        ${r.bbt && r.bbt.kmtekst ? `<p class="ik-hint">Uit het BBT-contract: “${esc(r.bbt.kmtekst)}”</p>` : ''}
        ${r.bbt && r.bbt.prijs_gefactureerd ? `<p class="ik-hint">Eerder gefactureerd op dit contract: € ${esc(String(r.bbt.prijs_gefactureerd).replace('.', ','))} per km. <button type="button" data-a="prijs">Overnemen</button></p>` : ''}
        ${!r.bbt ? '<p class="ik-hint">Geen BBT-contract op deze nummerplaat gevonden.</p>' : ''}
        <div class="ik-uit" aria-live="polite">${uitslag(r, e)}</div>
        <div class="ik-knop"><input data-k="nota" value="${esc(e.nota)}" placeholder="Nota (bv. factuurnummer)" aria-label="Nota">
          <button type="button" class="btn q" data-a="bewaar">Bewaar</button>
          ${r.status !== 'te_factureren' ? '<button type="button" class="btn p" data-st="te_factureren">Te factureren</button>' : '<button type="button" class="btn p" data-st="gefactureerd">Gefactureerd</button>'}
          ${r.status === 'open' || r.status === 'te_factureren' ? '<button type="button" class="btn q" data-st="niets">Niets aan te rekenen</button>' : '<button type="button" class="btn q" data-st="open">Terug openzetten</button>'}</div></div>`;
    }
    function rijen() {
      const L = lijst();
      return L.length ? L.map(kaart).join('') : `<p class="note" style="padding:14px 2px">${S.chip === 'open' ? 'Niets meer na te kijken.' : 'Niets gevonden.'}</p>`;
    }
    function teken() {
      const n = k => S.L.filter(r => k === 'alle' || r.status === k).length;
      C.innerHTML = `<div class="ik-kop"><div><h3>Kilometers bij inname</h3><p class="note">Per inname: gereden, toegelaten en te veel. Er wordt niets automatisch gefactureerd.</p></div><button class="btn q" type="button" data-a="sluit">Sluiten</button></div>
        <div class="ik-chips">${[['open', 'Na te kijken'], ['te_factureren', 'Te factureren'], ['alle', 'Alles']].map(([k, t]) => `<button type="button" class="ik-chip${S.chip === k ? ' on' : ''}" data-c="${k}">${t} (${n(k)})</button>`).join('')}</div>
        <div class="ik-balk"><input type="search" id="ikZoek" placeholder="Zoek plaat of klant" aria-label="Zoek een inname" value="${esc(S.zoek)}"><button class="btn q" type="button" data-a="excel">Excel</button></div>
        <div id="ikRijen">${rijen()}</div>`;
    }
    async function excel() {
      const K = [
        { t: 'Inname', x: r => r.nr || '' }, { t: 'Datum inname', x: r => dag(r.datum) }, { t: 'Datum aflevering', x: r => dag(r.datum_uit) }, { t: 'Nummerplaat', x: r => r.plaat }, { t: 'Wagen', x: r => r.wagen },
        { t: 'Klant', x: r => klant(r) }, { t: 'Contract', x: r => (r.platform && r.platform.nummer) || (r.bbt ? 'BBT ' + r.bbt.contract : '') },
        { t: 'Km aflevering', x: r => r.km_uit ?? '' }, { t: 'Km inname', x: r => r.km_in ?? '' }, { t: 'Gereden km', x: r => r.gereden ?? '' }, { t: 'Toegelaten km', x: r => r.totaal_toegelaten ?? '' },
        { t: 'Extra km', x: r => r.extra ?? '' }, { t: 'Prijs per km excl. btw', x: r => r.prijs ?? '' }, { t: 'Bedrag excl. btw', x: r => r.extra > 0 && r.prijs ? Math.round(r.extra * r.prijs * 100) / 100 : '' },
        { t: 'Status', x: r => STATUS[r.status] || r.status }, { t: 'Nota', x: r => r.nota || '' }];
      if (window.M2G_EXCEL) await M2G_EXCEL('Kilometers bij inname', K, lijst());
    }
    const vorm = r => {
      const e = S.E[r.form], uit = km(e.km_uit), inn = km(e.km_in), t = getal(e.toegelaten), p = getal(e.prijs);
      if (Number.isNaN(uit) || Number.isNaN(inn)) throw new Error('Vul de kilometerstanden in als gewone getallen.');
      if (Number.isNaN(t) || (t != null && (t < 0 || t > 1000000))) throw new Error('Vul de toegelaten kilometers in als getal.');
      if (Number.isNaN(p) || (p != null && (p < 0 || p > 10))) throw new Error('Vul de prijs per km in, bv. 0,35.');
      if (t != null && !e.eenheid) throw new Error('Kies of de toegelaten km voor de hele periode, per jaar of per maand gelden.');
      const o = { form_id: r.form, nota: e.nota };
      if (r.bbt) o.contract_id = String(r.bbt.contract);
      if (!r.platform) {
        o.toegelaten = t == null ? '' : String(t); o.eenheid = e.eenheid; o.prijs = p == null ? '' : String(p);
        // alleen wat zelf aangepast werd, zodat de documenten de bron blijven
        if (uit !== (r.km_uit ?? null)) o.km_uit = uit == null ? '' : String(uit);
        if (inn !== (r.km_in ?? null)) o.km_in = inn == null ? '' : String(inn);
      }
      return o;
    };
    const rij = el => S.L.find(r => r.form === el.closest('.ik-rij').dataset.f);
    const bewaar = async (r, status) => {
      const o = vorm(r);
      if (status) o.status = status;
      await W().rpc('m2g_inname_km_bewaar', { p: o });
      await laad(); delete S.E[r.form]; teken();
      window.M2G_WERK_BADGE && M2G_WERK_BADGE(true);
    };
    C.oninput = ev => {
      const t = ev.target;
      if (t.id === 'ikZoek') { S.zoek = t.value; C.querySelector('#ikRijen').innerHTML = rijen(); return; }
      if (!t.dataset.k) return;
      const r = rij(t), e = S.E[r.form]; e[t.dataset.k] = t.value;
      const u = t.closest('.ik-rij').querySelector('.ik-uit'); if (u) u.innerHTML = uitslag(r, e);
    };
    C.onchange = ev => { if (ev.target.dataset.k === 'eenheid') C.oninput(ev); };
    C.onclick = async ev => {
      const t = ev.target.closest('button'); if (!t) return;
      if (t.dataset.a === 'sluit') return d.remove();
      if (t.dataset.c) { S.chip = t.dataset.c; return teken(); }
      if (t.dataset.a === 'excel') return excel();
      const r = t.closest('.ik-rij') && rij(t); if (!r) return;
      if (t.dataset.a === 'afreken') { d.remove(); window.M2G_AFREKENING && M2G_AFREKENING(r.platform.pad); return; }
      if (t.dataset.a === 'prijs') { S.E[r.form].prijs = String(r.bbt.prijs_gefactureerd).replace('.', ','); C.querySelector('#ikRijen').innerHTML = rijen(); return; }
      if (t.dataset.a !== 'bewaar' && !t.dataset.st) return;
      t.disabled = true;
      try {
        if (t.dataset.st === 'te_factureren' && !r.platform) { const x = reken(r, S.E[r.form]); if (!(x.extra > 0 && x.prijs > 0) && !await M2G_UI.bevestig('Er is nog geen bedrag berekend. Toch op “Te factureren” zetten?', { titel: 'Te factureren', ok: 'Toch zetten' })) { t.disabled = false; return; } }
        await bewaar(r, t.dataset.st);
        if (t.dataset.a === 'bewaar') window.M2G_UI && M2G_UI.melding('Bewaard.', { soort: 'ok' });
      } catch (x) { t.disabled = false; window.M2G_UI && M2G_UI.melding(fout(x), { soort: 'let' }); }
    };
    try { await laad(); teken(); }
    catch (e) { C.innerHTML = `<p>De innames konden niet geladen worden: ${esc(fout(e))}</p><button class="btn q" type="button" data-a="sluit">Sluiten</button>`; }
  }

  window.M2G_INNAMEKM_DLG = open;
})();
