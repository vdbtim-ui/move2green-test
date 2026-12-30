/* Move2Green – het huurcontract netjes opgemaakt: op het scherm, bij het printen en als pdf.
   De tekst blijft exact de (getekende) contracttekst; hier komt enkel opmaak bij:
   titel, partijen in twee vakken, genummerde artikels, de digitale huurvoorwaarden in een eigen kader,
   de twee handtekeningen en het ondertekeningsbewijs. */
(() => {
  'use strict';
  const KOP = /^(\d{1,2})\. ([A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þ0-9 ,'’()/\-–&]+)$/;
  const SLOT = /^(De overeenkomst komt tot stand|Move2Green heeft deze bestelbon)/;
  const LINK = /https:\/\/[^\s<()]+/g;
  const BEDRIJF = ['T-electro B.V. · Move2Green', 'Hooistraat 128, 9070 Destelbergen', 'BTW BE 0738.830.390', 'info@move2green.be · 0498 54 65 06'];

  function ontleed(tekst) {
    const R = String(tekst || '').replace(/\r\n?/g, '\n').split('\n');
    const kop = l => KOP.exec(l.trim());
    let i = 0;
    while (i < R.length && !R[i].trim()) i++;
    const titel = (R[i++] || '').trim(), sub = [];
    while (i < R.length && R[i].trim() !== 'TUSSEN' && !kop(R[i])) { if (R[i].trim()) sub.push(R[i].trim()); i++; }
    let partijen = null;
    if ((R[i] || '').trim() === 'TUSSEN') {
      i++;
      const a = [], b = []; let doel = a;
      while (i < R.length && !kop(R[i])) { const l = R[i].trim(); if (l === 'EN' && doel === a) doel = b; else if (l) doel.push(l); i++; }
      partijen = [a.join(' ').replace(/,$/, ''), b.join(' ').replace(/,$/, '')]; // enkel voor de weergave; de tekst zelf blijft zoals ze is
    }
    const secties = [];
    for (; i < R.length; i++) {
      const m = kop(R[i]);
      if (m) secties.push({ nr: m[1], kop: m[2], regels: [] });
      else if (secties.length) secties[secties.length - 1].regels.push(R[i].trim());
    }
    let slot = [];
    if (secties.length) {
      const s = secties[secties.length - 1].regels, j = s.findIndex(x => SLOT.test(x));
      if (j >= 0) slot = s.splice(j).filter(Boolean);
    }
    secties.forEach(s => { while (s.regels.length && !s.regels[0]) s.regels.shift(); while (s.regels.length && !s.regels[s.regels.length - 1]) s.regels.pop(); });
    return { titel, sub, partijen, secties, slot };
  }

  // "HUUROVEREENKOMST M2G-2026-1" → ['Huurovereenkomst', 'M2G-2026-1']
  function titelDelen(t) {
    const m = /^(.*?OVEREENKOMST)\s+(\S.*)?$/.exec(t) || [null, t, ''];
    const mooi = m[1].split(' · ').map(x => x.charAt(0) + x.slice(1).toLowerCase()).join(' · ');
    return [mooi, (m[2] || '').trim()];
  }
  const verkoop = m => /KOOPOVEREENKOMST/.test(m.titel);
  const soortRegel = l => {
    if (!l) return { s: 'wit' };
    if (/^[•\-–]\s+/.test(l)) return { s: 'punt', t: l.replace(/^[•\-–]\s+/, '') };
    const m = /^([A-ZÀ-Þ][^:]{1,70}?):\s+(\S.*)$/.exec(l);
    if (m && !/\.\s/.test(m[1])) return { s: 'label', l: m[1] + ':', t: m[2] };
    return { s: 'tekst', t: l };
  };
  // de digitale huurvoorwaarden: het adres en de versie zoals ze in de ondertekende tekst staan
  function voorwaarden(tekst) {
    const u = (String(tekst || '').match(/https:\/\/[^\s<()]*huurvoorwaarden[^\s<()]*\.pdf/i) || [])[0] || '';
    if (!u) return null;
    const v = /huurvoorwaarden-(\d{4})-(\d\d)-(\d\d)(?:-(\d+))?\.pdf/i.exec(u);
    const MND = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
    return { url: u, versie: v ? `${+v[3]} ${MND[+v[2] - 1]} ${v[1]}${v[4] ? ', herziening ' + v[4] : ''}` : '' };
  }
  // bedrijf of vereniging: het maximumbedrag van de persoonlijke borg hoort bij de handtekening (art. 1.2 en 15.2)
  const borgVan = m => { const s = m.secties.find(x => /PERSOONLIJKE VERBINTENIS/.test(x.kop)), r = s && /tot maximaal (€ ?[\d.]+(?:,\d+)?)/.exec(s.regels.join(' ')); return r ? r[1] : ''; };
  const borgZin = b => 'Tekent ook persoonlijk mee, tot max. ' + b + ' (art. 15.2)';
  const moment = v => { const d = v ? new Date(v) : null; return d && !isNaN(d) ? d.toLocaleString('nl-BE', { timeZone: 'Europe/Brussels', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''; };
  const sigOk = s => /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(s || '');
  const rollen = m => verkoop(m) ? ['Verkoper', 'Koper'] : ['Verhuurder', 'Huurder'];

  /* ---------- scherm en printer ---------- */
  const e = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // kort: op het scherm een korte linktekst in plaats van een lang adres (op papier blijft het adres staan)
  const metLinks = (s, kort) => e(s).replace(LINK, u => { const p = /[.,;:]$/.test(u) ? u.slice(-1) : ''; const k = p ? u.slice(0, -1) : u; return `<a href="${k}" target="_blank" rel="noopener">${kort && /\.pdf$/i.test(k) ? 'open de voorwaarden (pdf)' : k}</a>${p}`; });
  const CSS = `.ct{font-size:13.5px;line-height:1.55;white-space:normal;word-break:break-word}
.ct a{color:#2E9E35}
.ct-titel{font-size:22px;font-weight:700;line-height:1.2;margin:0}
.ct-nr{opacity:.65;margin:2px 0 0}.ct-sub{color:#2E9E35;font-weight:600;margin:2px 0 12px}
.ct-partijen{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 6px}
.ct-partij{flex:1 1 240px;border:1px solid rgba(127,127,127,.28);border-radius:10px;padding:9px 12px;background:rgba(55,182,63,.06)}
.ct-label{font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#2E9E35;margin-bottom:3px}
.ct h4{display:flex;gap:8px;align-items:center;font-size:12.5px;letter-spacing:.03em;margin:15px 0 5px;padding-bottom:4px;border-bottom:1px solid rgba(127,127,127,.28);page-break-after:avoid;break-after:avoid}
.ct h4 i{font-style:normal;display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;border-radius:6px;background:#37B63F;color:#fff;font-size:11.5px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.ct p{margin:0 0 4px}.ct-punt{display:flex;gap:8px;margin:0 0 3px;page-break-inside:avoid}.ct-punt::before{content:'•';color:#2E9E35;font-weight:700}
.ct-wit{height:6px}
.ct-hv{margin:10px 0 4px;border:1px solid #37B63F;border-left-width:5px;border-radius:10px;padding:10px 13px;page-break-inside:avoid}
.ct-hv b{display:block}
.ct-slot{margin-top:14px;font-weight:600}
.ct-sigs{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px;page-break-inside:avoid}
.ct-sig{flex:1 1 220px;border:1px solid rgba(127,127,127,.35);border-radius:10px;padding:10px 12px}
.ct-sig img{display:block;max-width:100%;height:70px;object-fit:contain;object-position:left center;background:#fff;border-radius:6px;margin:4px 0}
.ct-leeg{height:78px;display:flex;align-items:center;opacity:.55;font-style:italic}
.ct-klein{font-size:12px;opacity:.7}
.ct-bewijs{width:100%;border-collapse:collapse;font-size:11px;margin:6px 0;page-break-inside:avoid}
.ct-bewijs td{border:1px solid rgba(127,127,127,.3);padding:3px 7px;vertical-align:top;word-break:break-all}.ct-bewijs td:first-child{width:32%;font-weight:600;word-break:normal}`;

  function regelsHtml(regels, kort) {
    return regels.map(l => {
      const r = soortRegel(l);
      if (r.s === 'wit') return '<div class="ct-wit"></div>';
      if (r.s === 'punt') return `<div class="ct-punt"><span>${metLinks(r.t, kort)}</span></div>`;
      if (r.s === 'label') return `<p><b>${e(r.l)}</b> ${metLinks(r.t, kort)}</p>`;
      return `<p>${metLinks(r.t, kort)}</p>`;
    }).join('');
  }
  const sigHtml = (titel, s, extra) => `<div class="ct-sig"><div class="ct-label">${e(titel)}</div>${s && sigOk(s.beeld) ? `<img src="${s.beeld}" alt="Handtekening ${e(s.naam || '')}">` : `<div class="ct-leeg">${s && s.op ? 'Digitaal goedgekeurd' : 'Nog niet getekend'}</div>`}<b>${e((s && s.naam) || '')}</b>${s && s.functie ? `<span class="ct-klein"> · ${e(s.functie)}</span>` : ''}<div class="ct-klein">${s && moment(s.op) ? 'Getekend op ' + moment(s.op) : ''}</div>${extra ? `<div class="ct-klein"><b>${e(extra)}</b></div>` : ''}</div>`;

  const vakken = (o, R) => [['Voor de ' + R[0].toLowerCase() + ', Move2Green', o.m2g], ['Voor akkoord, de ' + R[1].toLowerCase(), o.klant]].concat(o.werkgever ? [['Voor akkoord, de werkgever', o.werkgever]] : []);

  // o: { tekst, handtekeningen: true|false, klant: {naam,functie,beeld,op}, m2g: {…}, werkgever, bewijs: [[[label, waarde], …], …], briefhoofd: adres van het logo }
  function html(o) {
    const m = ontleed(o.tekst), [titel, nr] = titelDelen(m.titel), hv = voorwaarden(o.tekst), R = rollen(m);
    const K = !!o.korteLinks;
    if (!m.secties.length) return `<style>${CSS}</style><div class="ct" style="white-space:pre-wrap">${metLinks(o.tekst, K)}</div>`;
    const hvBlok = hv ? `<div class="ct-hv"><b>Digitale huurvoorwaarden${hv.versie ? ' · versie ' + e(hv.versie) : ''}</b>Ze horen bij dit contract. Lees of bewaar ze hier: <a href="${e(hv.url)}" target="_blank" rel="noopener">${K ? 'open de huurvoorwaarden (pdf)' : e(hv.url)}</a></div>` : '';
    const metHv = m.secties.findIndex(s => s.regels.some(l => hv && l.includes(hv.url)));
    const hoofd = o.briefhoofd ? `<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;border-bottom:2px solid #37B63F;padding-bottom:9px;margin-bottom:14px"><img src="${e(o.briefhoofd)}" alt="Move2Green" style="height:44px"><div style="text-align:right;font-size:11px;line-height:1.45">${BEDRIJF.map(e).join('<br>')}</div></div>` : '';
    let uit = hoofd + `<h3 class="ct-titel">${e(titel)}</h3>${nr ? `<p class="ct-nr">${e(nr)}</p>` : ''}${m.sub.map(x => `<p class="ct-sub">${e(x)}</p>`).join('')}`;
    if (m.partijen) uit += `<div class="ct-partijen">${m.partijen.map((p, i) => `<div class="ct-partij"><div class="ct-label">${R[i]}</div>${e(p)}</div>`).join('')}</div>`;
    uit += m.secties.map((s, i) => `<h4><i>${e(s.nr)}</i>${e(s.kop)}</h4>${regelsHtml(s.regels, K)}${i === metHv ? hvBlok : ''}`).join('');
    uit += m.slot.map(x => `<p class="ct-slot">${metLinks(x, K)}</p>`).join('');
    const borg = borgVan(m);
    if (o.handtekeningen) uit += `<div class="ct-sigs">${vakken(o, R).map(([t, sg], i) => sigHtml(t, sg, i === 1 && borg ? borgZin(borg) : '')).join('')}</div>`;
    if (o.bewijs && o.bewijs.length) uit += `<h4>ONDERTEKENINGSBEWIJS</h4>${o.bewijs.map(T => `<table class="ct-bewijs">${T.map(([l, v]) => `<tr><td>${e(l)}</td><td>${e(v)}</td></tr>`).join('')}</table>`).join('')}`;
    return `<style>${CSS}</style><div class="ct">${uit}</div>`;
  }

  /* ---------- pdf (jsPDF): echte tekst, vaste marges, paginanummers ---------- */
  // de standaardletters van de pdf kennen enkel West-Europese tekens (WinAnsi)
  const wa = s => String(s == null ? '' : s).replace(/[\u00A0\u202F\u2009]/g, ' ').replace(/\u2192/g, '->').replace(/\u2265/g, '>=').replace(/\u2264/g, '<=').replace(/[\u2010\u2011]/g, '-')
    .replace(/[^\x09\x0A\x20-\x7E\xA0-\xFF\u20AC\u2013\u2014\u2018\u2019\u201A\u201C\u201D\u201E\u2022\u2026]/g, '?');
  const GROEN = [46, 158, 53], LICHT = [244, 248, 244], LIJN = [210, 214, 210], INKT = [22, 24, 22], GRIJS = [110, 114, 110];

  // o: zoals bij html, plus logo {data, breed, hoog} en qr (functie: url → {n, donker(r, k)})
  function pdf(J, o) {
    const doc = new J({ unit: 'mm', format: 'a4', compress: true });
    const m = ontleed(o.tekst), [titel, nr] = titelDelen(m.titel), hv = voorwaarden(o.tekst), R = rollen(m);
    const L = 18, B = 174, ONDER = 278, LH = 4.45;
    let y = 0;
    const kleur = c => doc.setTextColor(c[0], c[1], c[2]);
    const letter = (vet, maat, c) => { doc.setFont('helvetica', vet ? 'bold' : 'normal'); doc.setFontSize(maat); kleur(c || INKT); };
    const lijn = (x1, y1, x2, c, d) => { doc.setDrawColor(...(c || LIJN)); doc.setLineWidth(d || 0.25); doc.line(x1, y1, x2, y1); };
    const nieuw = () => { doc.addPage(); y = 20; };
    const plaats = h => { if (y + h > ONDER) nieuw(); };

    // lopende tekst met eventueel een vet label vooraan en klikbare adressen; breekt netjes over regels en bladzijden
    function alinea(tekst, k) {
      k = k || {};
      const x = L + (k.in || 0), breed = (k.breed || B) - (k.in || 0), maat = k.maat || 9.3, lh = k.lh || LH;
      const woorden = [];
      if (k.label) wa(k.label).split(/\s+/).forEach(w => w && woorden.push({ w, vet: true }));
      wa(tekst).split(/\s+/).forEach(w => w && woorden.push({ w, vet: !!k.vet }));
      let regel = [], w0 = 0;
      const spatie = (() => { letter(false, maat); return doc.getTextWidth(' '); })();
      const meet = s => { letter(s.vet, maat); return doc.getTextWidth(s.w); };
      const schrijf = () => {
        if (!regel.length) return;
        plaats(lh);
        let cx = x;
        regel.forEach(s => {
          const url = /^https:\/\/\S+/.test(s.w);
          letter(s.vet, maat, url ? GROEN : k.kleur);
          if (url) doc.textWithLink(s.w, cx, y, { url: s.w.replace(/[.,;:)]+$/, '') }); else doc.text(s.w, cx, y);
          cx += s.b + spatie;
        });
        y += lh; regel = []; w0 = 0;
      };
      for (const s of woorden) {
        s.b = meet(s);
        if (s.b > breed) { // een adres dat niet op één regel past
          schrijf(); letter(s.vet, maat);
          doc.splitTextToSize(s.w, breed).forEach(d => { plaats(lh); letter(s.vet, maat, /^https:/.test(s.w) ? GROEN : k.kleur); if (/^https:/.test(s.w)) doc.textWithLink(d, x, y, { url: s.w }); else doc.text(d, x, y); y += lh; });
          continue;
        }
        if (w0 + (regel.length ? spatie : 0) + s.b > breed) schrijf();
        w0 += (regel.length ? spatie : 0) + s.b; regel.push(s);
      }
      schrijf();
    }

    /* kop van het eerste blad */
    if (o.logo && o.logo.data) { const h = 15, b = h * o.logo.breed / o.logo.hoog; doc.addImage(o.logo.data, 'PNG', L, 11, b, h); }
    else { letter(true, 16, GROEN); doc.text('Move2Green', L, 21); }
    BEDRIJF.forEach((t, i) => { letter(i === 0, 8, i === 0 ? INKT : GRIJS); doc.text(wa(t), L + B, 14 + i * 3.8, { align: 'right' }); });
    lijn(L, 30, L + B, [55, 182, 63], 0.8);
    y = 40;
    letter(true, 19); doc.text(wa(titel), L, y);
    const getekend = o.klant && o.klant.op;
    const chip = o.status || (getekend ? 'Ondertekend op ' + moment(o.klant.op) : 'Nog niet ondertekend');
    letter(true, 8.5); const cb = doc.getTextWidth(wa(chip)) + 8;
    doc.setFillColor(...(getekend ? [55, 182, 63] : [245, 164, 0])); doc.roundedRect(L + B - cb, y - 5.2, cb, 7, 3.5, 3.5, 'F');
    letter(true, 8.5, [255, 255, 255]); doc.text(wa(chip), L + B - cb / 2, y - 0.5, { align: 'center' });
    y += 6;
    if (nr) { letter(false, 10, GRIJS); doc.text(wa(nr), L, y); y += 5; }
    m.sub.forEach(t => { letter(true, 10.5, GROEN); doc.text(wa(t), L, y); y += 5; });
    y += 2;

    /* partijen naast elkaar */
    if (m.partijen) {
      const b = (B - 5) / 2; letter(false, 9.3);
      const delen = m.partijen.map(p => { letter(false, 9.3); return doc.splitTextToSize(wa(p), b - 8); });
      const h = Math.max(...delen.map(d => d.length)) * LH + 11;
      plaats(h);
      delen.forEach((d, i) => {
        const x = L + i * (b + 5);
        doc.setFillColor(...LICHT); doc.setDrawColor(...LIJN); doc.setLineWidth(0.25); doc.roundedRect(x, y, b, h, 2.2, 2.2, 'FD');
        letter(true, 7.5, GROEN); doc.text(R[i].toUpperCase(), x + 4, y + 5.2);
        letter(false, 9.3); d.forEach((t, j) => doc.text(t, x + 4, y + 10 + j * LH));
      });
      y += h + 3;
    }

    const sectieKop = (cijfer, tekst) => {
      plaats(16); y += 4.5;
      if (cijfer) { doc.setFillColor(55, 182, 63); doc.roundedRect(L, y - 3.9, 5.4, 5.4, 1.2, 1.2, 'F'); letter(true, 8.5, [255, 255, 255]); doc.text(String(cijfer), L + 2.7, y - 0.1, { align: 'center' }); }
      letter(true, 10); doc.text(wa(tekst), L + (cijfer ? 8 : 0), y);
      lijn(L, y + 2.4, L + B); y += 7.2;
    };
    const inhoud = regels => regels.forEach(l => {
      const r = soortRegel(l);
      if (r.s === 'wit') { y += 1.8; return; }
      if (r.s === 'punt') { plaats(LH); letter(true, 9.3, GROEN); doc.text('•', L + 1, y); alinea(r.t, { in: 5 }); y += 0.5; return; }
      if (r.s === 'label') { alinea(r.t, { label: r.l }); y += 0.7; return; }
      alinea(r.t); y += 0.7;
    });

    function hvKader() {
      const h = 31;
      plaats(h + 3); y += 1;
      doc.setFillColor(...LICHT); doc.setDrawColor(55, 182, 63); doc.setLineWidth(0.5); doc.roundedRect(L, y - 2, B, h, 2.2, 2.2, 'FD');
      let tx = L + 5;
      const q = o.qr && o.qr(hv.url);
      if (q) {
        const z = 25, s = z / q.n, x0 = L + 3, y0 = y + 1;
        doc.setFillColor(255, 255, 255); doc.rect(x0 - 0.8, y0 - 0.8, z + 1.6, z + 1.6, 'F');
        doc.setFillColor(20, 20, 20);
        for (let r = 0; r < q.n; r++) for (let k = 0; k < q.n; k++) if (q.donker(r, k)) doc.rect(x0 + k * s, y0 + r * s, s + 0.02, s + 0.02, 'F');
        doc.link(x0, y0, z, z, { url: hv.url });
        tx = x0 + z + 6;
      }
      letter(true, 10.5); doc.text('Digitale huurvoorwaarden', tx, y + 4.5);
      letter(false, 9, GRIJS); doc.text(wa((hv.versie ? 'Versie ' + hv.versie + ' · ' : '') + 'ze horen bij dit contract'), tx, y + 9.5);
      letter(false, 9); doc.text(q ? 'Scan de code of klik op de link:' : 'Lees of bewaar ze hier:', tx, y + 15);
      letter(false, 8.2, GROEN);
      doc.splitTextToSize(hv.url, L + B - tx - 4).forEach((t, i) => doc.textWithLink(t, tx, y + 19.6 + i * 3.8, { url: hv.url }));
      y += h + 2;
    }

    if (!m.secties.length) String(o.tekst).split('\n').forEach(l => { if (l.trim()) alinea(l.trim()); else y += 2.5; });
    const metHv = m.secties.findIndex(s => s.regels.some(l => hv && l.includes(hv.url)));
    m.secties.forEach((s, i) => { sectieKop(s.nr, s.kop); inhoud(s.regels); if (i === metHv) hvKader(); });
    if (m.slot.length) { y += 3; m.slot.forEach(t => alinea(t, { vet: true })); }

    /* handtekeningen */
    if (o.handtekeningen !== false) {
      const borg = borgVan(m), b = (B - 5) / 2, h = borg ? 49 : 44, V = vakken(o, R);
      plaats(h + 12); sectieKop('', 'ONDERTEKENING');
      V.forEach(([t, s], i) => {
        if (i === 2) { y += h + 4; plaats(h + 2); }
        const x = L + (i % 2) * (b + 5);
        doc.setDrawColor(...LIJN); doc.setLineWidth(0.3); doc.roundedRect(x, y - 2, b, h, 2.2, 2.2, 'S');
        letter(true, 7.5, GROEN); doc.text(wa(t.toUpperCase()), x + 4, y + 3);
        if (s && sigOk(s.beeld)) {
          try {
            const p = doc.getImageProperties(s.beeld), max = { b: b - 10, h: 22 }, f = Math.min(max.b / p.width, max.h / p.height);
            doc.addImage(s.beeld, 'PNG', x + 4, y + 5, p.width * f, p.height * f);
          } catch (err) { letter(false, 9, GRIJS); doc.text('Digitaal goedgekeurd', x + 4, y + 17); }
        } else { letter(false, 9, GRIJS); doc.text(s && s.op ? 'Digitaal goedgekeurd' : 'Nog niet getekend', x + 4, y + 17); }
        letter(true, 9.3); doc.text(wa(doc.splitTextToSize(wa([s && s.naam, s && s.functie].filter(Boolean).join(', ')), b - 8)[0] || ''), x + 4, y + 33);
        letter(false, 8, GRIJS); doc.text(wa(s && moment(s.op) ? 'Getekend op ' + moment(s.op) : ''), x + 4, y + 37.6);
        if (i === 1 && borg) { letter(true, 7.4); doc.text(wa(borgZin(borg)), x + 4, y + 43); }
      });
      y += h + 2;
    }

    if (o.bewijs && o.bewijs.length) {
      const k = 40;
      const rijen = T => T.map(([l, v]) => { letter(false, 7.6); return { l, d: doc.splitTextToSize(wa(v), B - k - 4) }; });
      const hoog = T => T.reduce((t, r) => t + Math.max(1, r.d.length) * 3.4 + 1.8, 0);
      o.bewijs.map(rijen).forEach((T, n) => {
        const h = hoog(T);
        if (n === 0) { plaats(h + 14); sectieKop('', 'ONDERTEKENINGSBEWIJS'); y -= 2; } else plaats(h + 3);
        T.forEach(r => {
          const rh = Math.max(1, r.d.length) * 3.4 + 1.8;
          doc.setDrawColor(...LIJN); doc.setLineWidth(0.2); doc.setFillColor(...LICHT); doc.rect(L, y, k, rh, 'FD'); doc.rect(L + k, y, B - k, rh, 'S');
          letter(true, 7.6); doc.text(wa(r.l), L + 2, y + 3.4);
          letter(false, 7.6); r.d.forEach((t, j) => doc.text(t, L + k + 2, y + 3.4 + j * 3.4));
          y += rh;
        });
        y += 3;
      });
    }

    /* voet en paginanummers */
    const n = doc.getNumberOfPages();
    for (let p = 1; p <= n; p++) {
      doc.setPage(p);
      if (p > 1) { letter(false, 7.6, GRIJS); doc.text(wa(titel + (nr ? ' ' + nr : '')), L, 11); doc.text('Move2Green', L + B, 11, { align: 'right' }); lijn(L, 13, L + B, [55, 182, 63], 0.4); }
      lijn(L, 284, L + B);
      letter(false, 7.6, GRIJS); doc.text(wa(titel + (nr ? ' ' + nr : '') + ' · T-electro B.V. (Move2Green)'), L, 288.5); doc.text('Pagina ' + p + ' van ' + n, L + B, 288.5, { align: 'right' });
    }
    return doc;
  }

  /* ---------- downloaden in de browser ---------- */
  const script = src => new Promise((ok, no) => { const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = () => no(new Error('De pdf-bibliotheek kon niet geladen worden. Controleer je internetverbinding.')); document.head.appendChild(el); });
  async function logoPng(src) {
    try {
      const img = new Image(); img.src = src;
      await new Promise((ok, no) => { img.onload = ok; img.onerror = no; });
      const b = img.naturalWidth || 677, h = img.naturalHeight || 296, f = Math.max(1, 900 / b), c = document.createElement('canvas');
      c.width = Math.round(b * f); c.height = Math.round(h * f);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return { data: c.toDataURL('image/png'), breed: c.width, hoog: c.height };
    } catch (err) { return null; }
  }
  const qr = url => { try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(); return { n, donker: (r, k) => q.isDark(r, k) }; } catch (err) { return null; } };
  const logoAdres = () => { const i = document.querySelector('header img.logo.l, img.lk-l') || document.querySelector('header img'); return i ? i.src : 'logo-licht.svg'; };
  async function download(o, bestand) {
    if (!window.jspdf) await script('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    const doc = pdf(window.jspdf.jsPDF, { ...o, logo: await logoPng(logoAdres()), qr });
    const a = document.createElement('a'); a.href = URL.createObjectURL(doc.output('blob')); a.download = bestand; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }

  const api = { ontleed, titelDelen, voorwaarden, html, pdf, wa, download, logoAdres };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else (typeof window !== 'undefined' ? window : globalThis).M2G_CONTRACTBLAD = api; // ook op de server (bijlage bij de mail)
})();
