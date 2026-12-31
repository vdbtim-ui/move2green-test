/* Netwerk rond een onderneming: zaakvoerders en verbonden ondernemingen.
   Bron: KBO-pagina's die een medewerker zelf kopieert. Enkel openbare bedrijfsgegevens:
   geen adressen, telefoonnummers of e-mail van personen. Een koppeling op naam is te controleren. */
(function (g) {
  'use strict';
  const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
  const datum = s => {
    const m = String(s || '').match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/i); if (!m) return null;
    const i = MAANDEN.indexOf(m[2].toLowerCase());
    return i < 0 ? null : m[3] + '-' + String(i + 1).padStart(2, '0') + '-' + String(+m[1]).padStart(2, '0');
  };
  const dag = iso => iso ? iso.slice(8) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '';
  const tien = v => { const d = String(v || '').replace(/\D/g, ''); return d.length === 10 ? d : d.length === 9 ? '0' + d : null; };
  const punt = n => n.slice(0, 4) + '.' + n.slice(4, 7) + '.' + n.slice(7);
  const net = s => String(s || '').replace(/\s+/g, ' ').trim();
  /* familienaam en eerste voornaam, zonder accenten */
  const sleutel = (fam, voor) => [fam, String(voor || '').trim().split(/\s+/)[0]].map(x => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]+/g, ' ').trim()).join('|');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LEIDING = /bestuurder|zaakvoerder|dagelijks bestuur|vertegenwoordiger|voorzitter/i;
  const ROL = /^(gedelegeerd bestuurder|bestuurder|vaste vertegenwoordiger|zaakvoerder|persoon belast met (?:het )?dagelijks bestuur|voorzitter[^\t\d]*?|commissaris(?:-revisor)?|vereffenaar|curator|voorlopig bewindvoerder|gerechtsmandataris|oprichter)[\s:]+(.+)$/i;

  /* ---------- KBO-pagina lezen ---------- */
  function stuk(t, label) {
    const m = new RegExp('(^|\\n)[ \\t]*' + label + '[ \\t]*:', 'i').exec(t); if (!m) return '';
    const rest = t.slice(m.index + m[0].length), tot = rest.search(/\n[ \t]*[A-ZÉ][^\n:]{1,45}:/);
    return tot < 0 ? rest.slice(0, 300) : rest.slice(0, tot);
  }
  const eerste = s => net((String(s).split('\n').find(x => x.trim()) || ''));
  const sinds = s => datum((String(s).match(/sinds\s+(\d{1,2}\s+[a-z]+\s+\d{4})/i) || [])[1]);
  const waarde = (t, label) => { const w = eerste(stuk(t, label)); return /^geen gegevens/i.test(w) ? '' : w; };

  function sectie(t, kop, einde) {
    const m = new RegExp('(^|\\n)[ \\t]*' + kop + '[ \\t]*\\n', 'i').exec(t); if (!m) return '';
    const rest = t.slice(m.index + m[0].length), e = rest.search(einde);
    return e < 0 ? rest.slice(0, 6000) : rest.slice(0, e);
  }

  function functies(t) {
    const s = sectie(t, 'Functies', /\n[ \t]*(Ondernemersvaardigheden|Hoedanigheden|Toelatingen|Btw-activiteiten|Financiële gegevens|Linken tussen entiteiten|Externe links)/i);
    const uit = []; let rij = [];
    const BEGINROL = /^(gedelegeerd bestuurder|bestuurder|vaste vertegenwoordiger|zaakvoerder|persoon belast met|voorzitter|commissaris|vereffenaar|curator|voorlopig bewindvoerder|gerechtsmandataris|oprichter)\b/i;
    for (const regel of s.split('\n').map(x => x.trim()).filter(Boolean)) {
      if (BEGINROL.test(regel)) rij = [regel]; else if (rij.length) rij.push(regel); else continue;
      if (!/(^|\s)sinds\s+\d{1,2}\s+[a-z]+\s+\d{4}/i.test(regel)) continue;
      const alles = rij.join('\t'), m = alles.match(/^(.*?)\s*\bsinds\s+(\d{1,2}\s+[a-z]+\s+\d{4})/i); rij = [];
      const r = m && m[1].match(ROL); if (!r) continue;
      const rol = net(r[1]).replace(/^./, c => c.toUpperCase()), wie = net(r[2]), vanaf = datum(m[2]);
      const bedrijf = wie.match(/^(\d{4}\.\d{3}\.\d{3})\b\s*\(?([^)]*)\)?/);
      if (bedrijf) { uit.push({ rol, sinds: vanaf, nr: tien(bedrijf[1]), naam: net(bedrijf[2]) }); continue; }
      const namens = (wie.match(/\((\d{4}\.\d{3}\.\d{3})\)/) || [])[1], kaal = net(wie.replace(/\([^)]*\)/g, ''));
      const [fam, ...voor] = kaal.split(',').map(net), voornaam = voor.join(' ');
      uit.push({ rol, sinds: vanaf, naam: net(voornaam + ' ' + fam), sleutel: sleutel(fam, voornaam), namens: namens ? tien(namens) : null });
    }
    return uit;
  }

  function lees(tekst) {
    const t = String(tekst || '').replace(/\r/g, '').replace(/\u00a0/g, ' ');
    const nr = tien((waarde(t, 'Ondernemingsnummer').match(/[\d.]{10,14}/) || [])[0]);
    const status = waarde(t, 'Status');
    if (!nr || !/^(actief|stopgezet)/i.test(status)) return null;
    const soortE = waarde(t, 'Type entiteit'), naam = waarde(t, 'Naam');
    const e = {
      nr, naam, handelsnaam: waarde(t, 'Commerciële Benaming'), type: /natuurlijk/i.test(soortE) ? 'np' : 'rp',
      rechtsvorm: waarde(t, 'Rechtsvorm'),
      status: /stopgezet/i.test(status) ? 'Stopgezet' : 'Actief', statusSinds: sinds(stuk(t, 'Status')),
      toestand: waarde(t, 'Rechtstoestand'), toestandSinds: sinds(stuk(t, 'Rechtstoestand')),
      begin: datum(waarde(t, 'Begindatum')),
      website: (waarde(t, 'Webadres').match(/^\S+\.\S+/) || [''])[0],
      activiteit: net((t.match(/\d{2}\.\d{3}\s+-\s+([^\n]+)/) || [])[1]),
      bestuur: functies(t), links: []
    };
    if (e.type === 'np' && naam.includes(',')) { const [fam, ...voor] = naam.split(',').map(net); e.sleutel = sleutel(fam, voor.join(' ')); e.naam = net(voor.join(' ') + ' ' + fam); }
    const v = t.match(/Er zijn (\d+) functiehouders/i);
    e.verborgen = v && !e.bestuur.length ? +v[1] : 0;
    const l = sectie(t, 'Linken tussen entiteiten', /\n[ \t]*Externe links/i).replace(/\s+/g, ' ');
    for (const m of l.matchAll(/(\d{4}\.\d{3}\.\d{3})\s*\(([^)]*)\)/g)) e.links.push({ nr: tien(m[1]), naam: net(m[2]), tekst: net(l.slice(Math.max(0, l.lastIndexOf('Deze entiteit', m.index)), m.index + m[0].length + 40)) });
    return e;
  }

  /* ---------- oordeel per onderneming en opbouw van het netwerk ---------- */
  function soort(e) {
    const t = String(e.toestand || '').toLowerCase();
    if (/faillissement/.test(t)) return ['Faillissement', 'rood'];
    if (/ambtshalve|gerechtelijke ontbinding/.test(t)) return ['Ambtshalve of door de rechtbank ontbonden', 'rood'];
    if (/ontbinding|vereffening/.test(t)) return ['Ontbonden of in vereffening', 'oranje'];
    if (/reorganisatie/.test(t)) return ['Gerechtelijke reorganisatie', 'oranje'];
    if (e.status === 'Stopgezet') return ['Stopgezet', 'grijs'];
    return ['Actief', 'groen'];
  }
  function mislukt(e, nu) {
    if (!/faillissement|ontbinding|vereffening|ambtshalve/i.test(e.toestand || '')) return false;
    const d = e.toestandSinds || e.statusSinds;
    return !d || (nu - new Date(d)) / 31557600000 <= 5;
  }
  function bouw(E, hoofd, nu = new Date()) {
    const H = E[hoofd] || null, wie = new Map();
    for (const b of (H ? H.bestuur : [])) {
      if (!LEIDING.test(b.rol)) continue;
      const k = b.sleutel || 'nr' + b.nr, oud = wie.get(k);
      if (oud) { if (!oud.rollen.includes(b.rol)) oud.rollen.push(b.rol); }
      else wie.set(k, { ...b, rollen: [b.rol] });
    }
    /* een vaste vertegenwoordiger hoort bij de vennootschap die hij vertegenwoordigt */
    for (const [k, p] of wie) {
      const firma = p.sleutel && p.namens && wie.get('nr' + p.namens);
      if (firma && p.rollen.every(r => /vaste vertegenwoordiger/i.test(r))) { (firma.vert = firma.vert || []).push(p); wie.delete(k); }
    }
    const rest = Object.values(E).filter(e => e.nr !== hoofd), gekoppeld = new Set();
    const vanPersoon = (e, sl) => (e.type === 'np' && e.sleutel === sl) || e.bestuur.some(b => b.sleutel === sl && LEIDING.test(b.rol));
    const leiding = [...wie.values()].map(p => {
      const zaken = rest.filter(e => p.sleutel ? vanPersoon(e, p.sleutel)
        : e.nr === p.nr || e.bestuur.some(b => b.nr === p.nr) || (p.vert || []).some(v => vanPersoon(e, v.sleutel)));
      zaken.forEach(e => gekoppeld.add(e.nr));
      if (p.nr && !p.naam && E[p.nr]) p.naam = E[p.nr].naam;
      return { ...p, zaken, mislukt: zaken.filter(e => mislukt(e, nu)).length };
    });
    const verbonden = rest.filter(e => gekoppeld.has(e.nr));
    return { hoofd: H, leiding, los: rest.filter(e => !gekoppeld.has(e.nr)), andere: verbonden.length, failliet: verbonden.filter(e => mislukt(e, nu)).length };
  }

  /* ---------- tekenen ---------- */
  const kbo = n => 'https://kbopub.economie.fgov.be/kbopub/toonondernemingps.html?ondernemingsnummer=' + n;
  const staatsblad = n => 'https://www.ejustice.just.fgov.be/cgi_tsv/list.pl?language=nl&btw=' + n + '&page=1';
  /* eenmanszaken op naam zoeken, ook gestopte */
  const zoekEenmanszaak = naam => 'https://kbopub.economie.fgov.be/kbopub/zoeknaamfonetischform.html?searchWord=' + encodeURIComponent(naam) + '&_oudeBenaming=on&pstcdeNPRP=&postgemeente1=&ondNP=true&_ondNP=on&_ondRP=on&rechtsvormFonetic=ALL&vest=true&_vest=on&_filterEnkelActieve=on&actionNPRP=Zoek';
  const link = (t, u) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)} ↗</a>`;

  function kaart(e, o, hoofd) {
    const [status, kleur] = soort(e), s = o.scores && o.scores[e.nr];
    const stop = e.status === 'Stopgezet' || kleur !== 'groen';
    return `<div class="nw-kaart nw-${kleur}${hoofd ? ' nw-hoofd' : ''}">
      <div class="nw-kop"><b>${esc(e.handelsnaam || e.naam)}</b><button type="button" class="nw-x" data-nwweg="${e.nr}" aria-label="${esc(e.naam)} uit het schema halen">×</button></div>
      <div class="nw-chips"><span class="nw-chip">${esc(status)}</span>${s ? `<span class="nw-score">${esc(s)}</span>` : ''}</div>
      <p>${e.type === 'np' ? 'Eenmanszaak' : esc(e.rechtsvorm || 'Onderneming')} · ${punt(e.nr)}</p>
      <p>${e.begin ? 'Opgericht ' + dag(e.begin) : 'Oprichtingsdatum niet op de pagina'}</p>
      ${stop ? `<p class="nw-reden">${e.status === 'Stopgezet' ? 'Gestopt ' + dag(e.statusSinds) : 'Sinds ' + dag(e.toestandSinds)}${e.toestand && !/normale toestand/i.test(e.toestand) ? ' · ' + esc(e.toestand) : ' · reden niet vermeld'}</p>` : ''}
      ${e.activiteit ? `<p>${esc(e.activiteit)}</p>` : ''}
      ${e.links.map(l => `<p>${esc(l.tekst)}</p>`).join('')}
      <div class="nw-acties">${hoofd ? '' : `<button type="button" data-nwscan="${e.nr}">Scan openen</button>`}${link('KBO', kbo(e.nr))}${link('Staatsblad', staatsblad(e.nr))}</div>
    </div>`;
  }
  function persoon(p, o) {
    const rol = p.rollen.join(', ') + (p.sinds ? ' · sinds ' + dag(p.sinds) : '');
    const titel = p.nr ? (p.naam || 'Vennootschap ' + punt(p.nr)) : p.naam;
    const leeg = p.nr ? 'Plak de KBO-pagina van deze vennootschap om ze te zien.' : 'Nog geen ander bedrijf van deze persoon toegevoegd.';
    const actief = p.zaken.filter(e => soort(e)[1] === 'groen').length;
    const tel = p.zaken.length ? `<span class="nw-tel">${p.zaken.length} ${p.zaken.length === 1 ? 'bedrijf' : 'bedrijven'} · ${actief} actief${p.mislukt ? ` · <em>${p.mislukt} failliet of ontbonden</em>` : ''}</span>` : '';
    const zoek = v => link('Zoek eenmanszaak (KBO)', zoekEenmanszaak(v.naam));
    return `<div class="nw-tak">
      <div class="nw-wie"><b>${esc(titel)}</b><span>${esc(rol)}</span>${p.namens ? `<span>namens ${punt(p.namens)}</span>` : ''}
        ${(p.vert || []).map(v => `<span>vertegenwoordigd door ${esc(v.naam)}</span>${zoek(v)}`).join('')}
        ${tel}${p.nr ? link('KBO', kbo(p.nr)) : zoek(p)}</div>
      ${p.zaken.length ? p.zaken.map(e => kaart(e, o)).join('') : `<p class="nw-leeg">${leeg}</p>`}
    </div>`;
  }
  function html(E, hoofd, o = {}) {
    if (!Object.keys(E).length) return '';
    const N = bouw(E, hoofd);
    const boom = N.hoofd ? kaart(N.hoofd, o, true) : '<p class="nw-leeg">De KBO-pagina van dit bedrijf is nog niet geplakt.</p>';
    const verborgen = N.hoofd && N.hoofd.verborgen ? `<p class="nw-leeg">De KBO verbergt ${N.hoofd.verborgen} functiehouders: tik daar op “Toon de functiehouders”, kopieer de pagina opnieuw en plak ze.</p>` : '';
    /* tot drie zaakvoerders naast elkaar (op een smal scherm onder elkaar), meer als lijst */
    const vorm = N.leiding.length > 3 ? ' nw-lijst' : '';
    return `<div class="nw">${boom}${verborgen}
      ${N.leiding.length ? `${vorm ? '' : '<div class="nw-stam"></div>'}<div class="nw-takken${vorm}">${N.leiding.map(p => persoon(p, o)).join('')}</div>` : ''}
      ${N.los.length ? `<h6>Zonder gemeenschappelijke zaakvoerder</h6><div class="nw-takken nw-lijst nw-los">${N.los.map(e => `<div class="nw-tak">${kaart(e, o)}</div>`).join('')}</div>` : ''}
      ${N.leiding.length ? '<p class="nw-voet">Koppelingen gebeuren op naam: kijk na of het om dezelfde persoon gaat.</p>' : ''}</div>`;
  }

  /* knoppen om de zaak zelf online na te kijken; bij een eenmanszaak zonder handelsnaam enkel de bedrijfsvermeldingen op Maps */
  function online(e, naam, stad) {
    const zaak = (e && (e.handelsnaam || e.naam)) || naam; if (!zaak) return [];
    const zoek = encodeURIComponent((zaak + ' ' + (stad || '')).trim()), enkelMaps = e && e.type === 'np' && !e.handelsnaam;
    const L = [['Reviews (Google Maps)', 'https://www.google.com/maps/search/?api=1&query=' + zoek]];
    if (!enkelMaps) L.push(['Google', 'https://www.google.com/search?q=' + encodeURIComponent('"' + zaak + '" ' + (stad || ''))],
      ['Facebook-pagina’s', 'https://www.facebook.com/search/pages?q=' + encodeURIComponent(zaak)],
      ['LinkedIn-bedrijven', 'https://www.linkedin.com/search/results/companies/?keywords=' + encodeURIComponent(zaak)]);
    if (e && e.website) L.unshift(['Website', /^https?:/i.test(e.website) ? e.website : 'https://' + e.website]);
    return L;
  }

  const CSS = `#m2gScan .nw{margin:12px 0 0}
