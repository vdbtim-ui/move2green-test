/* Beheer › Geld › Bezetting en opbrengst per wagen (enkel beheerder, enkel lezen).
   window.M2G_BEZETTING_DLG() · gegevens: m2g_bezetting(dagen) */
(function () {
  if (window.M2G_BEZETTING_DLG) return;
  const W = () => window.M2G_WEB;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fout = e => String((e && e.message) || e).replace(/^Error:\s*/, '');
  const dag = s => { if (!s) return ''; const [j, m, d] = String(s).slice(0, 10).split('-'); return d ? `${d}/${m}/${j}` : ''; };
  const euro = n => '€ ' + Math.round(+n || 0).toLocaleString('nl-BE');
  const pct = w => w.beschikbaar ? Math.round(100 * w.verhuurd / w.beschikbaar) : null;
  const SORT = {
    laag: ['Laagste bezetting eerst', (a, b) => (pct(a) ?? 101) - (pct(b) ?? 101) || a.opbrengst - b.opbrengst],
    hoog: ['Hoogste bezetting eerst', (a, b) => (pct(b) ?? -1) - (pct(a) ?? -1) || b.opbrengst - a.opbrengst],
    geld: ['Meeste opbrengst eerst', (a, b) => b.opbrengst - a.opbrengst],
    plaat: ['Op nummerplaat', () => 0]
  };

  function css() {
    if (document.getElementById('bzCss')) return;
    const s = document.createElement('style'); s.id = 'bzCss';
    s.textContent = `.m-dlg.bz-dlg{padding:2vh 10px;z-index:55}.m-dlg.bz-dlg>.card.bz-card{width:min(1040px,100%);margin:0}
.bz-kop{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}.bz-kop h3{margin:0;font-size:22px}.bz-kop .note{margin:4px 0 0}
.bz-chips{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 10px}
.bz-chip{min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:none;color:var(--ink);font:600 14px Inter,system-ui,sans-serif;cursor:pointer}.bz-chip.on{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.bz-tegels{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0 0 12px}
.bz-tegel{border:1px solid var(--line);border-radius:14px;padding:12px}.bz-tegel b{display:block;font-size:22px;overflow-wrap:anywhere}.bz-tegel span{font-size:13px;color:var(--mut)}
.bz-balk{display:flex;gap:10px;flex-wrap:wrap;margin:0 0 6px}.bz-balk input,.bz-balk select{font:16px Inter,system-ui,sans-serif;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;min-height:44px;box-sizing:border-box}
.bz-balk input{flex:1 1 180px;min-width:0}.bz-balk select{flex:1 1 180px;min-width:0}
.bz-rij{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1.5fr) minmax(0,.7fr);gap:12px;align-items:center;border-top:1px solid var(--line);padding:12px 2px;font-size:14px}
.bz-rij>div{min-width:0}.bz-rij b{font-size:15px}.bz-sub{color:var(--mut);font-size:13px;overflow-wrap:anywhere}
.bz-meter{height:10px;border-radius:999px;background:rgba(127,127,127,.2);overflow:hidden;margin:0 0 4px}.bz-meter i{display:block;height:100%;background:#37B63F;border-radius:999px}
.bz-geld{text-align:right;font-weight:600;white-space:nowrap}
.bz-voet{border-top:1px solid var(--line);margin-top:8px;padding-top:12px}
@media (max-width:700px){.bz-rij{grid-template-columns:minmax(0,1fr) auto}.bz-rij .bz-midden{grid-column:1/-1;grid-row:2}.bz-tegel b{font-size:18px}.bz-tegel{padding:10px}}`;
    document.head.appendChild(s);
  }

  async function open() {
    css();
    document.getElementById('bzDlg')?.remove();
    const d = document.createElement('div'); d.id = 'bzDlg'; d.className = 'm-dlg bz-dlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Bezetting en opbrengst');
    d.innerHTML = '<div class="card bz-card"><p class="note">Laden…</p></div>'; document.body.appendChild(d);
    const C = d.firstElementChild;
    const S = { data: null, dagen: 90, sort: 'laag', zoek: '', nr: 0 };
    const laad = async () => {
      const nr = ++S.nr;
      const x = await W().rpc('m2g_bezetting', { p_dagen: S.dagen });
      if (nr === S.nr) S.data = x;
      return nr === S.nr;
    };
    function lijst() {
      const q = S.zoek.trim().toLowerCase().replace(/[^a-z0-9 ]/g, '');
      let L = S.data.wagens;
      if (q) L = L.filter(w => `${w.plaat} ${String(w.plaat || '').replace(/[^A-Za-z0-9]/g, '')} ${w.merk} ${w.model} ${w.klant || ''} ${w.vin}`.toLowerCase().replace(/[^a-z0-9 ]/g, '').includes(q));
      return L.slice().sort((a, b) => SORT[S.sort][1](a, b) || String(a.plaat || a.vin).localeCompare(String(b.plaat || b.vin), 'nl'));
    }
    function rijen() {
      const L = lijst();
      if (!L.length) return '<p class="note" style="padding:14px 2px">Niets gevonden.</p>';
      return L.map(w => {
        const p = pct(w);
        return `<div class="bz-rij"><div><b>${esc(w.plaat || w.vin)}</b><div>${esc(`${w.merk} ${w.model}`.trim())}</div><div class="bz-sub">${esc(w.klant || 'Nu niet verhuurd')}</div></div>
          <div class="bz-midden"><div class="bz-meter" aria-hidden="true"><i style="width:${p ?? 0}%"></i></div><div class="bz-sub">${p == null ? 'Nog niet in de vloot in deze periode' : `${p}% · ${w.verhuurd} van ${w.beschikbaar} dagen verhuurd`}</div></div>
          <div class="bz-geld">${euro(w.opbrengst)}</div></div>`;
      }).join('');
    }
    function teken() {
      const x = S.data, W_ = x.wagens;
      const besch = W_.reduce((t, w) => t + w.beschikbaar, 0), verh = W_.reduce((t, w) => t + w.verhuurd, 0), geld = W_.reduce((t, w) => t + +w.opbrengst, 0);
      const vrij = W_.filter(w => !w.klant).length;
      const vroeg = x.facturen_sinds && x.van < x.facturen_sinds;
      C.innerHTML = `<div class="bz-kop"><div><h3>Bezetting en opbrengst</h3><p class="note">${esc(dag(x.van))} t/m ${esc(dag(x.vandaag))}, je eigen wagens.</p></div><button class="btn q" type="button" data-a="sluit">Sluiten</button></div>
        <div class="bz-chips">${[30, 90, 365].map(n => `<button type="button" class="bz-chip${S.dagen === n ? ' on' : ''}" data-d="${n}">${n === 365 ? '12 maanden' : n + ' dagen'}</button>`).join('')}</div>
        <div class="bz-tegels"><div class="bz-tegel"><b>${besch ? Math.round(100 * verh / besch) : 0}%</b><span>bezetting vloot</span></div>
          <div class="bz-tegel"><b>${euro(geld)}</b><span>opbrengst excl. btw</span></div>
          <div class="bz-tegel"><b>${vrij}</b><span>van ${W_.length} nu niet verhuurd</span></div></div>
        ${vroeg ? `<p class="note">Facturen staan pas sinds ${esc(dag(x.facturen_sinds))} in het platform: de opbrengst telt vanaf die dag.</p>` : ''}
        <div class="bz-balk"><input type="search" id="bzZoek" placeholder="Zoek op plaat, merk of huurder" aria-label="Zoek een wagen" value="${esc(S.zoek)}">
          <select id="bzSort" aria-label="Volgorde">${Object.entries(SORT).map(([k, [t]]) => `<option value="${k}"${S.sort === k ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>
          <button class="btn q" type="button" data-a="excel">Excel</button></div>
        <div id="bzRijen">${rijen()}</div>
        <div class="bz-voet"><p class="note">Opbrengst: wat via BBT gefactureerd is voor de verhuur (huur, extra kilometers, schade en kosten), excl. btw, zonder waarborgen en doorgerekende boetes. Bezetting: BBT-contracten, huurders op het platform en korte verhuur met een periode op de factuur.</p>
          <p class="note">Niet aan een wagen te koppelen: ${euro(x.niet_gekoppeld.bedrag)} (${x.niet_gekoppeld.facturen} facturen). Wagens die niet meer in je vloot zitten: ${euro(x.uit_vloot.bedrag)} (${x.uit_vloot.facturen} facturen).</p>
          <p class="note">Ontbreekt er iets bij een wagen? Kijk in BBT of op het contract de nummerplaat, het chassisnummer en de startdatum staan.</p></div>`;
    }
    async function excel() {
      const x = S.data;
      const K = [
        { t: 'Nummerplaat', x: w => w.plaat }, { t: 'Merk', x: w => w.merk }, { t: 'Model', x: w => w.model }, { t: 'Chassisnummer', x: w => w.vin },
        { t: 'Huidige huurder', x: w => w.klant || '' }, { t: 'Periode van', x: () => dag(x.van) }, { t: 'Periode tot', x: () => dag(x.vandaag) },
        { t: 'Dagen in vloot', x: w => w.beschikbaar }, { t: 'Dagen verhuurd', x: w => w.verhuurd }, { t: 'Bezetting %', x: w => pct(w) ?? '' },
        { t: 'Opbrengst excl. btw', x: w => +w.opbrengst }, { t: 'Aantal facturen', x: w => w.facturen }];
      if (window.M2G_EXCEL) await M2G_EXCEL('Bezetting en opbrengst ' + S.dagen + ' dagen', K, lijst());
    }
    C.oninput = e => { if (e.target.id === 'bzZoek') { S.zoek = e.target.value; C.querySelector('#bzRijen').innerHTML = rijen(); } };
    C.onchange = e => { if (e.target.id === 'bzSort') { S.sort = e.target.value; C.querySelector('#bzRijen').innerHTML = rijen(); } };
    C.onclick = async e => {
      const t = e.target.closest('[data-a],[data-d]'); if (!t) return;
      if (t.dataset.a === 'sluit') return d.remove();
      if (!S.data) return;
      if (t.dataset.a === 'excel') return excel();
      if (t.dataset.d) {
        S.dagen = +t.dataset.d; C.querySelectorAll('.bz-chip').forEach(b => b.classList.toggle('on', b === t));
        try { if (await laad()) teken(); } catch (x) { window.M2G_UI && M2G_UI.melding('Dat lukte niet: ' + fout(x)); }
      }
    };
    try { if (await laad()) teken(); }
    catch (e) { C.innerHTML = `<p>De cijfers konden niet geladen worden: ${esc(fout(e))}</p><button class="btn q" type="button" data-a="sluit">Sluiten</button>`; }
  }

  window.M2G_BEZETTING_DLG = open;
})();
