/* Move2Green – het Europees aanrijdingsformulier invullen.
   Pagina 1 (de gezamenlijke verklaring, A en B) en pagina 2 (aangifte aan de verzekeraar),
   met een bijlage (antwoorden, beschrijving, foto's). Coördinaten in punten, van boven gemeten. */
(function (root) {
  const H = 841.89, B = 595.28;
  const OMSTANDIGHEDEN = [
    'stond geparkeerd / stond stil', 'reed weg uit parkeerstand / deed een portier open', 'ging parkeren',
    'reed weg van een parkeerplaats, een uitrit, een onverharde weg', 'was bezig een parkeerterrein, een inrit, onverharde weg op te rijden',
    'wilde een verkeersplein oprijden (rondgaand verkeer)', 'reed op een verkeersplein (rondgaand verkeer)',
    'botste op de achterzijde, in dezelfde richting en op dezelfde rijstrook', 'reed in dezelfde richting en op een andere rijstrook',
    'veranderde van rijstrook', 'haalde in', 'ging rechtsaf', 'ging linksaf', 'reed achteruit',
    'kwam op een rijbaan bestemd voor het tegemoetkomend verkeer', 'kwam van rechts (op een kruising)', 'lette niet op het voorrangsteken of op het rode licht'];
  const DRUGS = [['cannabis', 'Cannabis'], ['cocaine', 'Cocaïne'], ['amfetamine', 'Amfetamines (speed)'], ['xtc', 'XTC / MDMA'], ['opiaten', 'Heroïne of andere opiaten'], ['medicijnen', 'Medicijnen die je rijvaardigheid beïnvloeden']];
  /* punten op de getekende wagen (vak 10): x, y, richting waaruit de pijl komt */
  const PUNTEN = { voor: [60, 636, 0, -1], rv: [71, 647, 1, 0], rm: [71, 666, 1, 0], ra: [71, 685, 1, 0], achter: [60, 696, 0, 1], la: [49, 685, -1, 0], lm: [49, 666, -1, 0], lv: [49, 647, -1, 0] };
  const PUNTNAAM = { voor: 'voorkant', rv: 'rechts vooraan', rm: 'rechts midden', ra: 'rechts achteraan', achter: 'achterkant', la: 'links achteraan', lm: 'links midden', lv: 'links vooraan' };
  const VAKTOP = [142, 150, 177, 194, 219, 245, 269, 295, 328, 354, 370, 385, 400, 416, 432, 467, 492];

  const veilig = s => String(s == null ? '' : s).replace(/[\u2018\u2019\u02BC]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...')
    .replace(/\u2192/g, '->').replace(/\u00A0/g, ' ').replace(/\t/g, ' ').replace(/[^\x20-\x7E\xA1-\xFF\u20AC\u2030\n]/g, '?');
  const datumNl = (d, kort) => { const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${kort ? m[1].slice(2) : m[1]}` : String(d || ''); };
  const jn = v => v === true || v === 'ja' ? 'Ja' : v === false || v === 'nee' ? 'Nee' : v === 'weetniet' ? 'Weet ik niet' : '';

  async function vul(R, o) {
    o = o || {};
    const { PDFDocument, StandardFonts, rgb } = root.PDFLib;
    const doc = await PDFDocument.load(o.formulier);
    const font = await doc.embedFont(StandardFonts.Helvetica), vet = await doc.embedFont(StandardFonts.HelveticaBold);
    const inkt = rgb(.04, .15, .55), rood = rgb(.82, .06, .06), zwart = rgb(.07, .06, .05), grijs = rgb(.42, .4, .38), groen = rgb(.22, .71, .25);
    const [p1, p2] = doc.getPages();

    const T = (pg, s, x, y, w, size = 9, f = font, kleur = inkt) => {
      s = veilig(s).replace(/\s*\n\s*/g, ' ').trim(); if (!s) return;
      let z = size; while (w && z > 5.5 && f.widthOfTextAtSize(s, z) > w) z -= .25;
      if (w && f.widthOfTextAtSize(s, z) > w) { while (s.length > 1 && f.widthOfTextAtSize(s + '...', z) > w) s = s.slice(0, -1); s += '...'; }
      pg.drawText(s, { x, y: H - y, size: z, font: f, color: kleur });
    };
    /* tekst over meerdere stippellijnen; wat niet past, staat in de bijlage */
    const regels = (pg, s, lijnen, size = 8) => {
      let w = veilig(s).replace(/\s*\n\s*/g, ' / ').split(/\s+/).filter(Boolean);
      for (let i = 0; i < lijnen.length && w.length; i++) {
        const [x, y, br] = lijnen[i]; let l = '';
        while (w.length && font.widthOfTextAtSize(l ? l + ' ' + w[0] : w[0], size) <= br) l = l ? l + ' ' + w.shift() : w.shift();
        if (!l) l = w.shift();
        if (i === lijnen.length - 1 && w.length) { while (l.includes(' ') && font.widthOfTextAtSize(l + ' ... (zie bijlage)', size) > br) l = l.slice(0, l.lastIndexOf(' ')); l += ' ... (zie bijlage)'; w = []; }
        T(pg, l, x, y, br, size);
      }
    };
    const lijn = (pg, x1, y1, x2, y2, dik, kleur) => pg.drawLine({ start: { x: x1, y: H - y1 }, end: { x: x2, y: H - y2 }, thickness: dik || 1.3, color: kleur || inkt });
    const X = (pg, cx, cy, r = 3) => { lijn(pg, cx - r, cy - r, cx + r, cy + r); lijn(pg, cx - r, cy + r, cx + r, cy - r); };
    const jaNee = (pg, v, neen, ja) => { if (v === true || v === 'ja') X(pg, ja[0], ja[1]); else if (v === false || v === 'nee') X(pg, neen[0], neen[1]); };
    const plaatje = async data => { if (!data) return null; const b = typeof data === 'string' && data.startsWith('data:') ? Uint8Array.from(atob(data.split(',')[1]), c => c.charCodeAt(0)) : data; return b[0] === 0x89 ? doc.embedPng(b) : doc.embedJpg(b); };

    const A = R.A || {}, Bv = R.B || {}, pl = R.plaats || {}, pol = R.politie || {};
    /* 1-5 */
    T(p1, datumNl(R.datum), 20, 39.5, 90, 11, vet); T(p1, R.uur, 116, 39.5, 34, 11, vet);
    T(p1, pl.straat, 259, 26.5, 82, 9);
    T(p1, [pl.postcode, pl.gemeente].filter(Boolean).join(' '), 232, 39, 108, 9);
    T(p1, pl.land, 184, 39, 42, 9);
    jaNee(p1, R.gewonden, [387.9, 35.9], [422.9, 35.9]);
    jaNee(p1, R.andereVoertuigen, [45.9, 76.9], [81.9, 76.9]);
    jaNee(p1, R.andereObjecten, [135.9, 76.9], [169.9, 76.9]);
    regels(p1, R.getuigen, [[322, 56, 254], [224, 68, 352], [224, 80, 352]]);

    for (const [K, dx, neen, ja] of [[A, 0, 115.9, 153.9], [Bv, 370, 482.9, 521.9]]) {
      const n = K.nemer || {}, v = K.voertuig || {}, z = K.verz || {}, b = K.best || {};
      T(p1, n.naam, 51 + dx, 132, 156, 9, vet); T(p1, n.voornaam, 63 + dx, 144.8, 144);
      T(p1, [n.adres, n.gemeente].filter(Boolean).join(', '), 48 + dx, 157.5, 159); T(p1, n.postcode, 61 + dx, 170.3, 38); T(p1, n.land, 128 + dx, 170.3, 80); T(p1, n.contact, 74 + dx, 185.5, 132, 8);
      T(p1, v.merk, 22 + dx, 235.8, 86); T(p1, v.plaat, 22 + dx, 258.5, 86, 10, vet); T(p1, v.land, 22 + dx, 281.3, 86);
      T(p1, v.aanhangPlaat, 122 + dx, 258.5, 86); T(p1, v.aanhangLand, 122 + dx, 281.3, 86);
      T(p1, z.mij, 50 + dx, 311.6, 157, 9, vet); T(p1, z.polis, 65 + dx, 323.6, 142); T(p1, z.kaart, 99 + dx, 336.4, 108);
      T(p1, datumNl(z.van, true), 122 + dx, 359.5, 40, 8); T(p1, datumNl(z.tot, true), 180 + dx, 359.5, 30, 7.5);
      T(p1, z.agentNaam, 50 + dx, 384, 157); T(p1, z.agentAdres, 48 + dx, 396.8, 159); T(p1, z.agentPlaats, 22 + dx, 409.6, 76); T(p1, z.agentNaam || z.agentAdres ? (z.agentLand || 'België') : '', 128 + dx, 409.6, 80);
      T(p1, z.agentContact, 74 + dx, 424.6, 132, 8);
      jaNee(p1, z.eigenSchade, [neen, 441.9], [ja, 441.9]);
      T(p1, b.naam, 51 + dx, 477, 156, 9, vet); T(p1, b.voornaam, 63 + dx, 489.8, 144); T(p1, datumNl(b.geboorte), 85 + dx, 502.5, 122);
      T(p1, b.adres, 48 + dx, 515.2, 159); T(p1, [b.postcode, b.gemeente].filter(Boolean).join(' '), 22 + dx, 528, 76); T(p1, b.naam ? (b.land || 'België') : b.land, 128 + dx, 528, 80);
      T(p1, [b.tel, b.email].filter(Boolean).join(' · '), 74 + dx, 543.5, 132, 8);
      T(p1, b.rbNr, 68 + dx, 553.5, 139); T(p1, b.rbCat, 96 + dx, 566.3, 111); T(p1, datumNl(b.rbGeldig), 95 + dx, 579, 112);
      /* 11 en 14 */
      const ds = dx ? 463 : 0, ro = dx ? 390 : 0;
      regels(p1, K.schade, [[20 + ds, 731.8, 95], [20 + ds, 741.7, 95], [20 + ds, 751.6, 95]], 7.5);
      regels(p1, K.opm, [[20 + ro, 786, 169], [20 + ro, 795.9, 169], [20 + ro, 805.8, 169]], 7.5);
      /* 10: pijl op de wagen */
      for (const p of K.impact || []) {
        const q = PUNTEN[p]; if (!q) continue;
        const x = q[0] + (dx ? 463.5 : 0), y = q[1], ux = q[2], uy = q[3];
        const x0 = x + ux * 15, y0 = y + uy * 15, x1 = x + ux * 1.5, y1 = y + uy * 1.5;
        lijn(p1, x0, y0, x1, y1, 2, rood);
        lijn(p1, x1, y1, x1 + ux * 4.5 + uy * 3, y1 + uy * 4.5 + ux * 3, 2, rood); lijn(p1, x1, y1, x1 + ux * 4.5 - uy * 3, y1 + uy * 4.5 - ux * 3, 2, rood);
      }
    }
    /* 12 */
    let na = 0, nb = 0;
    VAKTOP.forEach((top, i) => {
      if ((A.omst || [])[i]) { X(p1, 224.5, top + 3.5, 3); na++; }
      if ((Bv.omst || [])[i]) { X(p1, 372.4, top + 3.5, 3); nb++; }
    });
    const tel = (n, cx) => T(p1, String(n), cx - vet.widthOfTextAtSize(String(n), 8.5) / 2, 527.4, 12, 8.5, vet);
    if (na || R.getekend) tel(na, 226.3); if (nb || (R.getekend && R.tegenpartij !== false)) tel(nb, 371.3);
    /* 13 */
    const sch = await plaatje(R.schets);
    if (sch) { const s = sch.scaleToFit(350, 161); p1.drawImage(sch, { x: 123 + (350 - s.width) / 2, y: H - 755 + (161 - s.height) / 2, width: s.width, height: s.height }); }
    /* 15 */
    for (const [K, x] of [[A, 199], [Bv, 303]]) {
      const h = await plaatje(K.handtekening); if (!h) continue;
      const s = h.scaleToFit(94, 29); p1.drawImage(h, { x: x + (94 - s.width) / 2, y: H - 814, width: s.width, height: s.height });
    }

    /* pagina 2: aangifte aan de eigen verzekeraar */
    const bA = A.best || {}, zA = A.verz || {}, vA = A.voertuig || {};
    jaNee(p2, pol.pvOpgesteld, [274, 56.5], [359, 56.5]);
    T(p2, pol.zone, 236, 71.6, 140); T(p2, pol.pv, 236, 82.9, 140);
    const getest = R.alcoholtest === 'ja' || R.drugtest === 'ja' ? 'ja' : R.alcoholtest === 'nee' && R.drugtest === 'nee' ? 'nee' : '';
    jaNee(p2, getest, [274, 92.5], [359, 92.5]);
    jaNee(p2, R.testGeweigerd, [274, 109.5], [359, 109.5]);
    T(p2, vA.chassis, 236, 133.9, 140);
    if (R.gebruik) for (const [k, x1, x2] of [['prive', 233, 250], ['woonwerk', 254, 334], ['beroep', 339, 362]]) if (k !== R.gebruik) lijn(p2, x1, 150.3, x2, 150.3, .9);
    T(p2, R.hersteller, 236, 181.8, 140);
    jaNee(p2, R.rijwaardig === 'ja' ? 'nee' : R.rijwaardig === 'nee' ? 'ja' : '', [274, 196.5], [359, 196.5]);
    if (R.zelf) jaNee(p2, R.gewoneBestuurder, [274, 255.5], [359, 255.5]);
    if (R.hoedanigheid) {
      for (const [k, x1, x2, y] of [['werknemer', 233, 269, 265.6], ['eigenaar', 274, 303, 265.6], ['verwant', 307, 334, 265.6], ['vriend', 338, 359, 265.6], ['garagehouder', 233, 278, 272.6]]) if (k !== R.hoedanigheid) lijn(p2, x1, y, x2, y, .9);
      if (R.hoedanigheid === 'huurder') T(p2, 'huurder', 284, 275, 90);
    }
    T(p2, datumNl(bA.geboorte), 236, 285.8, 140);
    T(p2, (A.nemer || {}).btw, 236, 322.7, 140);
    regels(p2, R.gewondenA, [[72, 392.6, 494], [72, 405.3, 494], [72, 418.1, 494]]);
    regels(p2, R.gewondenB, [[72, 443.6, 494], [72, 456.3, 494]]);
    regels(p2, R.gewondenBuiten, [[72, 481.8, 494], [72, 494.6, 494]]);
    regels(p2, R.andereSchade, [[72, 525.4, 494], [72, 538.1, 494], [72, 550.9, 494]]);
    regels(p2, R.aansprakelijk, [[72, 611.1, 494], [72, 623.9, 494]]);
    T(p2, zA.mij, 33, 682, 86, 8); T(p2, zA.polis || (zA.kaart ? 'kaart ' + zA.kaart : ''), 33, 705, 86, 8);
    const d = String(R.getekendOp || R.datum || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    T(p2, pl.gemeente, 393, 723.3, 60, 8); if (d) { T(p2, d[3] + '/' + d[2], 471, 723.3, 60, 8); T(p2, d[1].slice(2), 550, 723.3, 12, 8); }

    if (o.versie === 'tegenpartij') { doc.removePage(1); doc.setTitle('Aanrijdingsformulier'); return doc.save(); }
    if (!o.zonderBijlage) await bijlage(doc, R, { font, vet, inkt, zwart, grijs, groen, rgb, plaatje });
    doc.setTitle('Aanrijdingsformulier ' + veilig(vA.plaat || '')); doc.setProducer('Move2Green');
    return doc.save();
  }

  /* de bijlage: alles wat niet op het formulier past */
  async function bijlage(doc, R, F) {
    const { font, vet, zwart, grijs, groen, rgb, plaatje } = F;
    let pg = null, y = 0;
    const A = R.A || {}, v = A.voertuig || {}, pl = R.plaats || {}, pol = R.politie || {};
    const kop = () => {
      pg = doc.addPage([B, H]); y = 44;
      pg.drawText(veilig(`Move2Green · bijlage bij de aanrijdingsaangifte · ${v.plaat || ''} · ${datumNl(R.datum)} ${R.uur || ''}`), { x: 40, y: H - y, size: 9, font, color: grijs });
      y += 26;
    };
    const ruimte = h => { if (y + h > 800) kop(); };
    const breek = (s, f, z, br) => {
      const uit = [];
      for (const alinea of veilig(s).split('\n')) {
        let l = '';
        for (const w of alinea.split(/\s+/)) {
          const k = l ? l + ' ' + w : w;
          if (f.widthOfTextAtSize(k, z) <= br) { l = k; continue; }
          if (l) uit.push(l);
          l = w; while (f.widthOfTextAtSize(l, z) > br && l.length > 1) { let i = l.length; while (i > 1 && f.widthOfTextAtSize(l.slice(0, i), z) > br) i--; uit.push(l.slice(0, i)); l = l.slice(i); }
        }
        uit.push(l);
      }
      return uit;
    };
    const titel = t => { ruimte(48); y += 6; pg.drawText(veilig(t), { x: 40, y: H - y, size: 12.5, font: vet, color: zwart }); y += 7; pg.drawLine({ start: { x: 40, y: H - y }, end: { x: B - 40, y: H - y }, thickness: 1, color: groen }); y += 15; };
    const rij = (k, w) => {
      if (w == null || w === '') return;
      const L = breek(String(w), font, 10, 300), K = breek(k, vet, 9, 200);
      ruimte(Math.max(L.length, K.length) * 13 + 3);
      K.forEach((l, i) => pg.drawText(l, { x: 40, y: H - (y + i * 13), size: 9, font: vet, color: grijs }));
      L.forEach((l, i) => pg.drawText(l, { x: 250, y: H - (y + i * 13), size: 10, font, color: zwart }));
      y += Math.max(L.length, K.length) * 13 + 3;
    };
    const tekst = s => { for (const l of breek(s, font, 10.5, B - 80)) { ruimte(14); pg.drawText(l, { x: 40, y: H - y, size: 10.5, font, color: zwart }); y += 14; } y += 4; };

    kop();
    titel('Wat er gebeurde (eigen woorden van de bestuurder)');
    tekst(R.beschrijving || 'Geen beschrijving ingevuld.');
    titel('Vragen');
    const b = A.best || {};
    rij('Tegenpartij', R.tegenpartij === false ? 'Nee' : R.tegenpartij === true ? 'Ja' : '');
    rij('Tegenpartij doorgereden (vluchtmisdrijf)', jn(R.vluchtmisdrijf));
    rij('Gewonden', jn(R.gewonden)); rij('Gewonden: wie en wat', [R.gewondenA, R.gewondenB, R.gewondenBuiten].filter(Boolean).join(' / '));
    rij('Politie ter plaatse / 112 gebeld', jn(pol.terPlaatse));
    rij('Aangifte bij de politie gedaan', pol.aangifte === 'nee' ? 'Nee, nog te doen' : jn(pol.aangifte));
    rij('PV-nummer', pol.pv); rij('Politiezone / dienst', pol.zone);
    rij('Auto nog rijwaardig', jn(R.rijwaardig)); rij('Getakeld', jn(R.getakeld)); rij('Waar staat de wagen nu', R.waarNu);
    rij('Airbags afgegaan', jn(R.airbags)); rij('Kilometerstand', R.km); rij('Soort rit', { prive: 'Privé', woonwerk: 'Woon-werk', beroep: 'Beroepsmatig' }[R.gebruik] || '');
    rij('Zelf achter het stuur', jn(R.zelf)); rij('Bestuurder', [b.voornaam, b.naam].filter(Boolean).join(' ')); rij('Bestuurder gsm / e-mail', [b.tel, b.email].filter(Boolean).join(' · '));
    rij('Alcoholtest afgenomen', jn(R.alcoholtest)); rij('Onder invloed van alcohol', R.alcoholtest === 'ja' ? jn(R.alcoholInvloed) : '');
    rij('Resultaat alcoholtest', R.alcoholtest === 'ja' ? [R.promille ? R.promille + ' promille' : '', R.mgl ? R.mgl + ' mg/l' : ''].filter(Boolean).join(' · ') : '');
    rij('Drugtest afgenomen', jn(R.drugtest)); rij('Onder invloed van drugs', R.drugtest === 'ja' ? jn(R.drugInvloed) : '');
    rij('Welke', R.drugInvloed === 'ja' ? [...(R.drugs || []).map(k => (DRUGS.find(d => d[0] === k) || [, k])[1]), R.drugsAnders].filter(Boolean).join(', ') : '');
    rij('Een test geweigerd', jn(R.testGeweigerd));
    rij('Wie is volgens de bestuurder in fout', R.aansprakelijk);
    rij('Andere schade', R.andereSchade); rij('Getuigen', R.getuigen);
    rij('Plaats (gps)', pl.lat ? `${(+pl.lat).toFixed(5)}, ${(+pl.lon).toFixed(5)}` : '');
    const punten = K => (K.impact || []).map(p => PUNTNAAM[p]).filter(Boolean).join(', ');
    const omst = K => (K.omst || []).map((x, i) => x ? `${i + 1}. ${OMSTANDIGHEDEN[i]}` : '').filter(Boolean).join('\n');
    titel('Toedracht en schade');
    rij('Jouw wagen (A): omstandigheden', omst(A)); rij('Jouw wagen: geraakt', punten(A)); rij('Jouw wagen: zichtbare schade', A.schade);
    if (R.tegenpartij !== false) { rij('Tegenpartij (B): omstandigheden', omst(R.B || {})); rij('Tegenpartij: geraakt', punten(R.B || {})); rij('Tegenpartij: zichtbare schade', (R.B || {}).schade); }

    const fotos = async (L, t, groot) => {
      if (!L.length) return;
      kop(); titel(t);
      /* foto's twee naast elkaar; documenten groot en leesbaar, één per rij */
      const bw = groot ? B - 80 : 250, bh = groot ? 670 : 200, kolommen = groot ? 1 : 2; let i = 0, rij = 0;
      for (const f of L) {
        let img = null; try { img = await plaatje(f.data); } catch (e) { img = null; }
        const kol = i % kolommen, s = img ? img.scaleToFit(bw, bh) : { width: bw, height: groot ? 200 : bh };
        const hoog = groot ? s.height : bh;
        if (kol === 0) { ruimte(hoog + 24); rij = 0; }
        const x = 40 + kol * (bw + 15);
        if (img) pg.drawImage(img, { x: x + (bw - s.width) / 2, y: H - y - s.height, width: s.width, height: s.height });
        else pg.drawRectangle({ x, y: H - y - hoog, width: bw, height: hoog, borderColor: grijs, borderWidth: .5 });
        pg.drawText(veilig(f.titel || 'Foto').slice(0, 60), { x, y: H - (y + hoog + 12), size: 9, font, color: grijs });
        rij = Math.max(rij, hoog);
        if (kol === kolommen - 1) y += rij + 26;
        i++;
      }
    };
    await fotos(R.fotos || [], "Foto's van het ongeval");
    await fotos(R.documenten || [], 'Documenten', true);
    const n = doc.getPageCount();
    doc.getPages().forEach((p, i) => { if (i > 1) p.drawText(`${i + 1} / ${n}`, { x: B - 70, y: 24, size: 8, font, color: grijs }); });
  }

  root.OngevalPDF = { vul, OMSTANDIGHEDEN, DRUGS, PUNTEN, PUNTNAAM, datumNl };
})(typeof window !== 'undefined' ? window : globalThis);