#m2gScan .nw h6{margin:16px 0 8px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--mut)}
#m2gScan .nw-kaart{position:relative;background:#141311;border:1px solid #34322c;border-left:4px solid #5fd068;border-radius:12px;padding:10px 12px;margin:0 0 8px;font-size:13px;min-width:0}
#m2gScan .nw-kaart p{margin:3px 0 0;color:var(--mut);line-height:1.4;overflow-wrap:anywhere}
#m2gScan .nw-kaart.nw-oranje{border-left-color:#E8A13B}#m2gScan .nw-kaart.nw-rood{border-left-color:#E5534B}#m2gScan .nw-kaart.nw-grijs{border-left-color:#8d8880}
#m2gScan .nw-hoofd{border-color:#4a463e;border-left-color:#5fd068;background:#1b1916}
#m2gScan .nw-hoofd.nw-oranje{border-left-color:#E8A13B}#m2gScan .nw-hoofd.nw-rood{border-left-color:#E5534B}#m2gScan .nw-hoofd.nw-grijs{border-left-color:#8d8880}
#m2gScan .nw-kop{display:flex;justify-content:space-between;gap:8px;align-items:flex-start;color:#f3f1ee;font-size:14px}
#m2gScan .nw-x{background:none;border:0;color:var(--mut);font-size:19px;line-height:1;cursor:pointer;padding:0 2px}
#m2gScan .nw-chips{display:flex;flex-wrap:wrap;gap:6px;margin:5px 0 2px}
#m2gScan .nw-chip,#m2gScan .nw-score{font-size:11.5px;font-weight:700;border-radius:999px;padding:2px 9px;background:#26241f;color:#d9d5ce}
#m2gScan .nw-rood .nw-chip{background:rgba(229,83,75,.18);color:#ff9c95}#m2gScan .nw-oranje .nw-chip{background:rgba(232,161,59,.18);color:#f3c37a}#m2gScan .nw-groen .nw-chip{background:rgba(95,208,104,.16);color:#8fe296}
#m2gScan .nw-score{border:1px solid #c9a227;color:#e7c65a;background:none}
#m2gScan .nw-reden{color:#f3c37a!important}#m2gScan .nw-rood .nw-reden{color:#ff9c95!important}
#m2gScan .nw-acties{display:flex;flex-wrap:wrap;gap:10px;margin-top:7px;align-items:center}
#m2gScan .nw-acties a,#m2gScan .nw-wie a{color:#8fe296;font-weight:600;font-size:12.5px;text-decoration:none}
#m2gScan .nw-acties button{background:#26241f;color:#f3f1ee;border:1px solid #4a463e;border-radius:8px;padding:4px 10px;font:600 12.5px inherit;cursor:pointer}
#m2gScan .nw-stam{width:2px;height:12px;margin:-8px auto 0;background:#4a463e}
#m2gScan .nw-takken{display:flex;align-items:flex-start}
#m2gScan .nw-tak{flex:1 1 0;min-width:0;position:relative;padding:16px 5px 0}
#m2gScan .nw-tak::before{content:"";position:absolute;top:0;left:0;right:0;border-top:2px solid #4a463e}
#m2gScan .nw-tak::after{content:"";position:absolute;top:0;left:calc(50% - 1px);height:16px;border-left:2px solid #4a463e}
#m2gScan .nw-tak:first-child::before{left:50%}
#m2gScan .nw-tak:last-child::before{right:50%}
#m2gScan .nw-tak:only-child::before{display:none}
#m2gScan .nw-lijst{display:block;margin:0 0 0 12px;padding:4px 0 0;border-left:2px solid #4a463e}
#m2gScan .nw-lijst .nw-tak{padding:10px 0 0 14px}
#m2gScan .nw-lijst .nw-tak::before{display:block;top:32px;left:0;right:auto;width:12px}
#m2gScan .nw-lijst .nw-tak::after{display:none}
@media (max-width:640px){
#m2gScan .nw-stam{display:none}
#m2gScan .nw-takken{display:block;margin:0 0 0 12px;padding:4px 0 0;border-left:2px solid #4a463e}
#m2gScan .nw-takken .nw-tak{padding:10px 0 0 14px}
#m2gScan .nw-takken .nw-tak::before{display:block;top:32px;left:0;right:auto;width:12px}
#m2gScan .nw-takken .nw-tak::after{display:none}
}
#m2gScan .nw-los{border-left-style:dashed}
#m2gScan .nw-wie~.nw-kaart{margin-left:18px}
#m2gScan .nw-wie{display:flex;flex-direction:column;gap:2px;align-items:center;text-align:center;background:#262420;border:1px solid #5a554b;border-radius:18px;padding:9px 14px;margin:0 0 8px;font-size:13px}
#m2gScan .nw-wie b{color:#f3f1ee}#m2gScan .nw-wie span{color:var(--mut);font-size:12px}
#m2gScan .nw-wie .nw-tel{color:#d9d5ce;font-weight:600}#m2gScan .nw-tel em{font-style:normal;color:#ff9c95}
#m2gScan .nw-leeg{color:var(--mut);font-size:12.5px;margin:0 0 8px}
#m2gScan .nw-voet{color:var(--mut);font-size:12px;margin:10px 0 0}`;

  g.M2G_NETWERK = { lees, bouw, soort, html, online, punt };
  if (typeof document !== 'undefined') { const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); }
})(typeof window !== 'undefined' ? window : globalThis);
