/* Beheer › Website › Nieuwsbrief: opstellen, voorbeeld, proefmail naar rent@, verzenden en opvolgen.
   Verzenden gebeurt door de server (m2g-nieuwsbrief), gespreid; elke mail heeft een uitschrijflink.
   window.M2G_NIEUWSBRIEF() · gebruikt nieuwsbrief-mail.js voor de opmaak. */
(function () {
  if (window.M2G_NIEUWSBRIEF) return;
  const W = () => window.M2G_WEB;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = t => { if (typeof window.toast === 'function') window.toast(t, 3500); else if (window.M2G_UI) M2G_UI.melding(t); };
  const meld = (t, titel) => window.M2G_UI ? M2G_UI.melding(t, { titel }) : Promise.resolve(toast(t));
  const bevestig = (t, o) => window.M2G_UI ? M2G_UI.bevestig(t, o) : Promise.resolve(false);
  const dt = s => { if (!s) return ''; const d = new Date(s); return isNaN(d) ? '' : d.toLocaleString('nl-BE', { timeZone: 'Europe/Brussels', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  const SVG = d => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IC = { plus: SVG('<path d="M12 5v14M5 12h14"/>'), op: SVG('<path d="m6 14 6-6 6 6"/>'), neer: SVG('<path d="m6 10 6 6 6-6"/>'), weg: SVG('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>') };
  const BLOK = { tekst: 'Tekst', foto: 'Foto', wagen: 'Wagen', knop: 'Knop' };
  const STATUS = { concept: 'Concept', verzenden: 'Wordt verzonden', verzonden: 'Verzonden', gestopt: 'Gestopt' };
  const leeg = () => ({ titel: '', intro: '', blokken: [], slot: 'Groeten,\nhet team van Move2Green' });
  const fout = e => String((e && e.message) || e).replace(/^Error:\s*/, '');

  function css() {
    if (document.getElementById('nbCss')) return;
    const s = document.createElement('style'); s.id = 'nbCss';
    s.textContent = `.m-dlg.nb-dlg{padding:2vh 10px;z-index:55}.m-dlg.nb-dlg>.card.nb-card{width:min(1180px,100%);margin:0}
.nb-kop{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}.nb-kop h3{margin:0;font-size:22px}.nb-kop .note{margin:4px 0 0}
.nb-tabs{display:flex;gap:4px;margin:12px 0;border-bottom:1px solid var(--line)}
.nb-tab{background:none;border:0;border-bottom:3px solid transparent;margin-bottom:-1px;padding:8px 14px;font:600 14px Inter,system-ui,sans-serif;color:var(--mut);cursor:pointer}.nb-tab.on{color:var(--ink);border-bottom-color:#37B63F}
.nb-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;align-items:start}
.nb-f{display:flex;flex-direction:column;gap:5px;margin:0 0 12px}.nb-f>span{font-size:13px;color:var(--mut);font-weight:500}
.nb-f input,.nb-f textarea,.nb-f select{font:16px Inter,system-ui,sans-serif;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;width:100%;min-height:44px}
.nb-f textarea{min-height:92px;resize:vertical;line-height:1.45}.nb-f input.mis{border-color:#E5534B}.nb-mis{color:#E5534B;font-size:12.5px}
.nb-blok{border:1px solid var(--line);border-radius:14px;padding:12px 12px 2px;margin:0 0 12px}
.nb-bk{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0 0 8px}.nb-bk b{font-size:14px}
.nb-ik{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:10px;border:1px solid var(--line);background:none;color:var(--ink);cursor:pointer}.nb-ik:disabled{opacity:.35}
.nb-plus{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}
.nb-add{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 14px;border-radius:999px;border:1px dashed var(--line);background:none;color:var(--ink);font:600 14px Inter,system-ui,sans-serif;cursor:pointer}
.nb-voor{position:sticky;top:0}.nb-voor iframe{width:100%;height:640px;border:1px solid var(--line);border-radius:14px;background:#F6F4F1}
.nb-vk{display:flex;justify-content:space-between;gap:8px;font-size:13px;color:var(--mut);margin:0 0 6px}
.nb-aan{border-top:1px solid var(--line);margin-top:6px;padding-top:14px}
.nb-keuze{display:flex;gap:10px;align-items:center;min-height:44px;cursor:pointer}.nb-keuze input{width:20px;height:20px;accent-color:#37B63F;flex:none;margin:0}
.nb-let{border:1px solid rgba(232,161,59,.55);background:rgba(232,161,59,.12);border-radius:12px;padding:10px 12px;margin:10px 0;font-size:14px}
.nb-knoppen{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}.nb-knoppen .btn{flex:1 1 180px;max-width:none}
.nb-rij{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;border-top:1px solid var(--line);padding:12px 0}
.nb-rij:first-child{border-top:0}.nb-rij .note{margin:2px 0 0}
.nb-pil{display:inline-block;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:600;background:rgba(127,127,127,.18);margin-left:6px}.nb-pil.ok{color:#37B63F;background:rgba(55,182,63,.16)}
@media (max-width:860px){.nb-grid{grid-template-columns:1fr}.nb-voor{position:static}.nb-voor iframe{height:520px}}`;
    document.head.appendChild(s);
  }

  async function open() {
    css();
    document.getElementById('nbDlg')?.remove();
    const d = document.createElement('div'); d.id = 'nbDlg'; d.className = 'm-dlg nb-dlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Nieuwsbrief');
    d.innerHTML = '<div class="card nb-card"><p class="note">Laden…</p></div>'; document.body.appendChild(d);
    const C = d.firstElementChild;
    const S = { ov: null, tab: 'schrijf', id: null, onderwerp: '', inhoud: leeg(), groep: 'ingeschreven', filter: 'alle', wagens: null, vuil: false, bezig: false };
    const rpc = (n, p) => W().rpc(n, p);
    const laad = async () => { S.ov = await rpc('m2g_nb_overzicht'); };
    const KLANTGROEP = { rijdt: 'Actieve klanten (rijden nu)', gestopt: 'Klanten die niet meer rijden', klant: 'Alle klanten met een factuur' };
    const aantal = () => { const g = (S.ov && S.ov.groepen) || {}; return S.groep === 'ingeschreven' ? +(g.ingeschreven || 0) : +((g[S.groep] || {})[S.filter] || 0); };

    try { await laad(); } catch (e) { C.innerHTML = `<p>De nieuwsbrief kon niet geladen worden: ${esc(fout(e))}</p><button class="btn q" type="button" data-a="sluit">Sluiten</button>`; C.onclick = ev => { if (ev.target.closest('[data-a="sluit"]')) d.remove(); }; return; }

    let timer = 0;
    const voorbeeld = () => { clearTimeout(timer); timer = setTimeout(toonVoorbeeld, 200); };
    function toonVoorbeeld() {
      const f = C.querySelector('iframe'); if (!f || !window.M2G_NB_MAIL) return;
      const r = M2G_NB_MAIL(S.onderwerp, S.inhoud, { afmeldUrl: 'https://vdbtim-ui.github.io/move2green-test/uitschrijven.html', reden: S.groep });
      f.srcdoc = r.html.replace('<head>', '<head><base target="_blank">');
    }

    const veld = (label, attrs, waarde, soort = 'input', hint = '') => {
      const v = esc(waarde || '');
      return `<label class="nb-f"><span>${label}</span>${soort === 'textarea' ? `<textarea ${attrs} rows="3">${v}</textarea>` : `<input type="text" ${attrs} value="${v}" ${hint ? `placeholder="${esc(hint)}"` : ''}>`}</label>`;
    };
    const linkMis = u => !!String(u || '').trim() && window.M2G_NB_MAIL && !M2G_NB_MAIL.link(u);
    function blokHtml(b, i, n) {
      const a = f => `data-b="${i}" data-f="${f}"`;
      let in_ = '';
      if (b.t === 'tekst') in_ = veld('Tussentitel (mag leeg)', a('kop'), b.kop) + veld('Tekst', a('tekst'), b.tekst, 'textarea');
      if (b.t === 'foto') in_ = (b.url ? `<img src="${esc(b.url)}" alt="" style="width:100%;border-radius:10px;margin:0 0 8px">` : '') +
        `<label class="nb-f"><span>${b.url ? 'Andere foto kiezen' : 'Foto kiezen'}</span><input type="file" accept="image/*" data-up="${i}"></label>` + veld('Onderschrift (mag leeg)', a('bij'), b.bij);
      if (b.t === 'wagen') in_ = `<label class="nb-f"><span>Kies uit voorraad</span><select data-wagen="${i}"><option value="">${S.wagens ? (S.wagens.length ? 'Kies een wagen…' : 'Geen wagens met foto in voorraad') : 'Laden…'}</option>${(S.wagens || []).map(w => `<option value="${esc(w.id)}" ${w.id === b.wagen ? 'selected' : ''}>${esc(w.naam + (w.sub ? ' · ' + w.sub : ''))}</option>`).join('')}</select></label>` +
        (b.foto ? `<img src="${esc(b.foto)}" alt="" style="width:100%;max-height:180px;object-fit:cover;border-radius:10px;margin:0 0 8px">` : '') +
        veld('Naam', a('naam'), b.naam) + veld('Info', a('sub'), b.sub) + veld('Prijs (zelf invullen)', a('prijs'), b.prijs, 'input', 'bv. vanaf € … per maand excl. btw') +
        veld('Tekst op de knop', a('knop'), b.knop) + veld('Link', a('url') + (linkMis(b.url) ? ' class="mis"' : ''), b.url) + (linkMis(b.url) ? '<p class="nb-mis">Deze link werkt niet: begin met https:// of #.</p>' : '');
      if (b.t === 'knop') in_ = veld('Tekst op de knop', a('label'), b.label) + veld('Link', a('url') + (linkMis(b.url) ? ' class="mis"' : ''), b.url, 'input', 'https://… of #aanbod') + (linkMis(b.url) ? '<p class="nb-mis">Deze link werkt niet: begin met https:// of #.</p>' : '');
      return `<div class="nb-blok"><div class="nb-bk"><b>${BLOK[b.t] || ''}</b><div style="display:flex;gap:6px">
        <button type="button" class="nb-ik" data-op="${i}" aria-label="Blok omhoog" ${i === 0 ? 'disabled' : ''}>${IC.op}</button>
        <button type="button" class="nb-ik" data-neer="${i}" aria-label="Blok omlaag" ${i === n - 1 ? 'disabled' : ''}>${IC.neer}</button>
        <button type="button" class="nb-ik" data-weg="${i}" aria-label="Blok verwijderen">${IC.weg}</button></div></div>${in_}</div>`;
    }

    const knopTekst = () => S.ov.echt ? `Verzenden naar ${aantal()}` : 'Verzenden (enkel proef)';
    function ontvangers() {
      const g = S.ov.groepen || {}, k = g[S.groep] || {};
      return `<div class="nb-aan"><h4 style="margin:0 0 6px">Aan wie?</h4>
        <label class="nb-keuze"><input type="radio" name="nbg" value="ingeschreven" ${S.groep === 'ingeschreven' ? 'checked' : ''}><span>Ingeschreven op de nieuwsbrief <b>(${+g.ingeschreven || 0})</b></span></label>
        ${Object.entries(KLANTGROEP).map(([v, l]) => `<label class="nb-keuze"><input type="radio" name="nbg" value="${v}" ${S.groep === v ? 'checked' : ''}><span>${l} <b>(${+((g[v] || {}).alle || 0)})</b></span></label>`).join('')}
        ${KLANTGROEP[S.groep] ? `<label class="nb-f"><span>Welke klanten</span><select data-filter><option value="alle" ${S.filter === 'alle' ? 'selected' : ''}>Allemaal (${+k.alle || 0})</option><option value="particulier" ${S.filter === 'particulier' ? 'selected' : ''}>Particulieren (${+k.particulier || 0})</option><option value="bedrijf" ${S.filter === 'bedrijf' ? 'selected' : ''}>Bedrijven (${+k.bedrijf || 0})</option></select></label>
          <p class="note" style="margin:0">${S.groep === 'klant' ? `Facturen in het platform sinds ${esc(S.ov.facturen_sinds ? dt(S.ov.facturen_sinds).slice(0, 10) : '–')}. ` : S.groep === 'gestopt' ? 'Kijk de lijst eerst na: ook wie na een geschil of wanbetaling stopte, staat erin. ' : ''}Wie niet zelf inschreef, mail je enkel over gelijkaardige diensten, en alleen als die bij de verkoop kon weigeren.</p>` : ''}
        <p class="note" style="margin:8px 0 0">${+S.ov.afgemeld || 0} adres${+S.ov.afgemeld === 1 ? '' : 'sen'} uitgeschreven; die krijgen niets.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button type="button" class="btn sm q" data-xl="ontvangers">Wie krijgt dit (Excel)</button><button type="button" class="btn sm q" data-a="uitadres">Adres nooit meer mailen</button></div>
        ${S.ov.echt ? '' : `<div class="nb-let">Echt verzenden staat uit. Verzenden stuurt nu enkel één proef naar rent@. <button type="button" class="btn sm q" data-a="aan" style="margin-top:8px">Echt verzenden aanzetten</button></div>`}
        <div class="nb-knoppen"><button type="button" class="btn q" data-a="bewaar">Bewaren</button><button type="button" class="btn q" data-a="proef">Proefmail naar rent@</button><button type="button" class="btn p" data-a="verzend">${knopTekst()}</button></div>
        ${S.ov.echt ? '<p class="note" style="margin:10px 0 0">Echt verzenden staat aan. <button type="button" class="btn sm q" data-a="uit">Uitzetten</button></p>' : ''}</div>`;
    }

    function schrijf() {
      const b = S.inhoud.blokken;
      return `<div class="nb-grid"><div>
        ${veld('Onderwerp van de mail', 'data-v="onderwerp" maxlength="150"', S.onderwerp, 'input', 'bv. Nieuw jaar, nieuwe elektrische wagens')}
        ${veld('Titel bovenaan', 'data-v="titel" maxlength="150"', S.inhoud.titel)}
        ${veld('Inleiding', 'data-v="intro"', S.inhoud.intro, 'textarea')}
        ${b.map((x, i) => blokHtml(x, i, b.length)).join('')}
        <div class="nb-plus">${Object.entries(BLOK).map(([t, l]) => `<button type="button" class="nb-add" data-add="${t}">${IC.plus}${l}</button>`).join('')}</div>
        ${veld('Afsluiter', 'data-v="slot"', S.inhoud.slot, 'textarea')}
      </div>
      <div class="nb-voor"><div class="nb-vk"><span>Voorbeeld</span><span>zo komt de mail aan</span></div><iframe title="Voorbeeld van de nieuwsbrief" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe></div></div>
      ${ontvangers()}`;
    }
    function verstuurd() {
      const L = S.ov.brieven || [];
      return L.length ? L.map(x => {
        const wie = { klant: 'Klanten', rijdt: 'Actieve klanten', gestopt: 'Niet meer rijdend' }[x.groep] || 'Ingeschreven';
        const stand = x.status === 'concept' ? 'Bewaard ' + dt(x.bijgewerkt) : `${+x.verzonden || 0} van ${+x.aantal || 0} verzonden${x.fout ? ' · ' + x.fout + ' mislukt' : ''}${x.afgemeld ? ' · ' + x.afgemeld + ' uitgeschreven' : ''}${x.echt ? '' : ' · enkel proef'}`;
        return `<div class="nb-rij"><div style="min-width:0;flex:1 1 220px"><b>${esc(x.onderwerp || '(zonder onderwerp)')}</b><span class="nb-pil${x.status === 'verzonden' ? ' ok' : ''}">${STATUS[x.status] || x.status}</span><p class="note">${wie} · ${stand}${x.gestart ? ' · ' + dt(x.gestart) : ''}</p></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn sm q" data-open="${esc(x.id)}">${x.status === 'concept' ? 'Openen' : 'Kopie maken'}</button>${+x.verzonden || +x.fout ? `<button type="button" class="btn sm q" data-xl="post" data-id="${esc(x.id)}">Excel</button>` : ''}${x.status === 'verzenden' ? `<button type="button" class="btn sm m-red" data-stop="${esc(x.id)}">Stoppen</button>` : ''}</div></div>`;
      }).join('') + (+S.ov.afgemeld ? '<div class="nb-rij"><button type="button" class="btn sm q" data-xl="uit">Uitgeschreven adressen (Excel)</button></div>' : '')
        : '<p class="note">Nog niets bewaard of verzonden.</p>' + (+S.ov.afgemeld ? '<button type="button" class="btn sm q" data-xl="uit">Uitgeschreven adressen (Excel)</button>' : '');
    }

    function teken() {
      const n = (S.ov.brieven || []).length;
      C.innerHTML = `<div class="nb-kop"><div><h3>Nieuwsbrief</h3><p class="note">Schrijf, bekijk het voorbeeld, stuur een proef en verstuur.</p></div><button class="btn q sm" type="button" data-a="sluit">Sluiten</button></div>
        <div class="nb-tabs"><button type="button" class="nb-tab${S.tab === 'schrijf' ? ' on' : ''}" data-tab="schrijf">${S.id ? 'Bewerken' : 'Opstellen'}</button><button type="button" class="nb-tab${S.tab === 'lijst' ? ' on' : ''}" data-tab="lijst">Overzicht (${n})</button></div>
        ${S.tab === 'schrijf' ? schrijf() : verstuurd()}`;
      if (S.tab === 'schrijf') toonVoorbeeld();
    }

    const inhoudLeeg = () => { const c = S.inhoud, r = window.M2G_NB_MAIL ? M2G_NB_MAIL('', c, {}) : null; return !String(c.titel || '').trim() && !String(c.intro || '').trim() && !(c.blokken || []).length && !!r; };
    async function bewaar(stil) {
      if (!S.onderwerp.trim()) { await meld('Vul eerst een onderwerp in.', 'Nog niet bewaard'); return false; }
      S.id = await rpc('m2g_nb_bewaar', { p_id: S.id, p_onderwerp: S.onderwerp.trim(), p_inhoud: S.inhoud, p_groep: S.groep, p_filter: S.filter });
      S.vuil = false; await laad(); if (!stil) { toast('Bewaard.'); teken(); }
      return true;
    }
    async function klaarOmTeSturen() {
      if (inhoudLeeg()) { await meld('De nieuwsbrief is nog leeg.', 'Nog niet klaar'); return false; }
      if ((S.inhoud.blokken || []).some(b => (b.t === 'knop' || b.t === 'wagen') && linkMis(b.url))) { await meld('Eén van de links werkt niet.', 'Nog niet klaar'); return false; }
      return bewaar(true);
    }
    async function proef() {
      if (!(await klaarOmTeSturen())) return;
      await rpc('m2g_nb_proef', { p_id: S.id });
      await meld('De proefmail vertrekt naar rent@move2green.be, meestal binnen enkele minuten.', 'Proefmail onderweg'); teken();
    }
    async function verzend() {
      if (!(await klaarOmTeSturen())) return;
      const n = aantal(), echt = !!S.ov.echt;
      if (!n) { await meld('In deze groep zit nog niemand.', 'Niet verzonden'); return; }
      const ok = await bevestig(echt ? `“${S.onderwerp.trim()}” gaat naar ${n} ${n === 1 ? 'ontvanger' : 'ontvangers'}. Wat vertrokken is, kan je niet terughalen.` : `Echt verzenden staat uit: er gaat enkel één proef naar rent@ (niet naar de ${n} ontvangers).`, { titel: echt ? 'Nu verzenden?' : 'Proef verzenden?', ok: echt ? `Verzenden naar ${n}` : 'Proef verzenden' });
      if (!ok) return;
      const r = await rpc('m2g_nb_verzend', { p_id: S.id, p_aantal: n });
      S.id = null; S.onderwerp = ''; S.inhoud = leeg(); S.tab = 'lijst'; await laad(); teken();
      await meld(r && r.echt ? `De server verstuurt ze nu, gespreid. Je volgt het in het overzicht.` : 'Enkel de proef naar rent@ staat klaar.', 'Gestart');
    }
    const BRON = { link: 'uitschrijflink', hand: 'met de hand', uitschrijflink: 'uitschrijflink', klant: 'klantzone', uitnodiging: 'uitnodiging', account: 'account' };
    async function excel(wat, id) {
      const R = (await rpc('m2g_nb_lijst', { p_wat: wat, p_id: id || null, p_groep: S.groep, p_filter: S.filter })) || [];
      if (!R.length) { await meld('Deze lijst is leeg.', 'Niets te exporteren'); return; }
      const K = wat === 'ontvangers' ? [{ k: 'email', t: 'E-mail' }, { k: 'naam', t: 'Naam' }, { k: 'bedrijf', t: 'Bedrijf' }, { k: 'type', t: 'Type' }]
        : wat === 'post' ? [{ k: 'email', t: 'E-mail' }, { t: 'Status', x: r => ({ wacht: 'Wacht', bezig: 'Bezig', verzonden: 'Verzonden', fout: 'Mislukt', geschrapt: 'Niet verzonden' }[r.status] || r.status) }, { t: 'Verzonden op', x: r => dt(r.verzonden) }, { t: 'Reden van mislukken', x: r => r.fout || '' }, { t: 'Uitgeschreven op', x: r => dt(r.uitgeschreven) }]
        : [{ k: 'email', t: 'E-mail' }, { t: 'Uitgeschreven op', x: r => dt(r.op) }, { t: 'Via', x: r => BRON[r.bron] || r.bron || '' }];
      if (window.M2G_EXCEL) await M2G_EXCEL(wat === 'ontvangers' ? 'Nieuwsbrief ontvangers' : wat === 'post' ? 'Nieuwsbrief verzending' : 'Nieuwsbrief uitgeschreven', K, R);
    }
    async function uitAdres() {
      const a = window.M2G_UI ? await M2G_UI.invoer('Wie via mail of telefoon laat weten dat hij niets meer wil, zet je hier op de uitschrijflijst.', '', { titel: 'Adres nooit meer mailen', label: 'E-mailadres', type: 'email', ok: 'Uitschrijven' }) : null;
      if (!a || !a.trim()) return;
      await rpc('m2g_nb_uit', { p_email: a.trim() }); await laad(); teken(); toast('Op de uitschrijflijst gezet.');
    }
    async function echtZet(aan) {
      if (aan && !(await bevestig('Vanaf nu gaat “Verzenden” echt naar je klanten. De gewone automatische mails blijven zoals ze zijn.', { titel: 'Echt verzenden aanzetten?', ok: 'Aanzetten' }))) return;
      await rpc('m2g_nb_echt', { p_aan: aan }); await laad(); teken();
    }
    async function openBrief(id) {
      const b = await rpc('m2g_nb_haal', { p_id: id });
      S.id = b.status === 'concept' ? b.id : null; S.onderwerp = b.onderwerp || ''; S.inhoud = Object.assign(leeg(), b.inhoud || {}); S.groep = b.groep || 'ingeschreven'; S.filter = b.filter || 'alle'; S.tab = 'schrijf';
      if (S.inhoud.blokken.some(x => x.t === 'wagen')) laadWagens();
      teken();
    }
    async function laadWagens() {
      if (S.wagens) return;
      try { S.wagens = (await rpc('m2g_nb_wagens')) || []; } catch (e) { S.wagens = []; }
      if (S.tab === 'schrijf') teken();
    }
    // foto verkleinen (max 1200 px breed) en in de openbare fotomap zetten, zodat ze in de mail getoond wordt
    async function zetFoto(i, bestand) {
      if (!bestand) return;
      toast('Foto wordt opgeladen…');
      const beeld = await createImageBitmap(bestand), k = Math.min(1, 1200 / beeld.width), c = document.createElement('canvas');
      c.width = Math.round(beeld.width * k); c.height = Math.round(beeld.height * k); c.getContext('2d').drawImage(beeld, 0, 0, c.width, c.height);
      const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.85));
      const pad = 'nieuwsbrief/' + Array.from(crypto.getRandomValues(new Uint8Array(12)), x => x.toString(16).padStart(2, '0')).join('') + '.jpg';
      const { error } = await W().sb.storage.from('m2g-fotos').upload(pad, blob, { contentType: 'image/jpeg', upsert: false });
      if (error) throw new Error(error.message);
      if (S.inhoud.blokken[i]) { S.inhoud.blokken[i].url = W().SB + '/storage/v1/object/public/m2g-fotos/' + pad; S.vuil = true; teken(); }
    }

    const vang = async fn => { if (S.bezig) return; S.bezig = true; try { await fn(); } catch (e) { await meld(fout(e), 'Dat lukte niet'); } finally { S.bezig = false; } };
    C.addEventListener('input', e => {
      const t = e.target;
      if (t.dataset.v) { if (t.dataset.v === 'onderwerp') S.onderwerp = t.value; else S.inhoud[t.dataset.v] = t.value; S.vuil = true; voorbeeld(); return; }
      if (t.dataset.b !== undefined) { const b = S.inhoud.blokken[+t.dataset.b]; if (b) { b[t.dataset.f] = t.value; S.vuil = true; t.classList.toggle('mis', t.dataset.f === 'url' && linkMis(t.value)); voorbeeld(); } }
    });
    C.addEventListener('change', e => {
      const t = e.target;
      if (t.name === 'nbg') { S.groep = t.value; teken(); return; }
      if (t.matches('[data-filter]')) { S.filter = t.value; teken(); return; }
      if (t.matches('[data-up]')) { vang(() => zetFoto(+t.dataset.up, t.files && t.files[0])); return; }
      if (t.matches('[data-wagen]')) {
        const b = S.inhoud.blokken[+t.dataset.wagen], w = (S.wagens || []).find(x => x.id === t.value);
        if (b && w) { Object.assign(b, { wagen: w.id, naam: w.naam, sub: w.sub || '', foto: w.foto || '', url: w.url || '', knop: b.knop || 'Bekijk deze wagen' }); S.vuil = true; teken(); }
      }
    });
    C.addEventListener('click', e => {
      const el = e.target.closest('button'); if (!el) return;
      const ds = el.dataset, L = S.inhoud.blokken;
      if (ds.a === 'sluit') { vang(async () => { if (S.vuil && !(await bevestig('Wat je nog niet bewaarde, gaat verloren.', { titel: 'Sluiten zonder bewaren?', ok: 'Sluiten' }))) return; d.remove(); }); return; }
      if (ds.tab) { S.tab = ds.tab; teken(); return; }
      if (ds.add) { L.push(ds.add === 'knop' ? { t: 'knop', label: 'Bekijk ons aanbod', url: '#aanbod' } : ds.add === 'wagen' ? { t: 'wagen', knop: 'Bekijk deze wagen' } : { t: ds.add }); S.vuil = true; if (ds.add === 'wagen') laadWagens(); teken(); return; }
      if (ds.weg !== undefined) { L.splice(+ds.weg, 1); S.vuil = true; teken(); return; }
      if (ds.op !== undefined || ds.neer !== undefined) { const i = +(ds.op ?? ds.neer), j = ds.op !== undefined ? i - 1 : i + 1; if (L[j]) { [L[i], L[j]] = [L[j], L[i]]; S.vuil = true; teken(); } return; }
      if (ds.a === 'bewaar') { vang(() => bewaar()); return; }
      if (ds.a === 'proef') { vang(proef); return; }
      if (ds.a === 'verzend') { vang(verzend); return; }
      if (ds.a === 'aan' || ds.a === 'uit') { vang(() => echtZet(ds.a === 'aan')); return; }
      if (ds.xl) { vang(() => excel(ds.xl, ds.id)); return; }
      if (ds.a === 'uitadres') { vang(uitAdres); return; }
      if (ds.open) { vang(async () => { if (S.vuil && !(await bevestig('Wat je nog niet bewaarde, gaat verloren.', { titel: 'Andere openen?', ok: 'Openen' }))) return; await openBrief(ds.open); S.vuil = false; }); return; }
      if (ds.stop) { vang(async () => { if (!(await bevestig('Wat al vertrokken is, blijft vertrokken. De rest wordt niet meer verstuurd.', { titel: 'Verzenden stoppen?', ok: 'Stoppen', gevaar: true }))) return; await rpc('m2g_nb_stop', { p_id: ds.stop }); await laad(); teken(); }); }
    });
    teken();
  }

  window.M2G_NIEUWSBRIEF = open;
})();
